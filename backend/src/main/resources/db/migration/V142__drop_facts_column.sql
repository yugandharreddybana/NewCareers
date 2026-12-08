-- Remove facts column (Facts about me profile section removed)
ALTER TABLE careerops.user_profiles DROP COLUMN IF EXISTS facts;
