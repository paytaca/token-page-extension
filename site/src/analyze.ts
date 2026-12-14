import {
  DEFAULT_LIMITS,
  SUPPORTED_VERSIONS,
  TpeError,
  assertPublicHttpsUrl,
  compileDataSchema,
  byteLength,
  parseExtension,
  parseJsonStrict,
  parseMarkup,
  renderMarkup,
  renderTokenPage,
  resolveDataSource,
  type JsonValue,
  type Transport,
  type TransportRequest,
  type TransportResponse,
} from "chip-2026-12-tpe";

const supportedVersion = SUPPORTED_VERSIONS[0];
if (!supportedVersion) throw new Error("The reference implementation declares no supported version");

/** The composer targets exactly one extension version; it is not user-editable. */
export const EXTENSION_VERSION = supportedVersion;

export interface CompositionInput {
  dataSource: string;
  dataTypes: string;
  markUp: string;
  category: string;
  commitment: string;
  sampleData: string;
}

export type CheckStatus = "pass" | "fail" | "skip";

export interface Check {
  key: string;
  label: string;
  status: CheckStatus;
  detail?: string;
}

export interface Analysis {
  checks: readonly Check[];
  /** HTML produced by the reference renderer, or `null` when rendering failed. */
  html: string | null;
  /** Fully resolved URI, when context resolution succeeded. */
  resolvedDataSource: string | null;
  destinationAllowed: boolean;
  /** True when every pre-retrieval stage passed, so a live GET may be attempted. */
  canFetchLive: boolean;
  /** Draft BCMR embedding, shown even while checks fail. */
  extensionSnippet: string;
  failing: number;
}

const PRE_RETRIEVAL_CHECKS = new Set(["extension", "schema", "template", "dataSource", "destination"]);

type Attempt<T> = { ok: true; value: T } | { ok: false; detail: string };

function attempt<T>(run: () => T): Attempt<T> {
  try {
    return { ok: true, value: run() };
  } catch (error) {
    return {
      ok: false,
      detail: error instanceof TpeError || error instanceof Error ? error.message : String(error),
    };
  }
}

function pass(key: string, label: string, detail?: string): Check {
  return detail === undefined
    ? { key, label, status: "pass" }
    : { key, label, status: "pass", detail };
}

function fail(key: string, label: string, detail: string): Check {
  return { key, label, status: "fail", detail };
}

function skip(key: string, label: string, detail: string): Check {
  return { key, label, status: "skip", detail };
}

function checkOf(key: string, label: string, result: Attempt<unknown>, successDetail?: string): Check {
  return result.ok ? pass(key, label, successDetail) : fail(key, label, result.detail);
}

/**
 * Runs the same pre-retrieval pipeline as `renderTokenPage`, stopping short of
 * the network. The sample response takes the place of the fetched body.
 */
