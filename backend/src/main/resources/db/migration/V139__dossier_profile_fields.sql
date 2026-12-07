-- Profile-parity single profile: rich editor blob + shared basics columns.
-- No multi-profile: still one user_profiles row per user.
-- H2-safe: avoid NOT NULL on add-column (Hibernate/H2 copy-table path rejects NULLs).

ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS phone            VARCHAR(64);
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS dob              VARCHAR(32);
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS show_age         BOOLEAN DEFAULT FALSE;
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS street_address   VARCHAR(255);
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS city             VARCHAR(100);
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS country          VARCHAR(100);
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS summary          TEXT;
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS profile_data_legacy  JSONB DEFAULT '{}'::jsonb;
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS section_order    JSONB;
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS levels_from      VARCHAR(32);
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS levels_to        VARCHAR(32);
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS workplace        JSONB;
ALTER TABLE careerops.user_profiles
    ADD COLUMN IF NOT EXISTS photo            JSONB;

UPDATE careerops.user_profiles SET show_age = FALSE WHERE show_age IS NULL;
UPDATE careerops.user_profiles SET profile_data_legacy = '{}'::jsonb WHERE profile_data_legacy IS NULL;

-- Seed city/country from location when shaped like "City, Country"
UPDATE careerops.user_profiles
SET city = TRIM(SPLIT_PART(location, ',', 1)),
    country = NULLIF(TRIM(SUBSTRING(location FROM POSITION(',' IN location) + 1)), '')
WHERE location IS NOT NULL
  AND location LIKE '%,%'
  AND (city IS NULL OR city = '')
  AND (country IS NULL OR country = '');

-- Seed summary from long goal_title (legacy overloaded headline/summary)
UPDATE careerops.user_profiles
SET summary = goal_title
WHERE summary IS NULL
  AND goal_title IS NOT NULL
  AND LENGTH(goal_title) > 120;
