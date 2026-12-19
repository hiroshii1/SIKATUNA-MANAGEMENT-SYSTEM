import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import residentsRoutes from './routes/residents.js';  // Changed from './src/routes/residents.js'
import authRoutes from './routes/auth.js';  // Changed from './src/routes/auth.js'
import householdsRoutes from './routes/households.js';  // Changed from './src/routes/households.js'
import complaintsRoutes from './routes/complaint.js';  // Changed from './src/routes/complaint.js'
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from uploads directory with browser caching
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), { maxAge: '1d' }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/residents', residentsRoutes);
app.use('/api/households', householdsRoutes);
app.use('/api/complaints', complaintsRoutes);

// Basic route
app.get('/', (req, res) => {
  res.json({ message: 'Barangay Management System API' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});