export function analyze(input: CompositionInput): Analysis {
  const checks: Check[] = [];

  const extensionResult = attempt(() =>
    parseExtension(
      {
        version: EXTENSION_VERSION,
        dataSource: input.dataSource,
        dataTypes: input.dataTypes,
        markUp: input.markUp,
      },
      DEFAULT_LIMITS,
    ),
  );
  checks.push(
    checkOf("extension", "Extension definition", extensionResult, "Shape, version, and size limits accepted"),
  );
  const extension = extensionResult.ok ? extensionResult.value : null;

  const schema = extension ? attempt(() => compileDataSchema(extension.dataTypes, DEFAULT_LIMITS)) : null;
  checks.push(
    schema === null
      ? skip("schema", "JSON Schema", "A valid extension definition is required")
      : checkOf("schema", "JSON Schema", schema, "Compiled against Draft 2020-12"),
  );

  const template = extension ? attempt(() => parseMarkup(extension.markUp, DEFAULT_LIMITS)) : null;
  checks.push(
    template === null
      ? skip("template", "Markup template", "A valid extension definition is required")
      : checkOf(
          "template",
          "Markup template",
          template,
          `${template.ok ? template.value.references.length : 0} variable reference(s)`,
        ),
  );

  let resolvedDataSource: string | null = null;
  let destinationAllowed = false;

  if (extension) {
    const resolved = attempt(() =>
      resolveDataSource(
        extension.dataSource,
        {
          category: input.category,
          ...(input.commitment === "" ? {} : { commitment: input.commitment }),
        },
        DEFAULT_LIMITS,
      ),
    );
    checks.push(
      resolved.ok
        ? pass("dataSource", "Data source URI", resolved.value)
        : fail("dataSource", "Data source URI", resolved.detail),
    );

    if (resolved.ok) {
      resolvedDataSource = resolved.value;
      const destination = attempt(() => assertPublicHttpsUrl(new URL(resolved.value)));
      checks.push(
        destination.ok
          ? pass("destination", "Destination policy", "HTTPS, no credentials, public host")
          : fail("destination", "Destination policy", destination.detail),
      );
      destinationAllowed = destination.ok;
    } else {
      checks.push(skip("destination", "Destination policy", "Resolved URI required"));
    }
  } else {
    checks.push(skip("dataSource", "Data source URI", "A valid extension definition is required"));
    checks.push(skip("destination", "Destination policy", "A valid extension definition is required"));
  }

  let data: JsonValue | null = null;
  if (schema?.ok) {
    const response = attempt(() => {
      const parsed = parseJsonStrict(input.sampleData, { maxDepth: DEFAULT_LIMITS.jsonDepth });
      if (!schema.value.validate(parsed)) {
        throw new Error(schema.value.error() ?? "Sample response does not match the schema");
      }
      return parsed;
    });
    checks.push(
      response.ok
        ? pass("response", "Sample response", "Valid against the schema")
        : fail("response", "Sample response", response.detail),
    );
    if (response.ok) data = response.value;
  } else {
    checks.push(
      skip(
        "response",
        "Sample response",
        schema === null ? "A valid extension definition is required" : "Schema must compile first",
      ),
    );
  }

  let html: string | null = null;
  if (template?.ok && data !== null) {
    const rendered = attempt(() => renderMarkup(template.value, data, DEFAULT_LIMITS));
    checks.push(
      rendered.ok
        ? pass("render", "Rendered page", `${rendered.value.length.toLocaleString()} characters`)
        : fail("render", "Rendered page", rendered.detail),
    );
    if (rendered.ok) html = rendered.value;
  } else {
    checks.push(
      skip(
        "render",
        "Rendered page",
        template === null || !template.ok ? "Template must parse first" : "Validated sample data required",
      ),
    );
  }

  return {
    checks,
    html,
    resolvedDataSource,
    destinationAllowed,
    canFetchLive:
      PRE_RETRIEVAL_CHECKS.size ===
      checks.filter((check) => PRE_RETRIEVAL_CHECKS.has(check.key) && check.status === "pass").length,
    extensionSnippet: JSON.stringify(
      {
        extensions: {
          "token-page": {
            version: EXTENSION_VERSION,
            dataSource: input.dataSource,
            dataTypes: input.dataTypes,
            markUp: input.markUp,
          },
        },
      },
      null,
      2,
    ),
    failing: checks.filter((entry) => entry.status === "fail").length,
  };
}

interface LiveResponseMeta {
  status: number;
  contentType: string | null;
  bytes: number;
}

export interface LivePageResult {
  ok: boolean;
  checks: Check[];
  html: string | null;
  data: JsonValue | null;
  dataSource: string | null;
  fetchedAt: string | null;
}

function liveResponseDetail(meta: LiveResponseMeta): string {
  return `HTTP ${meta.status} · ${meta.contentType ?? "no content type"} · ${meta.bytes.toLocaleString()} bytes`;
}

