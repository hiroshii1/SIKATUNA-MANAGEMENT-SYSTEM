import dotenv from 'dotenv';
import pool from '../src/config/db.js';

dotenv.config();

const MALE_FIRST_NAMES = [
  'Juan', 'Jose', 'Pedro', 'Carlos', 'Miguel', 'Rafael', 'Antonio', 'Fernando',
  'Ricardo', 'Eduardo', 'Roberto', 'Gabriel', 'Daniel', 'Mark', 'Christian',
  'Joshua', 'Paolo', 'Angelo', 'Marco', 'Andres', 'Emilio', 'Ramon', 'Arturo',
  'Ernesto', 'Vicente', 'Leonardo', 'Mateo', 'Lucas', 'Nathan', 'Adrian',
  'Jerome', 'Kevin', 'Bryan', 'Dennis', 'Noel', 'Joel', 'Alvin', 'Marvin',
  'Renato', 'Danilo', 'Rolando', 'Rodolfo', 'Teodoro', 'Bienvenido', 'Nestor',
  'Reynaldo', 'Wilfredo', 'Armando', 'Oscar', 'Hector'
];

const FEMALE_FIRST_NAMES = [
  'Maria', 'Ana', 'Rosa', 'Elena', 'Carmen', 'Teresa', 'Lucia', 'Sofia',
  'Isabel', 'Clara', 'Patricia', 'Angela', 'Beatriz', 'Camille', 'Bianca',
  'Andrea', 'Nicole', 'Hannah', 'Grace', 'Joy', 'Liza', 'Maricel', 'Rowena',
  'Evelyn', 'Teresita', 'Remedios', 'Lourdes', 'Corazon', 'Milagros', 'Erlinda',
  'Natividad', 'Rosario', 'Cristina', 'Michelle', 'Jennifer', 'Catherine',
  'Jasmine', 'Katrina', 'Clarissa', 'Margarita', 'Veronica', 'Diana', 'Lorna',
  'Sonia', 'Norma', 'Gloria', 'Fe', 'Luz', 'Alma', 'Celia'
];

const MIDDLE_NAMES = [
  'Reyes', 'Santos', 'Cruz', 'Bautista', 'Ocampo', 'Garcia', 'Mendoza',
  'Torres', 'Tomas', 'Andres', 'Marquez', 'Ramos', 'Aquino', 'Castro',
  'Rivera', 'Flores', 'Diaz', 'Villanueva', 'Pascual', 'Salazar'
];

const SURNAMES = [
  'Dela Cruz', 'Santos', 'Reyes', 'Garcia', 'Mendoza', 'Bautista', 'Villanueva',
  'Ramos', 'Aquino', 'Castro', 'Rivera', 'Flores', 'Torres', 'Gonzales',
  'Morales', 'Navarro', 'Soriano', 'Cabrera', 'Salazar', 'Pascual'
];

const STREETS = [
  'Rizal Street',
  'Rizal Street',
  'Rizal Street',
  'Rizal Street',
  'Rizal Street',
  'Mabini Street',
  'Mabini Street',
  'Mabini Street',
  'Mabini Street',
  'Bonifacio Avenue',
  'Bonifacio Avenue',
  'Bonifacio Avenue',
  'Bonifacio Avenue',
  'Luna Street',
  'Luna Street',
  'Luna Street',
  'Del Pilar Street',
  'Del Pilar Street',
  'Quezon Street',
  'Burgos Street'
];

const BIRTHPLACES = [
  'Tagbilaran City, Bohol',
  'Cebu City, Cebu',
  'Quezon City, Metro Manila',
  'Manila, Metro Manila',
  'Davao City, Davao del Sur',
  'Iloilo City, Iloilo',
  'Bacolod City, Negros Occidental',
  'Cagayan de Oro City',
  'Dumaguete City, Negros Oriental',
  'Sikatuna, Bohol'
];

// 20 households totaling exactly 100 residents across all size buckets
const HOUSEHOLD_SIZES = [
  1, 1,
  2, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5,
  6, 6, 7, 7, 8, 9,
  11
];

const CURRENT_YEAR = new Date().getFullYear();

