-- Retire the published V110 / V118 seed passwords on every database except local dev.
-- Those migrations are already applied on production, so they cannot be edited.
-- ${environment} is SPRING_PROFILES_ACTIVE at migrate time (see application.properties).
-- The replacement hash is bcrypt of a random password that is not stored.
-- Rows are kept so foreign keys are not cascaded away. A seed admin that still
-- had the published password is demoted; set a new password and role out of band
-- if that account must be used again.
SET search_path TO careerops;

UPDATE users
SET password_hash = '$2a$10$q9esNL69.6.Vulzsc8F7kuKejj527hj07mFGoboZh422Q2xxDDJQG',
    role = CASE
        WHEN lower(email) = 'dev@careerops.ie' AND role = 'ADMIN' THEN 'USER'
        ELSE role
    END
WHERE lower(email) IN ('dev@careerops.ie', 'test@newcareer.com')
  AND password_hash IN (
      '$2a$10$7Msp1neK3hLcWN6p8DMYdedT.UaBxkRc4Svowrq/kWSHu.2QBLGsy',
      '$2b$10$IHxaaMWKd/byJ8IJRd4XM.Pw9RjfP7GbOkHyXqQyDbTkyIFhTn68i'
  )
  AND '${environment}' <> 'dev';
