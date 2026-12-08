-- SYNTHETIC AUDIT ONLY: careerops9 isolated H2 database.
INSERT INTO careerops.jobs (id, fingerprint, title, company, location, currency, posted_at, scraped_at)
VALUES
('11111111-1111-4111-8111-111111111101', 'audit-s6-discovered', 'Audit discovery role', 'Fictional Co', 'Dublin', 'EUR', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('11111111-1111-4111-8111-111111111102', 'audit-s6-applied', 'Audit applied role', 'Fictional Co', 'Dublin', 'EUR', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('11111111-1111-4111-8111-111111111103', 'audit-s6-interview', 'Audit interview role', 'Fictional Co', 'Dublin', 'EUR', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

INSERT INTO careerops.user_jobs (id, user_id, job_id, status, kanban_column, match_percent, is_favorite, delivered_at, version)
VALUES
('22222222-2222-4222-8222-222222222201', 'aed7bf40-677b-44d5-8414-a7f280429fd8', '11111111-1111-4111-8111-111111111101', 'Discovered', 'Discovered', 80, FALSE, CURRENT_TIMESTAMP, 0),
('22222222-2222-4222-8222-222222222202', 'aed7bf40-677b-44d5-8414-a7f280429fd8', '11111111-1111-4111-8111-111111111102', 'Applied', 'Applied', 80, FALSE, CURRENT_TIMESTAMP, 0),
('22222222-2222-4222-8222-222222222203', 'aed7bf40-677b-44d5-8414-a7f280429fd8', '11111111-1111-4111-8111-111111111103', 'Interview', 'Interview', 80, FALSE, CURRENT_TIMESTAMP, 0);
