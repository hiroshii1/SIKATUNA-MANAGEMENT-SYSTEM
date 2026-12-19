import dotenv from 'dotenv';
import pool from '../src/config/db.js';

dotenv.config();

const COLUMNS_TO_ADD = [
  { name: 'place_of_birth', def: 'VARCHAR(200) NULL' },
  { name: 'nationality', def: 'VARCHAR(100) NULL' },
  { name: 'employment_status', def: 'VARCHAR(100) NULL' },
  { name: 'special_classification', def: 'VARCHAR(100) NULL' },
];

async function run() {
  try {
    const dbName = process.env.DB_NAME || 'barangay_bis';
    const [cols] = await pool.query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'residents'`,
      [dbName]
    );

    const existing = new Set(cols.map((c) => c.COLUMN_NAME));
    const missing = COLUMNS_TO_ADD.filter((c) => !existing.has(c.name));

    if (missing.length === 0) {
      console.log('All resident profile columns already exist.');
      process.exit(0);
    }

    const addClauses = missing.map((c) => `ADD COLUMN \`${c.name}\` ${c.def}`).join(', ');
    await pool.query(`ALTER TABLE residents ${addClauses}`);
    console.log(`Added columns to residents table: ${missing.map((c) => c.name).join(', ')}`);
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }
}

run();