function errorDetail(error: unknown): string {
  if (error instanceof TpeError) {
    const prefix = `${error.code}: `;
    return error.message.startsWith(prefix) ? error.message.slice(prefix.length) : error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * Retrieves the resolved data source from the browser, validates the response,
 * and renders the page. The click that calls this function is the explicit
 * authorization required by §7.5.5; no request happens on load or on edit.
 */
export async function fetchLivePage(input: CompositionInput): Promise<LivePageResult> {
  const checks: Check[] = [];
  let responseMeta: LiveResponseMeta | null = null;

  const transport: Transport = async (request) => {
    const response = await browserTransport(request, (meta) => {
      responseMeta = meta;
    });
    responseMeta = {
      status: response.status,
      contentType: response.contentType,
      bytes: byteLength(response.body),
    };
    return response;
  };

  try {
    const page = await renderTokenPage(
      {
        version: EXTENSION_VERSION,
        dataSource: input.dataSource,
        dataTypes: input.dataTypes,
        markUp: input.markUp,
      },
      {
        category: input.category,
        ...(input.commitment === "" ? {} : { commitment: input.commitment }),
      },
      { authorized: true, transport, limits: DEFAULT_LIMITS },
    );
    const meta = responseMeta;
    checks.push(pass("liveRequest", "Live request", "Explicit consent · HTTPS GET · no credentials"));
    checks.push(
      pass(
        "liveResponse",
        "Live response",
        meta === null ? "HTTP 200 · JSON" : liveResponseDetail(meta),
      ),
    );
    checks.push(pass("liveParse", "Response parsing", "RFC 8259 JSON · no duplicate members"));
    checks.push(pass("liveSchema", "Schema validation", "Response matches the supplied schema"));
    checks.push(pass("liveRender", "Live rendering", `${page.html.length.toLocaleString()} characters`));
    return {
      ok: true,
      checks,
      html: page.html,
      data: page.data,
      dataSource: page.dataSource,
      fetchedAt: page.fetchedAt,
    };
  } catch (error) {
    const code = error instanceof TpeError ? error.code : null;
    const detail = errorDetail(error);
    const meta = responseMeta;
    const requestPass = pass("liveRequest", "Live request", "Explicit consent · HTTPS GET · no credentials");
    const responsePass =
      meta === null
        ? pass("liveResponse", "Live response", "Response received")
        : pass("liveResponse", "Live response", liveResponseDetail(meta));

    if (code === "TRANSPORT_ERROR" || code === "RESPONSE_TOO_LARGE") {
      checks.push(meta === null ? fail("liveRequest", "Live request", detail) : requestPass);
      checks.push(fail("liveResponse", "Live response", detail));
      checks.push(skip("liveParse", "Response parsing", "A complete response is required"));
      checks.push(skip("liveSchema", "Schema validation", "A complete response is required"));
      checks.push(skip("liveRender", "Live rendering", "A validated response is required"));
    } else if (code === "JSON_INVALID" || code === "JSON_DUPLICATE_KEY") {
      checks.push(requestPass, responsePass);
      checks.push(fail("liveParse", "Response parsing", detail));
      checks.push(skip("liveSchema", "Schema validation", "Valid JSON is required"));
      checks.push(skip("liveRender", "Live rendering", "A validated response is required"));
    } else if (code === "SCHEMA_VALIDATION") {
      checks.push(requestPass, responsePass);
      checks.push(pass("liveParse", "Response parsing", "RFC 8259 JSON · no duplicate members"));
      checks.push(fail("liveSchema", "Schema validation", detail));
      checks.push(skip("liveRender", "Live rendering", "A validated response is required"));
    } else if (meta !== null) {
      checks.push(requestPass, responsePass);
      checks.push(pass("liveParse", "Response parsing", "RFC 8259 JSON · no duplicate members"));
      checks.push(pass("liveSchema", "Schema validation", "Response matches the supplied schema"));
      checks.push(fail("liveRender", "Live rendering", detail));
    } else {
      checks.push(fail("liveRequest", "Live request", detail));
      checks.push(skip("liveResponse", "Live response", "Request did not complete"));
      checks.push(skip("liveParse", "Response parsing", "Request did not complete"));
      checks.push(skip("liveSchema", "Schema validation", "Request did not complete"));
      checks.push(skip("liveRender", "Live rendering", "Request did not complete"));
    }

    return {
      ok: false,
      checks,
      html: null,
      data: null,
      dataSource: null,
      fetchedAt: null,
    };
  }
}

/**
 * Browser transport: CORS GET without credentials, redirects rejected by the
 * browser, a bounded body stream, and the caller's abort signal.
 */
async function browserTransport(
  request: TransportRequest,
  onResponse?: (meta: LiveResponseMeta) => void,
): Promise<TransportResponse> {
  let response: Response;
  try {
    response = await fetch(request.url, {
      method: "GET",
      headers: request.headers,
      mode: "cors",
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: request.signal,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";
    throw new TpeError(
      "TRANSPORT_ERROR",
      `request failed (CORS, redirect, network, or timeout): ${reason}`,
    );
  }

  onResponse?.({
    status: response.status,
    contentType: response.headers.get("content-type"),
    bytes: 0,
  });
  const body = await readBoundedBody(response, request.maxBytes);
  return {
    status: response.status,
    contentType: response.headers.get("content-type"),
    body,
  };
}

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
        throw new TpeError("RESPONSE_TOO_LARGE", `response exceeds ${maxBytes} bytes`);
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return chunks.join("");
  } catch (error) {
    if (error instanceof TpeError) throw error;
    throw new TpeError(
      "TRANSPORT_ERROR",
      `response read failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
  }
}
