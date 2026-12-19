import dotenv from 'dotenv';
import pool from '../src/config/db.js';

dotenv.config();

async function run() {
  try {
    const dbName = process.env.DB_NAME || 'barangay_bis';
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'residents'
         AND COLUMN_NAME = 'year_of_residency'`,
      [dbName]
    );

    if (cols.length > 0) {
      console.log('Column year_of_residency already exists in residents table.');
      process.exit(0);
    }

    await pool.query(
      'ALTER TABLE residents ADD COLUMN year_of_residency INT NULL AFTER special_classification'
    );
    console.log('Added column year_of_residency to residents table.');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }
}

run();
