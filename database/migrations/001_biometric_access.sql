-- ============================================================
--  Migration 001 — Biometric device attendance + access control
--  Run once against the gym_app database.
--  Safe to inspect and verify before executing.
-- ============================================================

-- 1. Add device fingerprint ID to member table
ALTER TABLE add_members
  ADD COLUMN device_user_id VARCHAR(64) NULL UNIQUE
  COMMENT 'Fingerprint device user ID (e.g. ZKTeco internal user number)';

-- 2. Device allowlist — only registered serial numbers are processed
CREATE TABLE IF NOT EXISTS registered_devices (
  obj_id        VARCHAR(8)   NOT NULL,
  device_sn     VARCHAR(64)  NOT NULL UNIQUE  COMMENT 'Device serial number from ZKTeco/eSSL hardware',
  device_label  VARCHAR(128) NULL             COMMENT 'Human label, e.g. "Front Door K30 Pro"',
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (obj_id),
  INDEX idx_registered_devices_sn (device_sn)
);

-- 3. Access event log — one row per fingerprint scan
CREATE TABLE IF NOT EXISTS access_log (
  obj_id             VARCHAR(8)   NOT NULL,
  logged_at          DATETIME     NOT NULL         COMMENT 'Timestamp from the device record',
  membership_id      VARCHAR(64)  NULL             COMMENT 'NULL when device_user_id has no linked member',
  device_user_id     VARCHAR(64)  NOT NULL         COMMENT 'Raw user ID from the device',
  device_sn          VARCHAR(64)  NULL             COMMENT 'Serial number of the device that sent the push',
  access_granted     TINYINT(1)   NOT NULL,
  denial_reason      VARCHAR(128) NULL             COMMENT 'NOT_FOUND | BLACKLISTED | EXPIRED',
  membership_plan_id VARCHAR(8)   NULL             COMMENT 'Active plan at time of access (when granted)',
  PRIMARY KEY (obj_id),
  INDEX idx_access_log_membership_id (membership_id),
  INDEX idx_access_log_logged_at (logged_at),
  INDEX idx_access_log_device_user_id (device_user_id)
);
