-- Migration: Add year_of_residency column to residents table
ALTER TABLE residents
  ADD COLUMN year_of_residency INT NULL AFTER special_classification;
