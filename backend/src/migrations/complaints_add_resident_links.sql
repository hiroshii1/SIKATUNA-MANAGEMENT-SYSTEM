-- Link complaints to residents for complainant and respondent.
-- Example: mysql -u root -p barangay_bis < complaints_add_resident_links.sql

USE barangay_bis;

ALTER TABLE complaints
  ADD COLUMN complainant_id INT NULL AFTER complainant_name,
  ADD COLUMN respondent_id INT NULL AFTER respondent_name,
  ADD CONSTRAINT fk_complaints_complainant
    FOREIGN KEY (complainant_id) REFERENCES residents(id) ON DELETE SET NULL,
  ADD CONSTRAINT fk_complaints_respondent
    FOREIGN KEY (respondent_id) REFERENCES residents(id) ON DELETE SET NULL;

CREATE INDEX idx_complaints_complainant_id ON complaints (complainant_id);
CREATE INDEX idx_complaints_respondent_id ON complaints (respondent_id);
