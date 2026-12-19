// backend/src/middleware/authMiddleware.js
import jwt from 'jsonwebtoken';

// Regular authentication middleware
export const authenticateToken = (req, res, next) => {
  console.log('=== AUTHENTICATE MIDDLEWARE ===');
  
  // Get token from Authorization header
  const authHeader = req.header('Authorization');
  console.log('Authorization header:', authHeader);
  
  const token = authHeader?.replace('Bearer ', '');
  console.log('Token extracted:', token ? 'Yes' : 'No');
  
  if (!token) {
    console.log('No token provided');
    return res.status(401).json({ message: 'Access denied. No token provided.' });
  }
  
  try {
    console.log('Verifying token with secret...');
    console.log('JWT_SECRET exists:', !!process.env.JWT_SECRET);
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log('Token decoded successfully:', decoded);
    req.user = decoded;
    next();
  } catch (error) {
    console.log('Token verification failed:', error.message);
    console.log('Error name:', error.name);
    res.status(401).json({ 
      message: 'Invalid token',
      error: error.message 
    });
  }
};

// Add other middleware functions if needed
export const canAddData = (req, res, next) => {
  console.log('=== CAN ADD DATA MIDDLEWARE ===');
  console.log('User role:', req.user?.role);
  
  if (!req.user) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  
  const allowedRoles = ['super_admin', 'sub_admin'];
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Insufficient permissions to add data' });
  }
  
  next();
};

export const canEditData = (req, res, next) => {
  console.log('=== CAN EDIT DATA MIDDLEWARE ===');
  console.log('User role:', req.user?.role);
  
  if (!req.user) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  
  const allowedRoles = ['super_admin', 'sub_admin'];
  if (!allowedRoles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Insufficient permissions to edit data' });
  }
  
  next();
};

export const canManageData = (req, res, next) => {
  console.log('=== CAN MANAGE DATA MIDDLEWARE ===');
  console.log('User role:', req.user?.role);
  
  if (!req.user) {
    return res.status(401).json({ message: 'Not authenticated' });
  }
  
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ message: 'Insufficient permissions to manage data' });
  }
  
  next();
};

// Super Admin only middleware
export const requireSuperAdmin = (req, res, next) => {
  console.log('=== REQUIRE SUPER ADMIN MIDDLEWARE ===');
  console.log('User from request:', req.user);
  console.log('User role:', req.user?.role);
  
  if (!req.user) {
    console.log('No user object found');
    return res.status(401).json({ message: 'Not authenticated' });
  }
  
  if (req.user.role !== 'super_admin') {
    console.log('User is not super admin, role is:', req.user.role);
    return res.status(403).json({ message: 'Access denied. Super Admin only.' });
  }
  
  console.log('User is super admin, proceeding...');
  next();
};

// Optional: Keep authenticate as alias for backward compatibility
export const authenticate = authenticateToken;