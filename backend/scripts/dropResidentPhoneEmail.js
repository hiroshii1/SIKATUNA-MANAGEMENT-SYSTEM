import dotenv from 'dotenv';
import pool from '../src/config/db.js';

dotenv.config();

async function run() {
  try {
    const dbName = process.env.DB_NAME || 'barangay_bis';
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'residents'
         AND COLUMN_NAME IN ('phone', 'email')`,
      [dbName]
    );

    const existing = cols.map((c) => c.COLUMN_NAME);
    if (existing.length === 0) {
      console.log('Columns phone and email already removed from residents table.');
      process.exit(0);
    }

    const dropClauses = existing.map((col) => `DROP COLUMN \`${col}\``).join(', ');
    await pool.query(`ALTER TABLE residents ${dropClauses}`);
    console.log(`Dropped columns from residents table: ${existing.join(', ')}`);
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }
}

run();
