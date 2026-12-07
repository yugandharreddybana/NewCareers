-- V142__additional_performance_indexes.sql
-- Renumbered from a second V100. GitHub main already applied
-- V100__permit_analytics_full.sql as version 100 (that checksum must stay).
-- This script was never applied on those databases; Flyway rejects the duplicate.
-- Additional performance indexes for hot-path queries identified in codebase audit.
-- All indexes are idempotent (IF NOT EXISTS) and column-aware.
SET search_path TO careerops;

-- ── audit_log: user activity lookups ────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'audit_log' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_audit_log_user_created ON audit_log (user_id, created_at DESC)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'audit_log' AND column_name = 'action'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_audit_log_action_created ON audit_log (action, created_at DESC)';
    END IF;
END $$;

-- ── ai_token_usage: per-user token/cost lookups ─────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'ai_token_usage' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_token_usage_user_created ON ai_token_usage (user_id, created_at DESC)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'ai_token_usage' AND column_name = 'feature'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_ai_token_usage_feature ON ai_token_usage (feature)';
    END IF;
END $$;

-- ── career_memory: per-user memory lookups ──────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'career_memory' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_career_memory_user_category_key ON career_memory (user_id, category, key)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'career_memory' AND column_name = 'memory_enabled'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_career_memory_user_enabled ON career_memory (user_id, memory_enabled) WHERE memory_enabled = TRUE';
    END IF;
END $$;

-- ── notification: per-user unread/read lookups ──────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'notification' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_notification_user_read_created ON notification (user_id, read, created_at DESC)';
    END IF;
END $$;

-- ── contact_interaction: per-user overdue lookups ───────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'contact_interaction' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_contact_interaction_user_created ON contact_interaction (user_id, created_at DESC)';
    END IF;
END $$;

-- ── answer_bank: per-user lookups ───────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'answer_bank' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_answer_bank_user_question ON answer_bank (user_id, question_key)';
    END IF;
END $$;

-- ── interview_session: per-user/track lookups ───────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'interview_session' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_interview_session_user_started ON interview_session (user_id, started_at DESC)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'interview_session' AND column_name = 'track_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_interview_session_track_started ON interview_session (track_id, started_at DESC)';
    END IF;
END $$;

-- ── application_run: per-user lookups ───────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'application_run' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_application_run_user_created ON application_run (user_id, created_at DESC)';
    END IF;
END $$;

-- ── application_cv: per-user-job lookups ────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'application_cv' AND column_name = 'user_job_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_application_cv_user_job ON application_cv (user_job_id)';
    END IF;
END $$;

-- ── network_contact: per-user lookups ───────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'network_contact' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_network_contact_user_created ON network_contact (user_id, created_at DESC)';
    END IF;
END $$;

-- ── job_watchlist: per-user lookups ─────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'job_watchlist' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_job_watchlist_user_created ON job_watchlist (user_id, created_at DESC)';
    END IF;
END $$;

-- ── skill_conversation: per-user lookups ────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'skill_conversation' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_skill_conversation_user_status ON skill_conversation (user_id, status)';
    END IF;
END $$;

-- ── deadline_event: per-user lookups ────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'deadline_event' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_deadline_event_user_date ON deadline_event (user_id, event_date)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'deadline_event' AND column_name = 'reminder_sent'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_deadline_event_reminder_date ON deadline_event (reminder_sent, event_date) WHERE reminder_sent = FALSE';
    END IF;
END $$;

-- ── referral: per-referrer lookups ──────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'referral' AND column_name = 'referrer_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_referral_referrer_created ON referral (referrer_id, created_at DESC)';
    END IF;
END $$;

-- ── outreach_campaign: per-user lookups ─────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'outreach_campaign' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_outreach_campaign_user_created ON outreach_campaign (user_id, created_at DESC)';
    END IF;
END $$;

-- ── outreach_message: per-user/campaign lookups ─────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'outreach_message' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_outreach_message_user_created ON outreach_message (user_id, created_at DESC)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'outreach_message' AND column_name = 'campaign_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_outreach_message_campaign_created ON outreach_message (campaign_id, created_at DESC)';
    END IF;
END $$;

-- ── user_cv: per-user active lookups (supplement V50 partial index) ─────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'user_cv' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_user_cv_user_active_uploaded ON user_cv (user_id, is_active, uploaded_at DESC)';
    END IF;
END $$;

-- ── refresh_token: per-user lookups ─────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'refresh_token' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_refresh_token_user_lastused ON refresh_token (user_id, last_used_at DESC)';
    END IF;
END $$;

-- ── org_member: per-org/user lookups ────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'org_member' AND column_name = 'org_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_org_member_org_status ON org_member (org_id, status)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'org_member' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_org_member_user ON org_member (user_id)';
    END IF;
END $$;

-- ── org_team: per-org lookups ───────────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'org_team' AND column_name = 'org_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_org_team_org ON org_team (org_id)';
    END IF;
END $$;

-- ── user_consent: per-user lookups ──────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'user_consent' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_user_consent_user_accepted ON user_consent (user_id, accepted_at DESC)';
    END IF;
END $$;

-- ── experiment_assignment: per-user/experiment lookups ──────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'experiment_assignment' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_experiment_assignment_user ON experiment_assignment (user_id)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'experiment_assignment' AND column_name = 'experiment_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_experiment_assignment_exp ON experiment_assignment (experiment_id)';
    END IF;
END $$;

-- ── company_year_history: per-sector/year lookups ───────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'company_year_history' AND column_name = 'employer_name_normalised'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_company_year_history_employer_year ON company_year_history (employer_name_normalised, source_year)';
    END IF;
END $$;

-- ── permit tables: snapshot-based lookups ───────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'permit_snapshot' AND column_name = 'snapshot_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_permit_county_snapshot_issued ON permit_county (snapshot_id, issued_desc)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'permit_snapshot' AND column_name = 'snapshot_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_permit_sector_snapshot_total ON permit_sector (snapshot_id, grand_total_desc)';
    END IF;
END $$;

-- ── user_session: per-user lookups ──────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'user_session' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_user_session_user_revoked ON user_session (user_id, revoked)';
    END IF;
END $$;

-- ── user_two_factor: per-user lookups ───────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'user_two_factor' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_user_two_factor_user ON user_two_factor (user_id)';
    END IF;
END $$;

-- ── user_streak: per-user lookups ───────────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'user_streak' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_user_streak_user ON user_streak (user_id)';
    END IF;
END $$;

-- ── weekly_progress_snapshot: per-user lookups ──────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'weekly_progress_snapshot' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_weekly_progress_user_created ON weekly_progress_snapshot (user_id, created_at DESC)';
    END IF;
END $$;

-- ── shared_workspace: per-user lookups ──────────────────────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'shared_workspace' AND column_name = 'user_id'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_shared_workspace_user ON shared_workspace (user_id)';
    END IF;
END $$;

-- ── job_card_projection: covering index for list queries ────────────────────
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'jobs' AND column_name = 'deleted_at'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_jobs_deleted_posted ON jobs (deleted_at, posted_at DESC NULLS LAST)';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'jobs' AND column_name = 'salary_min'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_jobs_salary_min ON jobs (salary_min) WHERE salary_min IS NOT NULL';
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'jobs' AND column_name = 'salary_max'
    ) THEN
        EXECUTE 'CREATE INDEX IF NOT EXISTS idx_jobs_salary_max ON jobs (salary_max) WHERE salary_max IS NOT NULL';
    END IF;
END $$;
