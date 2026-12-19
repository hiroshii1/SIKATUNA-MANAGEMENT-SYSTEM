import express from "express";
import pool from "../config/db.js";
import { authenticateToken, canAddData, canEditData, canManageData } from '../middleware/authMiddleware.js';

const router = express.Router();

const VALID_STATUSES = ['Pending', 'Under Investigation', 'Resolved', 'Dismissed'];

const complaintSelectFields = `
  id,
  complaint_id,
  complainant_name,
  complainant_id,
  respondent_name,
  respondent_id,
  complaint_type, 
  date_filed, 
  status, 
  incident_details,
  created_at,
  updated_at
`;

function buildResidentFullName(resident) {
  return [resident.first_name, resident.middle_name, resident.last_name]
    .filter(Boolean)
    .join(' ')
    .trim();
}

async function resolveResidentName(residentId, fallbackName) {
  if (!residentId) return fallbackName;
  const [rows] = await pool.query(
    'SELECT first_name, middle_name, last_name FROM residents WHERE id = ?',
    [residentId]
  );
  if (rows.length === 0) return fallbackName;
  return buildResidentFullName(rows[0]);
}

async function ensureComplaintResidentColumns() {
  const [complainantCol] = await pool.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'complaints' AND COLUMN_NAME = 'complainant_id'`
  );
  if (complainantCol.length === 0) {
    await pool.query(`
      ALTER TABLE complaints
        ADD COLUMN complainant_id INT NULL AFTER complainant_name,
        ADD COLUMN respondent_id INT NULL AFTER respondent_name
    `);
  }
}

async function logStatusChange(connection, complaintDbId, oldStatus, newStatus) {
  await connection.query(
    `INSERT INTO complaint_status_history (complaint_id, old_status, new_status, updated_at)
     VALUES (?, ?, ?, NOW())`,
    [complaintDbId, oldStatus, newStatus]
  );
}

async function ensureStatusHistoryTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS complaint_status_history (
      id INT AUTO_INCREMENT PRIMARY KEY,
      complaint_id INT NOT NULL,
      old_status VARCHAR(50) NULL,
      new_status VARCHAR(50) NOT NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE,
      INDEX idx_complaint_status_history_complaint (complaint_id)
    )
  `);
}

ensureStatusHistoryTable().catch((err) => {
  console.error("Failed to ensure complaint_status_history table:", err.message);
});

ensureComplaintResidentColumns().catch((err) => {
  console.error("Failed to ensure complaint resident link columns:", err.message);
});

// Get all complaints
router.get("/", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT ${complaintSelectFields}
      FROM complaints 
      ORDER BY date_filed DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error("Error fetching complaints:", err);
    res.status(500).json({ message: "Error fetching complaints" });
  }
});

// Get status update history for a complaint
router.get("/:id/status-history", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const [complaintRows] = await pool.query("SELECT id FROM complaints WHERE id = ?", [id]);
    if (complaintRows.length === 0) {
      return res.status(404).json({ message: "Complaint not found" });
    }

    const [rows] = await pool.query(
      `SELECT id, complaint_id, old_status, new_status, updated_at
       FROM complaint_status_history
       WHERE complaint_id = ?
       ORDER BY updated_at DESC`,
      [id]
    );

    res.json(rows);
  } catch (err) {
    console.error("Error fetching status history:", err);
    res.status(500).json({ message: "Error fetching status history" });
  }
});

// Quick status update from dashboard dropdown
router.patch("/:id/status", authenticateToken, canEditData, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status || !VALID_STATUSES.includes(status)) {
    return res.status(400).json({
      message: "Invalid status",
      allowed: VALID_STATUSES
    });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [existing] = await connection.query(
      "SELECT id, status FROM complaints WHERE id = ?",
      [id]
    );

    if (existing.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: "Complaint not found" });
    }

    const oldStatus = existing[0].status;
    if (oldStatus !== status) {
      await connection.query(
        "UPDATE complaints SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [status, id]
      );
      await logStatusChange(connection, id, oldStatus, status);
    }

    const [updated] = await connection.query(
      `SELECT ${complaintSelectFields} FROM complaints WHERE id = ?`,
      [id]
    );

    await connection.commit();
    res.json(updated[0]);
  } catch (err) {
    await connection.rollback();
    console.error("Error updating complaint status:", err);
    res.status(500).json({
      message: "Error updating complaint status",
      error: err.message
    });
  } finally {
    connection.release();
  }
});

