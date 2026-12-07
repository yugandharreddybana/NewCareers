-- Persist CV certifications on the profile (JSONB list of strings).
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS certifications JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN careerops.user_profiles.certifications IS
    'Certification names extracted from the CV or edited on the profile page';
