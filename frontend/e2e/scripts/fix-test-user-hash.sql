-- Local and CI only. Do not run this against staging or production:
-- V143 rotates the published hash there, and boot fails if it is put back.
SET search_path TO careerops;
UPDATE users
SET password_hash = '$2b$10$IHxaaMWKd/byJ8IJRd4XM.Pw9RjfP7GbOkHyXqQyDbTkyIFhTn68i'
WHERE lower(email) = 'test@newcareer.com';
