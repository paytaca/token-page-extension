/** Machine-readable failure classes produced by this implementation. */
export type TpeErrorCode =
  | "EXTENSION_INVALID"
  | "VERSION_UNSUPPORTED"
  | "DATA_SOURCE_INVALID"
  | "DATA_SOURCE_UNRESOLVED"
  | "DESTINATION_BLOCKED"
  | "CONSENT_REQUIRED"
  | "TRANSPORT_ERROR"
  | "RESPONSE_TOO_LARGE"
  | "JSON_INVALID"
  | "JSON_DUPLICATE_KEY"
  | "SCHEMA_INVALID"
  | "SCHEMA_REMOTE_REF"
  | "SCHEMA_VALIDATION"
  | "TEMPLATE_INVALID"
  | "TEMPLATE_RAW_HTML"
  | "INTERPOLATION_INVALID"
  | "LIMIT_EXCEEDED";

export class TpeError extends Error {
  readonly code: TpeErrorCode;

  constructor(code: TpeErrorCode, message: string) {
    super(`${code}: ${message}`);
    this.name = "TpeError";
    this.code = code;
  }
}

export function fail(code: TpeErrorCode, message: string): never {
  throw new TpeError(code, message);
}
