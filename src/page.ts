import { assertPublicHttpsUrl, resolveDataSource, type TokenPageContext } from "./data-source.js";
import { TpeError, fail } from "./errors.js";
import { parseExtension, SUPPORTED_VERSIONS, type TokenPageExtension } from "./extension.js";
import { parseJsonStrict, type JsonValue } from "./json.js";
import { byteLength, resolveLimits, type Limits } from "./limits.js";
import { parseMarkup, renderMarkup } from "./markup.js";
import { compileDataSchema } from "./schema.js";

export interface TransportRequest {
  url: string;
  headers: Readonly<Record<string, string>>;
  signal: AbortSignal;
  /** Hard cap on response body bytes. */
  maxBytes: number;
}

export interface TransportResponse {
  status: number;
  contentType: string | null;
  body: string;
}

export type Transport = (request: TransportRequest) => Promise<TransportResponse>;

export interface RenderTokenPageOptions {
  /** Retrieval is only attempted after explicit user authorization (§7.5.5). */
  authorized?: boolean;
  transport?: Transport;
  limits?: Partial<Limits>;
  supportedVersions?: readonly string[];
  now?: () => Date;
}

export interface RenderedTokenPage {
  /** Consumer-controlled HTML rendering of the validated page. */
  html: string;
  /** Fully resolved data source URI. */
  dataSource: string;
  data: JsonValue;
  fetchedAt: string;
}

/**
 * Runs the §7.8 rendering pipeline for one token page.
 *
 * Every step is ordered so that no network request occurs until the extension,
 * schema, template, destination, and user authorization are all acceptable.
 */
export async function renderTokenPage(
  extensionInput: unknown,
  context: TokenPageContext,
  options: RenderTokenPageOptions = {},
): Promise<RenderedTokenPage> {
  const limits = resolveLimits(options.limits);
  const supportedVersions = options.supportedVersions ?? SUPPORTED_VERSIONS;
  const extension: TokenPageExtension = parseExtension(extensionInput, limits, supportedVersions);

  const schema = compileDataSchema(extension.dataTypes, limits);
  const template = parseMarkup(extension.markUp, limits);

  const dataSource = resolveDataSource(extension.dataSource, context, limits);
  let url: URL;
  try {
    url = new URL(dataSource);
  } catch {
    fail("DATA_SOURCE_INVALID", `dataSource ${JSON.stringify(dataSource)} is not a valid URI`);
  }
  assertPublicHttpsUrl(url);

  if (options.authorized !== true) {
    fail("CONSENT_REQUIRED", "token page retrieval requires explicit user authorization");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), limits.timeoutMs);
  let response: TransportResponse;
  try {
    response = await (options.transport ?? fetchTransport)({
      url: dataSource,
      headers: { Accept: "application/json" },
      signal: controller.signal,
      maxBytes: limits.response,
    });
  } finally {
    clearTimeout(timer);
  }

  if (response.status !== 200) {
    fail("TRANSPORT_ERROR", `data source returned HTTP ${response.status}`);
  }
  if (!isJsonMediaType(response.contentType)) {
    fail("TRANSPORT_ERROR", `data source returned content type ${response.contentType ?? "none"}`);
  }
  if (byteLength(response.body) > limits.response) {
    fail("RESPONSE_TOO_LARGE", `response exceeds ${limits.response} bytes`);
  }

  const data = parseJsonStrict(response.body, { maxDepth: limits.jsonDepth });
  if (!schema.validate(data)) {
    fail("SCHEMA_VALIDATION", schema.error() ?? "response does not match the schema");
  }

  const html = renderMarkup(template, data, limits);
  const now = options.now?.() ?? new Date();

  return { html, dataSource, data, fetchedAt: now.toISOString() };
}

function isJsonMediaType(contentType: string | null): boolean {
  if (!contentType) return false;
  const mediaType = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  return mediaType === "application/json" || mediaType.endsWith("+json");
}

/**
 * Default transport: GET over HTTPS, no redirects, no credentials, bounded
 * body, and cancellable through the supplied signal.
 */
export const fetchTransport: Transport = async (request) => {
  let response: Response;
  try {
    response = await fetch(request.url, {
      method: "GET",
      headers: request.headers,
      redirect: "manual",
      signal: request.signal,
    });
  } catch (error) {
    fail("TRANSPORT_ERROR", `request failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }

  const body = await readBoundedBody(response, request.maxBytes);
  return {
    status: response.status,
    contentType: response.headers.get("content-type"),
    body,
  };
};

async function readBoundedBody(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const chunks: string[] = [];
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel();
        fail("RESPONSE_TOO_LARGE", `response exceeds ${maxBytes} bytes`);
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return chunks.join("");
  } catch (error) {
    if (error instanceof TpeError) throw error;
    fail("TRANSPORT_ERROR", `response read failed: ${error instanceof Error ? error.message : "unknown error"}`);
  }
}
