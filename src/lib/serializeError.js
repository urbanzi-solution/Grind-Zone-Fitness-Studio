/**
 * Serializes an error (including MySQL/SQL errors) into a plain object
 * safe to include in a Next.js API JSON response.
 */
export function serializeError(error) {
  if (!error) return null;
  const detail = {};
  if (error.message    !== undefined) detail.message    = error.message;
  if (error.stack      !== undefined) detail.stack      = error.stack;
  if (error.code       !== undefined) detail.code       = error.code;
  if (error.errno      !== undefined) detail.errno      = error.errno;
  if (error.sql        !== undefined) detail.sql        = error.sql;
  if (error.sqlState   !== undefined) detail.sqlState   = error.sqlState;
  if (error.sqlMessage !== undefined) detail.sqlMessage = error.sqlMessage;
  return detail;
}
