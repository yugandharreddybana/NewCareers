-- Dossier array/json columns used by UserProfile (H2 local uses h2-init.sql ALTERs).
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS profile_data JSONB;
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS languages TEXT[];
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS certifications TEXT[];
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS publications JSONB;
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS "references" JSONB;
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS facts TEXT[];
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS custom_sections JSONB;
