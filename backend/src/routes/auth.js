// backend/src/routes/auth.js
import express from 'express';
import { 
  login, 
  register, 
  getProfile, 
  getAllUsers, 
  deleteUser 
} from '../controllers/authController.js';
import { authenticateToken, requireSuperAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public routes
router.post('/login', login);

// Protected routes
router.get('/profile', authenticateToken, getProfile);

// Super Admin only routes
router.post('/register', authenticateToken, requireSuperAdmin, register);
router.get('/users', authenticateToken, requireSuperAdmin, getAllUsers);
router.delete('/users/:id', authenticateToken, requireSuperAdmin, deleteUser);

export default router;