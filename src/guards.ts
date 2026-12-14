/**
 * Canonical runtime guard for this package. Untrusted JSON objects must be
 * narrowed through this helper instead of duplicated inline checks.
 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
