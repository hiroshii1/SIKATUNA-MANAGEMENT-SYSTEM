// src/controllers/residentController.js
import pool from '../config/db.js';

// Add a new resident
export const addResident = async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      middle_name,
      dob,
      gender,
      civil_status,
      place_of_birth,
      nationality,
      employment_status,
      special_classification,
      address,
      household_no
    } = req.body;

    // Basic validation
    if (!first_name || !last_name) {
      return res.status(400).json({ message: 'First name and last name are required' });
    }

    const [result] = await pool.query(
      `INSERT INTO residents 
       (first_name, last_name, middle_name, dob, gender, civil_status, place_of_birth, nationality, employment_status, special_classification, address, household_no) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [first_name, last_name, middle_name, dob, gender, civil_status, place_of_birth, nationality || null, employment_status || null, special_classification || null, address, household_no]
    );

    res.status(201).json({
      message: 'Resident added successfully',
      residentId: result.insertId
    });
  } catch (error) {
    console.error('Error adding resident:', error);
    res.status(500).json({ message: 'Error adding resident' });
  }
};

// Get all residents
export const getResidents = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM residents ORDER BY created_at DESC');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching residents:', error);
    res.status(500).json({ message: 'Error fetching residents' });
  }
};

// Update resident
export const updateResident = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      first_name,
      last_name,
      middle_name,
      dob,
      gender,
      civil_status,
      place_of_birth,
      nationality,
      employment_status,
      special_classification,
      address,
      household_no
    } = req.body;

    const [result] = await pool.query(
      `UPDATE residents SET 
       first_name = ?, last_name = ?, middle_name = ?, dob = ?, gender = ?, 
       civil_status = ?, place_of_birth = ?, nationality = ?, employment_status = ?, 
       special_classification = ?, address = ?, household_no = ? 
       WHERE id = ?`,
      [first_name, last_name, middle_name, dob, gender, civil_status, place_of_birth, nationality || null, employment_status || null, special_classification || null, address, household_no, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Resident not found' });
    }

    res.json({ message: 'Resident updated successfully' });
  } catch (error) {
    console.error('Error updating resident:', error);
    res.status(500).json({ message: 'Error updating resident' });
  }
};

// Delete resident
export const deleteResident = async (req, res) => {
  try {
    const { id } = req.params;
    
    const [result] = await pool.query('DELETE FROM residents WHERE id = ?', [id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Resident not found' });
    }

    res.json({ message: 'Resident deleted successfully' });
  } catch (error) {
    console.error('Error deleting resident:', error);
    res.status(500).json({ message: 'Error deleting resident' });
  }
};