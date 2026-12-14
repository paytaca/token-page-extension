import { fail } from "./errors.js";
import { byteLength, type Limits } from "./limits.js";

export interface TokenPageContext {
  /** CashTokens category id: 64 lowercase hex characters. */
  category: string;
  /** NFT commitment: lowercase hex, possibly empty. Absent for fungible tokens. */
  commitment?: string | null;
}

const CATEGORY = /^[0-9a-f]{64}$/;
const COMMITMENT = /^(?:[0-9a-f]{2}){0,40}$/;
const PLACEHOLDER = /\{([^{}]*)\}/g;

/**
 * Resolves `{category}` / `{commitment}` in the data source URI (§7.5.4).
 *
 * Values are percent-encoded. Unknown or unavailable variables fail the
 * resolution; variables in the scheme, authority, port, or userinfo are
 * rejected.
 */
export function resolveDataSource(
  template: string,
  context: TokenPageContext,
  limits: Limits,
): string {
  if (byteLength(template) > limits.dataSourceUri) {
    fail("LIMIT_EXCEEDED", `dataSource exceeds ${limits.dataSourceUri} bytes`);
  }
  if (!CATEGORY.test(context.category)) {
    fail("DATA_SOURCE_INVALID", "context category must be 64 lowercase hex characters");
  }
  if (context.commitment !== undefined && context.commitment !== null) {
    if (!COMMITMENT.test(context.commitment)) {
      fail("DATA_SOURCE_INVALID", "context commitment must be lowercase hex, at most 40 bytes");
    }
  }

  const schemeEnd = template.indexOf("://");
  if (schemeEnd < 0) fail("DATA_SOURCE_INVALID", "dataSource must be an absolute URI");
  const authorityStart = schemeEnd + 3;
  let authorityEnd = template.length;
  for (const delimiter of ["/", "?", "#"]) {
    const position = template.indexOf(delimiter, authorityStart);
    if (position >= 0 && position < authorityEnd) authorityEnd = position;
  }

  let resolved = "";
  let cursor = 0;
  PLACEHOLDER.lastIndex = 0;
  for (let match = PLACEHOLDER.exec(template); match; match = PLACEHOLDER.exec(template)) {
    const [token, name] = match;
    const position = match.index;
    if (position < authorityEnd) {
      fail("DATA_SOURCE_INVALID", `context variable ${token} may not appear in the URI authority`);
    }
    const value = resolveVariable(name ?? "", context);
    resolved += template.slice(cursor, position) + encodeURIComponent(value);
    cursor = position + token.length;
  }
  resolved += template.slice(cursor);

  if (resolved.includes("{") || resolved.includes("}")) {
    fail("DATA_SOURCE_UNRESOLVED", "dataSource contains an unresolved or malformed variable");
  }
  return resolved;
}

function resolveVariable(name: string, context: TokenPageContext): string {
  switch (name) {
    case "category":
      return context.category;
    case "commitment":
      if (context.commitment === undefined || context.commitment === null) {
        fail("DATA_SOURCE_UNRESOLVED", "commitment is unavailable for this token");
      }
      return context.commitment;
    default:
      fail("DATA_SOURCE_UNRESOLVED", `unknown context variable ${JSON.stringify(name)}`);
  }
}

/**
 * Enforces the destination policy (§10.7): HTTPS only, no credentials, and no
 * literal local, private, link-local, or otherwise non-public address.
 *
 * DNS names are checked textually here; §10.7 requires enforcement at the
 * connection level as well, because a public name can resolve to a private
 * address or be rebound after resolution.
 */
export function assertPublicHttpsUrl(url: URL): void {
  if (url.protocol !== "https:") {
    fail("DESTINATION_BLOCKED", `scheme ${url.protocol} is not permitted`);
  }
  if (url.username !== "" || url.password !== "") {
    fail("DESTINATION_BLOCKED", "credentials in the data source URI are not permitted");
  }
  const host = url.hostname.toLowerCase();
  if (host === "") fail("DESTINATION_BLOCKED", "data source has no host");

  if (host.startsWith("[")) {
    const address = host.slice(1, -1);
    if (isBlockedIpv6(address)) fail("DESTINATION_BLOCKED", `address ${address} is not public`);
    return;
  }
  if (isIpv4(host)) {
    if (isBlockedIpv4(host)) fail("DESTINATION_BLOCKED", `address ${host} is not public`);
    return;
  }
  if (isBlockedHostname(host)) fail("DESTINATION_BLOCKED", `host ${host} is not public`);
}

function isBlockedHostname(host: string): boolean {
  if (!host.includes(".")) return true;
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".home.arpa") ||
    host === "metadata.google.internal"
  );
}

function isIpv4(host: string): boolean {
  return /^[0-9]{1,3}(?:\.[0-9]{1,3}){3}$/.test(host);
}

function isBlockedIpv4(host: string): boolean {
  const octets = host.split(".").map(Number);
  const [a = 0, b = 0] = octets;
  if (octets.some((octet) => octet > 255)) return true;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && octets[2] === 0) ||
    (a === 192 && b === 0 && octets[2] === 2) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && octets[2] === 100) ||
    (a === 203 && b === 0 && octets[2] === 113) ||
    a >= 224
  );
}

function isBlockedIpv6(address: string): boolean {
  const value = address.toLowerCase();
  if (value === "::" || value === "::1") return true;
  if (/^f[cd][0-9a-f]{2}:/.test(value)) return true;
  if (/^fe[89ab][0-9a-f]:/.test(value)) return true;
  if (/^ff[0-9a-f]{2}:/.test(value)) return true;
  if (/^2001:db8:/.test(value)) return true;
  if (value.startsWith("::ffff:")) return isBlockedMappedIpv4(value.slice(7));
  return false;
}

function isBlockedMappedIpv4(remainder: string): boolean {
  if (remainder.includes(".")) return isBlockedIpv4(remainder);
  const hextets = remainder.split(":");
  if (hextets.length !== 2) return true;
  const high = Number.parseInt(hextets[0] ?? "", 16);
  const low = Number.parseInt(hextets[1] ?? "", 16);
  if (!Number.isFinite(high) || !Number.isFinite(low)) return true;
  const address = [high >> 8, high & 0xff, low >> 8, low & 0xff].join(".");
  return isBlockedIpv4(address);
}
