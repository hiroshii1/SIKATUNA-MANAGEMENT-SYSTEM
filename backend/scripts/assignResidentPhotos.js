import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import pool from '../src/config/db.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadDir = path.join(__dirname, '../uploads/residents');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const MALE_PALETTES = [
  ['#1565c0', '#42a5f5'],
  ['#00695c', '#26a69a'],
  ['#283593', '#5c6bc0'],
  ['#0277bd', '#29b6f6'],
  ['#2e7d32', '#66bb6a'],
  ['#37474f', '#78909c']
];

const FEMALE_PALETTES = [
  ['#ad1457', '#ec407a'],
  ['#6a1b9a', '#ab47bc'],
  ['#c62828', '#ef5350'],
  ['#d84315', '#ff7043'],
  ['#00838f', '#26c6da'],
  ['#4527a0', '#7e57c2']
];

const SKIN_TONES = ['#f3c6a5', '#e8b490', '#d99e77', '#c6865e'];
const HAIR_COLORS = ['#1e293b', '#27272a', '#3f2e21', '#4a3728'];
const SHIRT_COLORS = ['#ffffff', '#e0f2fe', '#fef3c7', '#dcfce7', '#f3e8ff', '#ffe4e6'];

function buildPortraitSvg(resident) {
  const isFemale = (resident.gender || '').toLowerCase() === 'female';
  const palettes = isFemale ? FEMALE_PALETTES : MALE_PALETTES;
  const [bg1, bg2] = palettes[resident.id % palettes.length];
  const skin = SKIN_TONES[resident.id % SKIN_TONES.length];
  const hair = HAIR_COLORS[(resident.id * 3) % HAIR_COLORS.length];
  const shirt = SHIRT_COLORS[(resident.id * 5) % SHIRT_COLORS.length];
  const initials = `${(resident.first_name || 'R')[0]}${(resident.last_name || '')[0]}`.toUpperCase();

  const hairBack = isFemale
    ? `<path d="M58 94 C54 62, 72 40, 100 40 C128 40, 146 62, 142 94 L146 132 C136 126, 126 122, 100 122 C74 122, 64 126, 54 132 Z" fill="${hair}"/>`
    : '';

  const hairTop = isFemale
    ? `<path d="M62 84 C62 56, 78 44, 100 44 C122 44, 138 56, 138 84 C128 70, 114 66, 100 66 C86 66, 72 70, 62 84 Z" fill="${hair}"/>`
    : `<path d="M65 80 C65 54, 80 44, 100 44 C120 44, 135 54, 135 80 C126 68, 114 64, 100 64 C86 64, 74 68, 65 80 Z" fill="${hair}"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="200" height="200" fill="url(#bg)"/>
  <circle cx="165" cy="35" r="28" fill="rgba(255,255,255,0.1)"/>
  <circle cx="30" cy="170" r="36" fill="rgba(255,255,255,0.08)"/>
  ${hairBack}
  <path d="M36 200 C40 156, 66 138, 100 138 C134 138, 160 156, 164 200 Z" fill="${shirt}"/>
  <rect x="86" y="116" width="28" height="28" rx="12" fill="${skin}"/>
  <ellipse cx="100" cy="90" rx="34" ry="38" fill="${skin}"/>
  ${hairTop}
  <circle cx="88" cy="92" r="3.5" fill="#1e293b"/>
  <circle cx="112" cy="92" r="3.5" fill="#1e293b"/>
  <path d="M90 108 Q100 115 110 108" stroke="#7c2d12" stroke-width="2.8" stroke-linecap="round" fill="none"/>
  <rect x="142" y="156" width="44" height="28" rx="14" fill="rgba(15,23,42,0.55)"/>
  <text x="164" y="175" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#ffffff" text-anchor="middle">${initials}</text>
</svg>`;
}

async function run() {
  try {
    const [residents] = await pool.query(
      'SELECT id, first_name, last_name, gender, photo FROM residents'
    );

    let updated = 0;
    for (const r of residents) {
      const hasExistingFile =
        r.photo &&
        fs.existsSync(path.join(uploadDir, path.basename(r.photo)));

      if (hasExistingFile) continue;

      const filename = `resident-${r.id}.svg`;
      const filepath = path.join(uploadDir, filename);
      fs.writeFileSync(filepath, buildPortraitSvg(r), 'utf8');

      const dbPath = `/uploads/residents/${filename}`;
      await pool.query('UPDATE residents SET photo = ? WHERE id = ?', [dbPath, r.id]);
      updated += 1;
    }

    console.log(`Assigned portrait photos to ${updated} resident(s) (out of ${residents.length} total).`);
    process.exit(0);
  } catch (err) {
    console.error('Failed to assign photos:', err.message);
    process.exit(1);
  }
}

run();
