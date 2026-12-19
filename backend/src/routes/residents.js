import express from 'express'
import pool from '../config/db.js'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { authenticateToken, canAddData, canEditData, canManageData, requireSuperAdmin } from '../middleware/authMiddleware.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const router = express.Router()

const uploadDir = path.join(__dirname, '../../uploads/residents')
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true })
  console.log(`Created upload directory: ${uploadDir}`)
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir)
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname)
    cb(null, uniqueName)
  }
})

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp']
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(new Error('Only image files (JPEG, PNG, GIF, WEBP) are allowed!'), false)
  }
}

const upload = multer({ 
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024
  }
})

// ✅ Get residents by status (both roles can view). Query: ?status=active|inactive
router.get('/', authenticateToken, async (req, res) => {
  try {
    const statusParam = (req.query.status || 'active').toLowerCase()
    const dbStatus = statusParam === 'inactive' ? 'transferred' : 'active'

    const [rows] = await pool.query(
      'SELECT * FROM residents WHERE status = ? ORDER BY created_at DESC',
      [dbStatus]
    )

    const residentsWithPhoto = rows.map(r => ({
      ...r,
      photo: r.photo ? `${req.protocol}://${req.get('host')}${r.photo}` : null,
      is_voter: Boolean(r.is_voter)
    }))

    res.json(residentsWithPhoto)
  } catch (err) {
    console.error('Error fetching residents:', err)
    res.status(500).json({ message: err.message })
  }
})

// ✅ Get residents statistics (super admin only) — must be before /:id
router.get('/statistics/summary', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const [totalResidents] = await pool.query("SELECT COUNT(*) as total FROM residents WHERE status = 'active'")
    const [voters] = await pool.query("SELECT COUNT(*) as total FROM residents WHERE is_voter = 1 AND status = 'active'")
    const [genderStats] = await pool.query("SELECT gender, COUNT(*) as count FROM residents WHERE gender IS NOT NULL AND status = 'active' GROUP BY gender")
    const [ageStats] = await pool.query(`
      SELECT 
        CASE 
          WHEN TIMESTAMPDIFF(YEAR, dob, CURDATE()) < 18 THEN 'Under 18'
          WHEN TIMESTAMPDIFF(YEAR, dob, CURDATE()) BETWEEN 18 AND 30 THEN '18-30'
          WHEN TIMESTAMPDIFF(YEAR, dob, CURDATE()) BETWEEN 31 AND 50 THEN '31-50'
          WHEN TIMESTAMPDIFF(YEAR, dob, CURDATE()) BETWEEN 51 AND 65 THEN '51-65'
          ELSE 'Over 65'
        END as age_group,
        COUNT(*) as count
      FROM residents 
      WHERE dob IS NOT NULL AND status = 'active'
      GROUP BY age_group
    `)

    res.json({
      total: totalResidents[0].total,
      voters: voters[0].total,
      genderStats,
      ageStats,
      nonVoters: totalResidents[0].total - voters[0].total
    })
  } catch (err) {
    console.error('Error fetching statistics:', err)
    res.status(500).json({ message: err.message })
  }
})

// ✅ Debug route — must be before /:id
router.get('/debug/check-photo/:filename', authenticateToken, async (req, res) => {
  const filename = req.params.filename
  const photoPath = path.join(uploadDir, filename)
  if (fs.existsSync(photoPath)) {
    res.json({ 
      exists: true, 
      path: photoPath, 
      fullUrl: `${req.protocol}://${req.get('host')}/uploads/residents/${filename}` 
    })
  } else {
    res.json({ exists: false, path: photoPath })
  }
})

function buildResidentFullName(resident) {
  return [resident.first_name, resident.middle_name, resident.last_name]
    .filter(Boolean)
    .join(' ')
    .trim()
}

