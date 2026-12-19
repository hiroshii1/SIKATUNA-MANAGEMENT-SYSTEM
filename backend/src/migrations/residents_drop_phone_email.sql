-- Migration: Remove phone and email columns from residents table
ALTER TABLE residents
  DROP COLUMN phone,
  DROP COLUMN email;
