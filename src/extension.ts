import { fail } from "./errors.js";
import { isRecord } from "./guards.js";
import { byteLength, type Limits } from "./limits.js";

export const EXTENSION_ID = "token-page";
export const SUPPORTED_VERSIONS: readonly string[] = Object.freeze(["0.1.0"]);

const SEMVER =
  /^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

export interface TokenPageExtension {
  version: string;
  dataSource: string;
  dataTypes: string;
  markUp: string;
  /** Unknown properties are ignored and never interpreted (§7.3). */
  [key: string]: unknown;
}

export interface ExtensionContainer {
  extensions?: Record<string, unknown> | undefined;
}

export type ExtensionLevel = "nft" | "category" | "category-fallback";

export interface SelectedExtension {
  extension: TokenPageExtension;
  level: ExtensionLevel;
}

/**
 * Validates the `token-page` extension object (§7.3, §7.4) and enforces the
 * declared size limits before anything is parsed or fetched.
 */
export function parseExtension(
  input: unknown,
  limits: Limits,
  supportedVersions: readonly string[] = SUPPORTED_VERSIONS,
): TokenPageExtension {
  if (!isRecord(input)) fail("EXTENSION_INVALID", "extension must be an object");

  const version = input["version"];
  const dataSource = input["dataSource"];
  const dataTypes = input["dataTypes"];
  const markUp = input["markUp"];
  if (typeof version !== "string") fail("EXTENSION_INVALID", "version must be a string");
  if (typeof dataSource !== "string") fail("EXTENSION_INVALID", "dataSource must be a string");
  if (typeof dataTypes !== "string") fail("EXTENSION_INVALID", "dataTypes must be a string");
  if (typeof markUp !== "string") fail("EXTENSION_INVALID", "markUp must be a string");

  const extension: TokenPageExtension = { ...input, version, dataSource, dataTypes, markUp };

  if (!SEMVER.test(extension.version)) {
    fail("EXTENSION_INVALID", `version ${JSON.stringify(extension.version)} is not semantic`);
  }
  if (!supportedVersions.includes(extension.version)) {
    fail(
      "VERSION_UNSUPPORTED",
      `version ${extension.version} is not supported (supported: ${supportedVersions.join(", ")})`,
    );
  }
  if (byteLength(extension.dataSource) > limits.dataSourceUri) {
    fail("LIMIT_EXCEEDED", `dataSource exceeds ${limits.dataSourceUri} bytes`);
  }
  if (byteLength(extension.dataTypes) > limits.jsonSchema) {
    fail("LIMIT_EXCEEDED", `dataTypes exceeds ${limits.jsonSchema} bytes`);
  }
  if (byteLength(extension.markUp) > limits.markUp) {
    fail("LIMIT_EXCEEDED", `markUp exceeds ${limits.markUp} bytes`);
  }
  return extension;
}

export function isSupportedVersion(
  version: unknown,
  supportedVersions: readonly string[] = SUPPORTED_VERSIONS,
): boolean {
  return typeof version === "string" && supportedVersions.includes(version);
}

/**
 * Resolves the effective extension for an NFT (§7.2).
 *
 * An NFT-level page is preferred. Extensions are never merged. If the NFT-level
 * extension is present but unusable, the category page is offered only as an
 * explicitly identified fallback.
 */
export function selectTokenPageExtension(
  category: ExtensionContainer | undefined,
  nft: ExtensionContainer | undefined,
  supportedVersions: readonly string[] = SUPPORTED_VERSIONS,
): SelectedExtension | null {
  const nftRaw = nft?.extensions?.[EXTENSION_ID];
  const categoryRaw = category?.extensions?.[EXTENSION_ID];

  if (nftRaw !== undefined) {
    const parsed = tryParse(nftRaw, supportedVersions);
    if (parsed) return { extension: parsed, level: "nft" };
    const fallback = categoryRaw === undefined ? undefined : tryParse(categoryRaw, supportedVersions);
    return fallback ? { extension: fallback, level: "category-fallback" } : null;
  }

  if (categoryRaw === undefined) return null;
  const parsed = tryParse(categoryRaw, supportedVersions);
  return parsed ? { extension: parsed, level: "category" } : null;
}

function tryParse(
  raw: unknown,
  supportedVersions: readonly string[],
): TokenPageExtension | null {
  // Shape-only validation; size limits are applied when the page is rendered.
  if (!isRecord(raw)) return null;
  const { version, dataSource, dataTypes, markUp } = raw;
  if (
    typeof version !== "string" ||
    typeof dataSource !== "string" ||
    typeof dataTypes !== "string" ||
    typeof markUp !== "string"
  ) {
    return null;
  }
  return isSupportedVersion(version, supportedVersions)
    ? { ...raw, version, dataSource, dataTypes, markUp }
    : null;
}
