-- Drop security audit log + device session tables.
-- Core auth uses refresh_tokens (kept). user_sessions was unused by login/logout.

DROP TABLE IF EXISTS careerops.audit_logs CASCADE;
DROP TABLE IF EXISTS careerops.audit_log CASCADE;
DROP TABLE IF EXISTS careerops.user_sessions CASCADE;
