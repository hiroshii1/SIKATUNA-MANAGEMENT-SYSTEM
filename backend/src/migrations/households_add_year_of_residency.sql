-- Migration: Add year_of_residency column to households table
ALTER TABLE households
  ADD COLUMN year_of_residency INT NULL AFTER household_surname;
