/**
 * Formats a JSON error response body from a Next.js API route into a
 * human-readable string for the Response popup's backendError field.
 *
 * Handles both:
 *   - Legacy format: { error: "..." }
 *   - New format:    { error: "...", errorDetail: { message, stack, code, ... } }
 */
export function formatRouteError(body) {
  if (!body) return null;
  if (!body.errorDetail) return body.error || null;
  const d = body.errorDetail;
  const parts = [];
  if (d.message) parts.push(d.message);
  if (d.stack)   parts.push(d.stack);
  const sqlKeys = ['code', 'errno', 'sqlMessage', 'sql', 'sqlState'].filter(k => d[k] !== undefined);
  if (sqlKeys.length) {
    const sqlObj = {};
    for (const k of sqlKeys) sqlObj[k] = d[k];
    parts.push(JSON.stringify(sqlObj, null, 2));
  }
  return parts.join('\n') || body.error || null;
}