// Get single complaint
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT ${complaintSelectFields}
      FROM complaints 
      WHERE id = ?
    `, [req.params.id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ message: "Complaint not found" });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error("Error fetching complaint:", err);
    res.status(500).json({ message: "Error fetching complaint" });
  }
});

// Add a new complaint
router.post("/", authenticateToken, canAddData, async (req, res) => {
  const { 
    complaint_id,
    complainant_name,
    complainant_id,
    respondent_name,
    respondent_id,
    complaint_type, 
    date_filed, 
    status = 'Pending', 
    incident_details
  } = req.body;
  
  console.log('Received complaint data:', req.body);
  
  const resolvedComplainantName = await resolveResidentName(complainant_id, complainant_name);
  const resolvedRespondentName = await resolveResidentName(respondent_id, respondent_name);

  // Validate required fields
  if (!complaint_id || !resolvedComplainantName || !resolvedRespondentName || !complaint_type || !date_filed) {
    return res.status(400).json({ 
      message: "Missing required fields",
      required: ["complaint_id", "complainant_name", "respondent_name", "complaint_type", "date_filed"]
    });
  }
  
  try {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [result] = await connection.query(
        `INSERT INTO complaints 
        (complaint_id, complainant_name, complainant_id, respondent_name, respondent_id, complaint_type, date_filed, status, incident_details) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          complaint_id,
          resolvedComplainantName,
          complainant_id || null,
          resolvedRespondentName,
          respondent_id || null,
          complaint_type,
          date_filed,
          status,
          incident_details
        ]
      );

      await logStatusChange(connection, result.insertId, null, status);

      const [newComplaint] = await connection.query(
        `SELECT ${complaintSelectFields} FROM complaints WHERE id = ?`,
        [result.insertId]
      );

      await connection.commit();
      res.status(201).json(newComplaint[0]);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (err) {
    console.error("Error adding complaint:", err);
    
    // Handle duplicate complaint_id
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ 
        message: "Complaint ID already exists"
      });
    }
    
    res.status(500).json({ 
      message: "Error adding complaint"
    });
  }
});

// Update complaint
router.put("/:id", authenticateToken, canEditData, async (req, res) => {
  const { id } = req.params;
  const { 
    complaint_id,
    complainant_name,
    complainant_id,
    respondent_name,
    respondent_id,
    complaint_type, 
    date_filed, 
    status, 
    incident_details
  } = req.body;

  const resolvedComplainantName = await resolveResidentName(complainant_id, complainant_name);
  const resolvedRespondentName = await resolveResidentName(respondent_id, respondent_name);
  
  // Validate required fields
  if (!complaint_id || !resolvedComplainantName || !resolvedRespondentName || !complaint_type || !date_filed || !status) {
    return res.status(400).json({ 
      message: "Missing required fields",
      required: ["complaint_id", "complainant_name", "respondent_name", "complaint_type", "date_filed", "status"]
    });
  }
  
  try {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [checkRows] = await connection.query(
        "SELECT id, status FROM complaints WHERE id = ?",
        [id]
      );
      if (checkRows.length === 0) {
        await connection.rollback();
        return res.status(404).json({ message: "Complaint not found" });
      }

      const oldStatus = checkRows[0].status;

      await connection.query(
        `UPDATE complaints SET 
        complaint_id = ?, 
        complainant_name = ?,
        complainant_id = ?,
        respondent_name = ?, 
        respondent_id = ?,
        complaint_type = ?, 
        date_filed = ?, 
        status = ?, 
        incident_details = ?,
        updated_at = CURRENT_TIMESTAMP
        WHERE id = ?`,
        [
          complaint_id,
          resolvedComplainantName,
          complainant_id || null,
          resolvedRespondentName,
          respondent_id || null,
          complaint_type,
          date_filed,
          status,
          incident_details,
          id
        ]
      );

      if (oldStatus !== status) {
        await logStatusChange(connection, id, oldStatus, status);
      }

      const [updatedComplaint] = await connection.query(
        `SELECT ${complaintSelectFields} FROM complaints WHERE id = ?`,
        [id]
      );

      await connection.commit();
      res.json(updatedComplaint[0]);
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (err) {
    console.error("Error updating complaint:", err);
    
    // Handle duplicate complaint_id
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ 
        message: "Complaint ID already exists"
      });
    }
    
    res.status(500).json({ 
      message: "Error updating complaint"
    });
  }
});

// Delete complaint
router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  try {
    // First check if complaint exists
    const [checkRows] = await pool.query("SELECT id FROM complaints WHERE id = ?", [id]);
    if (checkRows.length === 0) {
      return res.status(404).json({ message: "Complaint not found" });
    }
    
    await pool.query("DELETE FROM complaints WHERE id = ?", [id]);
    
    res.json({ 
      message: "Complaint deleted successfully",
      deletedId: id
    });
  } catch (err) {
    console.error("Error deleting complaint:", err);
    res.status(500).json({ 
      message: "Error deleting complaint"
    });
  }
});

// Search complaints
router.get("/search/:query", async (req, res) => {
  try {
    const { query } = req.params;
    const searchTerm = `%${query}%`;
    
    const [rows] = await pool.query(`
      SELECT 
        id,
        complaint_id,
        complainant_name,
        respondent_name, 
        complaint_type, 
        date_filed, 
        status, 
        incident_details
      FROM complaints 
      WHERE 
        complaint_id LIKE ? OR
        complainant_name LIKE ? OR
        respondent_name LIKE ? OR
        complaint_type LIKE ? OR
        status LIKE ?
      ORDER BY date_filed DESC
    `, [searchTerm, searchTerm, searchTerm, searchTerm, searchTerm]);
    
    res.json(rows);
  } catch (err) {
    console.error("Error searching complaints:", err);
    res.status(500).json({ message: "Error searching complaints" });
  }
});

// Get complaints by status
router.get("/status/:status", async (req, res) => {
  try {
    const { status } = req.params;
    
    const [rows] = await pool.query(`
      SELECT 
        id,
        complaint_id,
        complainant_name,
        respondent_name, 
        complaint_type, 
        date_filed, 
        status, 
        incident_details
      FROM complaints 
      WHERE status = ?
      ORDER BY date_filed DESC
    `, [status]);
    
    res.json(rows);
  } catch (err) {
    console.error("Error fetching complaints by status:", err);
    res.status(500).json({ message: "Error fetching complaints by status" });
  }
});

export default router;