// ✅ Get complaints linked to a resident (both roles can view)
router.get('/:id/complaints', authenticateToken, async (req, res) => {
  try {
    const [residentRows] = await pool.query('SELECT * FROM residents WHERE id = ?', [req.params.id])
    if (residentRows.length === 0) {
      return res.status(404).json({ message: 'Resident not found' })
    }

    const resident = residentRows[0]
    const fullName = buildResidentFullName(resident)
    const shortName = `${resident.first_name} ${resident.last_name}`.trim()
    const nameMatches = [fullName, shortName]

    const [rows] = await pool.query(
      `SELECT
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
         CASE
           WHEN respondent_id = ? OR TRIM(respondent_name) IN (?, ?) THEN 'respondent'
           ELSE 'complainant'
         END AS role
       FROM complaints
       WHERE respondent_id = ?
          OR complainant_id = ?
          OR TRIM(respondent_name) IN (?, ?)
          OR TRIM(complainant_name) IN (?, ?)
       ORDER BY date_filed DESC`,
      [
        req.params.id,
        ...nameMatches,
        req.params.id,
        req.params.id,
        ...nameMatches,
        ...nameMatches
      ]
    )

    res.json(rows)
  } catch (err) {
    console.error('Error fetching resident complaints:', err)
    res.status(500).json({ message: err.message })
  }
})

// ✅ Get single resident (both roles can view)
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM residents WHERE id = ?', [req.params.id])
    if (rows.length === 0) return res.status(404).json({ message: 'Resident not found' })

    const resident = rows[0]
    if (resident.photo) {
      resident.photo = `${req.protocol}://${req.get('host')}${resident.photo}`
    }
    resident.is_voter = Boolean(resident.is_voter)

    res.json(resident)
  } catch (err) {
    console.error('Error fetching resident:', err)
    res.status(500).json({ message: err.message })
  }
})

// ✅ Create new resident with optional photo (both roles can add)
router.post('/', authenticateToken, canAddData, upload.single('photo'), async (req, res) => {
  try {
    const {
      first_name, middle_name, last_name, dob, gender,
      civil_status, place_of_birth, nationality, employment_status,
      special_classification, year_of_residency, address, is_voter
    } = req.body

    if (!first_name || !last_name) {
      return res.status(400).json({ message: 'First name and last name are required' })
    }

    const isVoterBoolean = is_voter === 'true' || is_voter === true ? 1 : 0
    const parsedYearOfResidency =
      year_of_residency !== undefined && year_of_residency !== null && String(year_of_residency).trim() !== ''
        ? Number(year_of_residency)
        : null

    let photo = null
    if (req.file) {
      photo = `/uploads/residents/${req.file.filename}`
      console.log('Photo saved:', photo)
    }

    const [result] = await pool.query(
      `INSERT INTO residents 
        (first_name, middle_name, last_name, dob, gender, civil_status, place_of_birth, nationality, employment_status, special_classification, year_of_residency, address, photo, is_voter, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        first_name, middle_name, last_name, dob, gender, civil_status,
        place_of_birth, nationality || null, employment_status || null,
        special_classification || null,
        Number.isNaN(parsedYearOfResidency) ? null : parsedYearOfResidency,
        address, photo, isVoterBoolean
      ]
    )

    const fullPhotoUrl = photo ? `${req.protocol}://${req.get('host')}${photo}` : null

    res.status(201).json({ 
      id: result.insertId, 
      message: 'Resident added successfully', 
      photo: fullPhotoUrl,
      is_voter: Boolean(isVoterBoolean)
    })
  } catch (err) {
    console.error('Error creating resident:', err)
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Resident with similar details already exists' })
    }
    res.status(500).json({ message: err.message })
  }
})

