-- Migration: Add nationality, employment_status, and special_classification to residents table
ALTER TABLE residents
  ADD COLUMN nationality VARCHAR(100) NULL AFTER place_of_birth,
  ADD COLUMN employment_status VARCHAR(100) NULL AFTER nationality,
  ADD COLUMN special_classification VARCHAR(100) NULL AFTER employment_status;
