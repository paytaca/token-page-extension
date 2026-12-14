import {
  DEFAULT_LIMITS,
  SUPPORTED_VERSIONS,
  TpeError,
  assertPublicHttpsUrl,
  compileDataSchema,
  parseExtension,
  parseJsonStrict,
  parseMarkup,
  renderMarkup,
  resolveDataSource,
  type JsonValue,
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
  /** Draft BCMR embedding, shown even while checks fail. */
  extensionSnippet: string;
  failing: number;
}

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
