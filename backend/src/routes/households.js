import express from 'express';
import pool from '../config/db.js';
import { authenticateToken, canAddData, canEditData, canManageData } from '../middleware/authMiddleware.js';

const router = express.Router();

const normalizeMember = (item) => {
  if (!item) return null;
  if (typeof item === 'object') {
    const name = String(item.name || '').trim();
    if (!name) return null;
    const rawAge = item.age;
    const parsedAge =
      rawAge !== undefined && rawAge !== null && String(rawAge).trim() !== ''
        ? Number(rawAge)
        : null;
    return {
      name,
      age: parsedAge !== null && !Number.isNaN(parsedAge) ? parsedAge : null
    };
  }
  const name = String(item).trim();
  if (!name) return null;
  return { name, age: null };
};

const parseHouseholdMembers = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(normalizeMember).filter(Boolean);
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(normalizeMember).filter(Boolean);
  } catch {
    // Legacy free-text format
  }
  return String(raw)
    .split(/[\n,]+/)
    .map(normalizeMember)
    .filter(Boolean);
};

const serializeHouseholdMembers = (members) => {
  const list = parseHouseholdMembers(members);
  return JSON.stringify(list);
};

const formatHouseholdRow = (row) => ({
  ...row,
  household_member: parseHouseholdMembers(row.household_member),
  total_family_member: row.total_family_member ?? parseHouseholdMembers(row.household_member).length
});

const generateNextHouseholdId = async () => {
  const [rows] = await pool.query('SELECT id, household_id FROM households');
  let maxNum = 0;
  for (const row of rows) {
    if (row.id > maxNum) maxNum = row.id;
    const match = String(row.household_id || '').match(/(\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `HH-${String(maxNum + 1).padStart(4, '0')}`;
};

// Get all households
router.get('/', authenticateToken, async (req, res) => {
  try {
    console.log('Fetching households...');
    const [rows] = await pool.query('SELECT * FROM households ORDER BY created_at DESC');
    console.log(`Found ${rows.length} households`);
    res.json(rows.map(formatHouseholdRow));
  } catch (err) {
    console.error('Error fetching households:', err);
    res.status(500).json({ message: err.message });
  }
});

// Get single household by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT * FROM households WHERE id = ?', [id]);

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Household not found' });
    }

    res.json(formatHouseholdRow(rows[0]));
  } catch (err) {
    console.error('Error fetching household:', err);
    res.status(500).json({ message: err.message });
  }
});

// Create new household
router.post('/', authenticateToken, canAddData, async (req, res) => {
  try {
    console.log('Creating household with data:', req.body);

    const {
      household_id,
      house_number,
      street_name,
      household_representative,
      household_surname,
      year_of_residency,
      total_family_member,
      household_member
    } = req.body;

    if (!house_number || !street_name) {
      return res.status(400).json({
        message: 'House number and street name are required'
      });
    }

    const finalHouseholdId =
      household_id && String(household_id).trim() !== ''
        ? String(household_id).trim()
        : await generateNextHouseholdId();

    const members = parseHouseholdMembers(household_member);
    const memberCount = members.length || Number(total_family_member) || 0;
    const parsedYear =
      year_of_residency !== undefined && year_of_residency !== null && String(year_of_residency).trim() !== ''
        ? Number(year_of_residency)
        : null;

    const [result] = await pool.query(
      `INSERT INTO households
        (household_id, house_number, street_name, household_representative, household_surname, year_of_residency, total_family_member, household_member)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        finalHouseholdId,
        house_number,
        street_name,
        household_representative || '',
        household_surname || '',
        Number.isNaN(parsedYear) ? null : parsedYear,
        memberCount,
        serializeHouseholdMembers(members)
      ]
    );

    console.log('Household created successfully with ID:', result.insertId);

    const [newHousehold] = await pool.query('SELECT * FROM households WHERE id = ?', [result.insertId]);

    res.status(201).json({
      id: result.insertId,
      message: 'Household added successfully',
      data: formatHouseholdRow(newHousehold[0])
    });
  } catch (err) {
    console.error('Database error creating household:', err);

    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Household ID already exists' });
    }

    res.status(500).json({
      message: 'Failed to create household: ' + err.message,
      errorCode: err.code,
      sqlMessage: err.sqlMessage
    });
  }
});

// Update household
router.put('/:id', authenticateToken, canEditData, async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`Updating household ${id} with data:`, req.body);

    const {
      household_id,
      house_number,
      street_name,
      household_representative,
      household_surname,
      year_of_residency,
      total_family_member,
      household_member
    } = req.body;

    if (!house_number || !street_name) {
      return res.status(400).json({
        message: 'House number and street name are required'
      });
    }

    const [existingRows] = await pool.query('SELECT household_id FROM households WHERE id = ?', [id]);
    if (existingRows.length === 0) {
      return res.status(404).json({ message: 'Household not found' });
    }
    const finalHouseholdId =
      household_id && String(household_id).trim() !== ''
        ? String(household_id).trim()
        : existingRows[0].household_id;

    const members = parseHouseholdMembers(household_member);
    const memberCount = members.length || Number(total_family_member) || 0;
    const parsedYear =
      year_of_residency !== undefined && year_of_residency !== null && String(year_of_residency).trim() !== ''
        ? Number(year_of_residency)
        : null;

    const [result] = await pool.query(
      `UPDATE households
       SET household_id = ?, house_number = ?, street_name = ?,
           household_representative = ?, household_surname = ?,
           year_of_residency = ?, total_family_member = ?, household_member = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        finalHouseholdId,
        house_number,
        street_name,
        household_representative || '',
        household_surname || '',
        Number.isNaN(parsedYear) ? null : parsedYear,
        memberCount,
        serializeHouseholdMembers(members),
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Household not found' });
    }

    const [updatedHousehold] = await pool.query('SELECT * FROM households WHERE id = ?', [id]);

    console.log('Household updated successfully');
    res.json({
      message: 'Household updated successfully',
      data: formatHouseholdRow(updatedHousehold[0])
    });
  } catch (err) {
    console.error('Database error updating household:', err);

    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Household ID already exists' });
    }

    res.status(500).json({
      message: 'Failed to update household: ' + err.message,
      errorCode: err.code,
      sqlMessage: err.sqlMessage
    });
  }
});

// Delete household
router.delete('/:id', authenticateToken, canManageData, async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`Deleting household ${id}`);

    const [result] = await pool.query('DELETE FROM households WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Household not found' });
    }

    console.log('Household deleted successfully');
    res.json({ message: 'Household deleted successfully' });
  } catch (err) {
    console.error('Database error deleting household:', err);
    res.status(500).json({ message: 'Failed to delete household: ' + err.message });
  }
});

export default router;
