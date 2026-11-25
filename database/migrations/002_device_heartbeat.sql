-- ============================================================
--  Migration 002 — Device heartbeat / last-seen tracking
--  Run once against the gym_app database after 001_biometric_access.sql.
-- ============================================================

ALTER TABLE registered_devices
  ADD COLUMN last_seen_at DATETIME NULL
  COMMENT 'Timestamp of the most recent ADMS call from this device (any endpoint)';
