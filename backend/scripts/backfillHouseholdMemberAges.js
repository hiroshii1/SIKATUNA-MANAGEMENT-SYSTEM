import dotenv from 'dotenv';
import pool from '../src/config/db.js';

dotenv.config();

const calculateAge = (dob) => {
  if (!dob) return null;
  const birthDate = new Date(dob);
  if (Number.isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
};

const parseMembers = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Legacy free-text
  }
  return String(raw)
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
};

async function run() {
  try {
    const [residents] = await pool.query('SELECT first_name, middle_name, last_name, dob FROM residents');
    const ageByName = new Map();
    for (const r of residents) {
      const age = calculateAge(r.dob);
      if (age === null) continue;
      const fullName = [r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' ').trim().toLowerCase();
      const shortName = `${r.first_name} ${r.last_name}`.trim().toLowerCase();
      ageByName.set(fullName, age);
      if (!ageByName.has(shortName)) ageByName.set(shortName, age);
    }

    const [households] = await pool.query('SELECT id, household_member FROM households');
    let updatedCount = 0;

    for (const h of households) {
      const rawMembers = parseMembers(h.household_member);
      let changed = false;

      const updatedMembers = rawMembers.map((item) => {
        if (typeof item === 'object' && item !== null) {
          const name = String(item.name || '').trim();
          if (item.age !== undefined && item.age !== null && String(item.age).trim() !== '') {
            return { name, age: Number(item.age) };
          }
          const matchedAge = ageByName.get(name.toLowerCase()) ?? null;
          if (matchedAge !== null) changed = true;
          return { name, age: matchedAge };
        }
        const name = String(item || '').trim();
        changed = true;
        return { name, age: ageByName.get(name.toLowerCase()) ?? null };
      }).filter((m) => m.name);

      if (changed) {
        await pool.query(
          'UPDATE households SET household_member = ? WHERE id = ?',
          [JSON.stringify(updatedMembers), h.id]
        );
        updatedCount += 1;
      }
    }

    console.log(`Updated ${updatedCount} household(s) with family member ages.`);
    process.exit(0);
  } catch (err) {
    console.error('Backfill failed:', err.message);
    process.exit(1);
  }
}

run();
