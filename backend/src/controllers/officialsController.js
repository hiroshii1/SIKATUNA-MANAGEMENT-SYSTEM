const db = require('../config/db');
const path = require('path');
const fs = require('fs');

const UPLOADS_DIR = path.join(__dirname, '../../uploads/officials');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

exports.getAllOfficials = async (req, res) => {
  try {
    // Check if user is super admin
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({ message: 'Access denied. Officials management is for Super Admin only.' });
    }
    
    const [results] = await db.query(
      'SELECT * FROM officials ORDER BY order_no, position, full_name'
    );
    res.json(results);
  } catch (error) {
    console.error('Error fetching officials:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Update all other CRUD operations in officialsController.js similarly:
// Add this check at the beginning of each function:
if (req.user.role !== 'super_admin') {
  return res.status(403).json({ message: 'Access denied. Super Admin only.' });
}