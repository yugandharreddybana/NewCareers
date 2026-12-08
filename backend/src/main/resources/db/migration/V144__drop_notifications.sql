-- Drop in-app notifications feature and watchlist in-app alert channel.

SET search_path TO careerops;

DROP TABLE IF EXISTS notifications CASCADE;

ALTER TABLE job_watchlists
    DROP COLUMN IF EXISTS alert_in_app;
