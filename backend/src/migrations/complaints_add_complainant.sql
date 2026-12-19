-- Run this on your barangay_bis database to complete complaint form requirements.
-- Example: mysql -u root -p barangay_bis < complaints_add_complainant.sql

USE barangay_bis;

-- Person filing the complaint
ALTER TABLE complaints
  ADD COLUMN complainant_name VARCHAR(255) NULL AFTER complaint_id;

-- Widen complaint_type for longer Philippine complaint labels
ALTER TABLE complaints
  MODIFY COLUMN complaint_type VARCHAR(150) NOT NULL;

-- respondent_name already stores the person being complained about.
-- After running this script, restart your backend and file new complaints from the updated form.