function formatDate(year, month, day) {
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

async function getStartingHouseholdNumber() {
  const [rows] = await pool.query('SELECT id, household_id FROM households');
  let maxNum = 0;
  for (const row of rows) {
    if (row.id > maxNum) maxNum = row.id;
    const match = String(row.household_id || '').match(/(\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return maxNum;
}

async function run() {
  try {
    const startHhNum = await getStartingHouseholdNumber();

    let maleIdx = 0;
    let femaleIdx = 0;
    let residentCounter = 0;

    const residentsToInsert = [];
    const householdsToInsert = [];

    for (let h = 0; h < 20; h++) {
      const hhSize = HOUSEHOLD_SIZES[h];
      const surname = SURNAMES[h];
      const street = STREETS[h];
      const houseNumber = `${101 + h}`;
      const address = `#${houseNumber} ${street}, Brgy. Sikatuna`;
      const householdId = `HH-${String(startHhNum + h + 1).padStart(4, '0')}`;
      const hhYearOfResidency = 1995 + ((h * 3) % 30); // 1995..2024

      const members = [];
      let representative = '';

      for (let m = 0; m < hhSize; m++) {
        residentCounter += 1;
        const isMale = (residentCounter + h) % 2 === 0;
        const firstName = isMale
          ? MALE_FIRST_NAMES[maleIdx++ % MALE_FIRST_NAMES.length]
          : FEMALE_FIRST_NAMES[femaleIdx++ % FEMALE_FIRST_NAMES.length];
        const middleName = MIDDLE_NAMES[(h + m) % MIDDLE_NAMES.length];
        const fullName = `${firstName} ${middleName} ${surname}`;
        members.push(fullName);

        // Assign realistic age based on role in household
        let age;
        if (m === 0) {
          // Household representative: adult or senior
          age = h % 5 === 0 ? 62 + (h % 14) : 28 + ((h * 5) % 28);
          representative = fullName;
        } else if (m === 1) {
          age = h % 5 === 0 ? 58 + (h % 12) : 26 + ((h * 4) % 26);
        } else if (m <= 3) {
          // Youth / young adults
          age = 15 + ((residentCounter * 3) % 14);
        } else if (m <= 6) {
          // Children
          age = 3 + ((residentCounter * 2) % 12);
        } else {
          // Extended family (adults/seniors)
          age = m % 2 === 0 ? 60 + (residentCounter % 18) : 22 + (residentCounter % 25);
        }

        const birthYear = CURRENT_YEAR - age;
        const birthMonth = ((residentCounter * 5) % 12) + 1;
        const birthDay = ((residentCounter * 7) % 28) + 1;
        const dob = formatDate(birthYear, birthMonth, birthDay);

        // Civil status
        let civilStatus;
        if (age < 18) {
          civilStatus = 'Single';
        } else if (m <= 1 && hhSize > 1) {
          civilStatus = h % 7 === 0 ? 'Widowed' : 'Married';
        } else if (age >= 60 && m > 1) {
          civilStatus = 'Widowed';
        } else if (residentCounter % 11 === 0) {
          civilStatus = 'Separated';
        } else {
          civilStatus = age > 28 && residentCounter % 2 === 0 ? 'Married' : 'Single';
        }

        // Employment status
        let employmentStatus;
        if (age <= 21) {
          employmentStatus = 'Student';
        } else if (age >= 60) {
          employmentStatus = 'Retired';
        } else {
          const empPool = ['Employed', 'Self-Employed', 'Employed', 'Homemaker', 'Unemployed'];
          employmentStatus = empPool[residentCounter % empPool.length];
        }

        // Special classification
        let specialClassification = null;
        if (age >= 60) {
          specialClassification = 'Senior Citizen';
        } else if (residentCounter % 13 === 0) {
          specialClassification = 'PWD';
        } else if (m === 0 && (civilStatus === 'Widowed' || civilStatus === 'Separated') && hhSize > 1) {
          specialClassification = 'Solo Parent';
        } else if (residentCounter % 19 === 0) {
          specialClassification = 'Indigenous People';
        }

        // Year of residency (cannot be earlier than birth year)
        const residentYearOfResidency = Math.min(
          CURRENT_YEAR,
          Math.max(birthYear, hhYearOfResidency)
        );

        const placeOfBirth = BIRTHPLACES[(residentCounter + h) % BIRTHPLACES.length];
        const isVoter = age >= 18 && residentCounter % 5 !== 0 ? 1 : 0;

        residentsToInsert.push([
          firstName,
          middleName,
          surname,
          dob,
          isMale ? 'Male' : 'Female',
          civilStatus,
          placeOfBirth,
          'Filipino',
          employmentStatus,
          specialClassification,
          residentYearOfResidency,
          address,
          null,
          isVoter,
          'active'
        ]);
      }

      householdsToInsert.push([
        householdId,
        houseNumber,
        street,
        representative,
        surname,
        hhYearOfResidency,
        members.length,
        JSON.stringify(members)
      ]);
    }

    await pool.query(
      `INSERT INTO residents
        (first_name, middle_name, last_name, dob, gender, civil_status, place_of_birth,
         nationality, employment_status, special_classification, year_of_residency,
         address, photo, is_voter, status)
       VALUES ?`,
      [residentsToInsert]
    );

    await pool.query(
      `INSERT INTO households
        (household_id, house_number, street_name, household_representative,
         household_surname, year_of_residency, total_family_member, household_member)
       VALUES ?`,
      [householdsToInsert]
    );

    console.log(`Successfully inserted ${residentsToInsert.length} residents and ${householdsToInsert.length} households.`);
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  }
}

run();
