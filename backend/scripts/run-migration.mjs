import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_DATABASE || 'barangay_bis',
  port: process.env.DB_PORT || 3306,
  multipleStatements: true,
});

const sql = fs.readFileSync(
  path.resolve(__dirname, '../src/migrations/complaint_status_history.sql'),
  'utf8'
);

try {
  await pool.query(sql);
  console.log('Migration applied successfully');
} catch (err) {
  console.error('Migration error:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
