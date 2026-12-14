/**
 * Resource limits recommended by CHIP-2026-12-TPE §7.9.
 * Consumers MAY enforce stricter limits; every limit here is a hard bound.
 */
export interface Limits {
  /** Bytes in the `dataSource` URI template. */
  dataSourceUri: number;
  /** Bytes in the decoded JSON Schema (`dataTypes`). */
  jsonSchema: number;
  /** Bytes in the `markUp` template. */
  markUp: number;
  /** Bytes in the decompressed JSON response body. */
  response: number;
  /** HTTP request timeout in milliseconds. */
  timeoutMs: number;
  /** Maximum JSON nesting depth for schema and response documents. */
  jsonDepth: number;
  /** Variable references per template. */
  variableReferences: number;
  /** Bytes of textual content produced by rendering. */
  renderedText: number;
}

export const DEFAULT_LIMITS: Readonly<Limits> = Object.freeze({
  dataSourceUri: 4 * 1024,
  jsonSchema: 64 * 1024,
  markUp: 64 * 1024,
  response: 256 * 1024,
  timeoutMs: 10_000,
  jsonDepth: 32,
  variableReferences: 512,
  renderedText: 512 * 1024,
});

const LIMIT_KEYS = [
  "dataSourceUri",
  "jsonSchema",
  "markUp",
  "response",
  "timeoutMs",
  "jsonDepth",
  "variableReferences",
  "renderedText",
] as const satisfies readonly (keyof Limits)[];

/** Applies consumer overrides, rejecting unknown or nonsensical bounds. */
export function resolveLimits(overrides: Partial<Limits> = {}): Limits {
  const limits: Limits = { ...DEFAULT_LIMITS };
  for (const key of LIMIT_KEYS) {
    const value = overrides[key];
    if (value === undefined) continue;
    if (!Number.isFinite(value) || value <= 0) {
      throw new TypeError(`limit  must be a positive finite number`);
    }
    limits[key] = value;
  }
  return limits;
}

const encoder = new TextEncoder();

/** UTF-8 byte length, the unit used by the specification's limits. */
export function byteLength(text: string): number {
  return encoder.encode(text).byteLength;
}
