import jwt from "jsonwebtoken";

const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET;
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET;

const ACCESS_TOKEN_EXPIRY = process.env.ACCESS_TOKEN_EXPIRY || "1d"; // short-lived
const REFRESH_TOKEN_EXPIRY = process.env.REFRESH_TOKEN_EXPIRY || "1d"; // 24h session per requirement

const unitToSeconds = { s: 1, m: 60, h: 3600, d: 86400 };

function ensureSecrets() {
  if (!ACCESS_TOKEN_SECRET || !REFRESH_TOKEN_SECRET) {
    throw new Error(
      "JWT secrets are missing. Define ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET in .env.local"
    );
  }
}

export function expiryToSeconds(value) {
  if (!value) return 0;
  if (typeof value === "number") return value;
  const match = /^([0-9]+)([smhd])$/.exec(value.trim());
  if (!match) return 0;
  const amount = Number(match[1]);
  const unit = match[2];
  return amount * (unitToSeconds[unit] || 0);
}

export function signAccessToken(payload) {
  ensureSecrets();
  return jwt.sign(payload, ACCESS_TOKEN_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });
}

export function signRefreshToken(payload) {
  ensureSecrets();
  return jwt.sign(payload, REFRESH_TOKEN_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });
}

export function verifyAccessToken(token) {
  ensureSecrets();
  return jwt.verify(token, ACCESS_TOKEN_SECRET);
}

export function verifyRefreshToken(token) {
  ensureSecrets();
  return jwt.verify(token, REFRESH_TOKEN_SECRET);
}

export const tokenConfig = {
  access: { expiry: ACCESS_TOKEN_EXPIRY },
  refresh: { expiry: REFRESH_TOKEN_EXPIRY },
};