// ✅ Update resident with optional new photo (both roles can edit)
router.put('/:id', authenticateToken, canEditData, upload.single('photo'), async (req, res) => {
  try {
    const {
      first_name, middle_name, last_name, dob, gender,
      civil_status, place_of_birth, nationality, employment_status,
      special_classification, year_of_residency, address, is_voter
    } = req.body

    if (!first_name || !last_name) {
      return res.status(400).json({ message: 'First name and last name are required' })
    }

    const [existingRows] = await pool.query('SELECT * FROM residents WHERE id = ?', [req.params.id])
    if (existingRows.length === 0) {
      return res.status(404).json({ message: 'Resident not found' })
    }

    const isVoterBoolean = is_voter === 'true' || is_voter === true ? 1 : 0
    const parsedYearOfResidency =
      year_of_residency !== undefined && year_of_residency !== null && String(year_of_residency).trim() !== ''
        ? Number(year_of_residency)
        : null
    const currentResident = existingRows[0]
    let photo = currentResident.photo

    if (req.file) {
      photo = `/uploads/residents/${req.file.filename}`
      if (currentResident.photo) {
        const oldPhotoPath = path.join(uploadDir, path.basename(currentResident.photo))
        if (fs.existsSync(oldPhotoPath)) {
          fs.unlinkSync(oldPhotoPath)
          console.log('Deleted old photo:', oldPhotoPath)
        }
      }
    }

    await pool.query(
      `UPDATE residents 
       SET first_name=?, middle_name=?, last_name=?, dob=?, gender=?, 
           civil_status=?, place_of_birth=?, nationality=?, employment_status=?, 
           special_classification=?, year_of_residency=?, address=?, photo=?, is_voter=?, updated_at = NOW()
       WHERE id=?`,
      [
        first_name, middle_name, last_name, dob, gender, civil_status,
        place_of_birth, nationality || null, employment_status || null,
        special_classification || null,
        Number.isNaN(parsedYearOfResidency) ? null : parsedYearOfResidency,
        address, photo, isVoterBoolean, req.params.id
      ]
    )

    res.json({ 
      message: 'Resident updated successfully',
      photo: photo ? `${req.protocol}://${req.get('host')}${photo}` : null,
      is_voter: Boolean(isVoterBoolean)
    })
  } catch (err) {
    console.error('Error updating resident:', err)
    res.status(500).json({ message: err.message })
  }
})

// ✅ Transfer out resident with remarks (super admin only) — must be before /:id delete
router.patch('/:id/transfer-out', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const { remarks } = req.body

    if (!remarks || !remarks.trim()) {
      return res.status(400).json({ message: 'Remarks are required for transfer out.' })
    }

    const [rows] = await pool.query('SELECT * FROM residents WHERE id = ?', [req.params.id])
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Resident not found' })
    }

    const resident = rows[0]
    if (resident.status === 'transferred') {
      return res.status(400).json({ message: 'Resident has already been transferred out.' })
    }

    await pool.query(
      `UPDATE residents 
       SET status = 'transferred', 
           transfer_remarks = ?, 
           transferred_at = NOW(),
           updated_at = NOW()
       WHERE id = ?`,
      [remarks.trim(), req.params.id]
    )

    res.json({ 
      message: 'Resident successfully transferred out.',
      id: req.params.id,
      transfer_remarks: remarks.trim(),
      transferred_at: new Date().toISOString()
    })
  } catch (err) {
    console.error('Error transferring out resident:', err)
    res.status(500).json({ message: err.message })
  }
})

// ✅ Restore transferred resident back to active (super admin only)
router.patch('/:id/restore', authenticateToken, requireSuperAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM residents WHERE id = ?', [req.params.id])
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Resident not found' })
    }

    const resident = rows[0]
    if (resident.status !== 'transferred') {
      return res.status(400).json({ message: 'Only transferred residents can be restored.' })
    }

    await pool.query(
      `UPDATE residents 
       SET status = 'active', 
           transfer_remarks = NULL, 
           transferred_at = NULL,
           updated_at = NOW()
       WHERE id = ?`,
      [req.params.id]
    )

    res.json({
      message: 'Resident restored successfully.',
      id: req.params.id
    })
  } catch (err) {
    console.error('Error restoring resident:', err)
    res.status(500).json({ message: err.message })
  }
})

// ✅ Delete resident permanently (super admin only)
router.delete('/:id', authenticateToken, canManageData, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM residents WHERE id = ?', [req.params.id])
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Resident not found' })
    }

    const resident = rows[0]
    if (resident.photo) {
      const photoPath = path.join(uploadDir, path.basename(resident.photo))
      if (fs.existsSync(photoPath)) {
        fs.unlinkSync(photoPath)
        console.log('Deleted photo:', photoPath)
      }
    }

    await pool.query('DELETE FROM residents WHERE id = ?', [req.params.id])
    res.json({ message: 'Resident deleted successfully' })
  } catch (err) {
    console.error('Error deleting resident:', err)
    res.status(500).json({ message: err.message })
  }
})

// ✅ Multer error handling
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'File too large. Maximum size is 5MB.' })
    }
    return res.status(400).json({ message: error.message })
  }
  if (error.message === 'Only image files (JPEG, PNG, GIF, WEBP) are allowed!') {
    return res.status(400).json({ message: error.message })
  }
  res.status(400).json({ message: error.message })
})

export default router