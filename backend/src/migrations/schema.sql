CREATE DATABASE IF NOT EXISTS barangay_bis;
USE barangay_bis;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('super_admin', 'sub_admin') DEFAULT 'sub_admin',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS residents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100),
  dob DATE,
  gender ENUM('Male','Female','Other'),
  civil_status VARCHAR(50),
  place_of_birth VARCHAR(200),
  nationality VARCHAR(100),
  employment_status VARCHAR(100),
  special_classification VARCHAR(100),
  year_of_residency INT NULL,
  address VARCHAR(255),
  photo VARCHAR(255),
  is_voter TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE households (   
  id INT PRIMARY KEY AUTO_INCREMENT,
  household_id VARCHAR(50) UNIQUE NOT NULL,
  house_number VARCHAR(50) NOT NULL,
  street_name VARCHAR(255) NOT NULL,
  household_representative VARCHAR(255),
  household_surname VARCHAR(255),
  year_of_residency INT NULL,
  total_family_member INT DEFAULT 0,
  household_member TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS complaints (
  id INT AUTO_INCREMENT PRIMARY KEY,
  complaint_id VARCHAR(50) UNIQUE NOT NULL,
  complainant_name VARCHAR(255) NOT NULL,
  complainant_id INT NULL,
  respondent_name VARCHAR(255) NOT NULL,
  respondent_id INT NULL,
  complaint_type ENUM(
    'Alitan ng Kapitbahay (Neighborhood Dispute)',
    'Ingay / Alingawngaw (Noise Disturbance)',
    'Pananakit (Physical Injury)',
    'Banta (Threat)',
    'Paninirang-Puri / Oral Defamation',
    'Pagnanakaw (Theft)',
    'Pagsusog sa Ari-arian (Trespassing)',
    'Alitan sa Hangganan (Boundary Dispute)',
    'Pinsala sa Ari-arian (Property Damage)',
    'Karahasan sa Tahanan (Domestic Violence)',
    'Pang-aabuso sa Bata (Child Abuse)',
    'Panliligalig (Harassment)',
    'Basura / Improper Waste Disposal',
    'Droga (Drug-related)',
    'Sugal (Illegal Gambling)',
    'Utang (Unpaid Debt)',
    'Pagpapalayas (Ejectment)',
    'Hayop / Stray Animals',
    'Pampubliko / Public Nuisance',
    'Curfew Violation',
    'Vandalism',
    'Estafa (Swindling)',
    'Iba Pa (Other)'
  ) NOT NULL,
  date_filed DATE NOT NULL,
  status ENUM('Pending', 'Under Investigation', 'Resolved', 'Dismissed') DEFAULT 'Pending',
  incident_details TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (complainant_id) REFERENCES residents(id) ON DELETE SET NULL,
  FOREIGN KEY (respondent_id) REFERENCES residents(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS complaint_status_history (
  id INT AUTO_INCREMENT PRIMARY KEY,
  complaint_id INT NOT NULL,
  old_status VARCHAR(50) NULL,
  new_status VARCHAR(50) NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE,
  INDEX idx_complaint_status_history_complaint (complaint_id)
);

ALTER TABLE residents
  ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active',
  ADD COLUMN transfer_remarks TEXT NULL,
  ADD COLUMN transferred_at DATETIME NULL;

ALTER TABLE households
  ADD COLUMN household_representative VARCHAR(255) NULL,
  ADD COLUMN household_surname VARCHAR(255) NULL;