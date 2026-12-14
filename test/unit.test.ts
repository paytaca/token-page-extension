import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_LIMITS,
  TpeError,
  assertPublicHttpsUrl,
  compileDataSchema,
  parseExtension,
  parseJsonStrict,
  fetchTransport,
  parseMarkup,
  renderMarkup,
  renderTokenPage,
  resolveDataSource,
  resolvePath,
  selectTokenPageExtension,
  type JsonObject,
  type Limits,
} from "../src/index.js";

const limits: Limits = { ...DEFAULT_LIMITS };
const category = "a".repeat(64);

function expectCode(code: string, run: () => unknown): void {
  assert.throws(run, (error: unknown) => error instanceof TpeError && error.code === code);
}

test("strict JSON parser rejects duplicate members at any depth", () => {
  expectCode("JSON_DUPLICATE_KEY", () => parseJsonStrict('{"a":1,"a":2}', { maxDepth: limits.jsonDepth }));
  expectCode("JSON_DUPLICATE_KEY", () =>
    parseJsonStrict('{"a":{"b":1,"b":2}}', { maxDepth: limits.jsonDepth }),
  );
});

test("strict JSON parser rejects malformed input", () => {
  for (const body of ['{"a":01}', '{"a":"\\x"}', '{"a":1,}', "{} {}", '{"a":"\u0001"}', ""]) {
    expectCode("JSON_INVALID", () => parseJsonStrict(body, { maxDepth: limits.jsonDepth }));
  }
});

test("strict JSON parser bounds nesting depth", () => {
  const deep = "[".repeat(33) + "]".repeat(33);
  expectCode("LIMIT_EXCEEDED", () => parseJsonStrict(deep, { maxDepth: limits.jsonDepth }));
  assert.doesNotThrow(() =>
    parseJsonStrict("[".repeat(32) + "]".repeat(32), { maxDepth: limits.jsonDepth }),
  );
});

test("__proto__ remains an ordinary own property", () => {
  const value = parseJsonStrict('{"__proto__":{"polluted":true}}', { maxDepth: limits.jsonDepth });
  assert.equal(Object.getPrototypeOf(value), null);
  assert.equal(({} as Record<string, unknown>)["polluted"], undefined);
  const proto = resolvePath(value, "__proto__") as Record<string, unknown>;
  assert.equal(proto["polluted"], true);
});

test("resolvePath ignores inherited properties", () => {
  const data: JsonObject = Object.create({ secret: "inherited" });
  data["own"] = "value";
  assert.equal(resolvePath(data, "own"), "value");
  assert.equal(resolvePath(data, "secret"), undefined);
});

test("data source resolution substitutes and encodes context", () => {
  assert.equal(
    resolveDataSource("https://api.example.com/nft/{category}/{commitment}", {
      category,
      commitment: "010203",
    }, limits),
    `https://api.example.com/nft/${category}/010203`,
  );
  assert.equal(
    resolveDataSource("https://api.example.com/token/{category}?c={commitment}", {
      category,
      commitment: "",
    }, limits),
    `https://api.example.com/token/${category}?c=`,
  );
});

test("data source resolution rejects unknown or misplaced variables", () => {
  expectCode("DATA_SOURCE_UNRESOLVED", () =>
    resolveDataSource("https://api.example.com/{walletAddress}", { category }, limits),
  );
  expectCode("DATA_SOURCE_UNRESOLVED", () =>
    resolveDataSource("https://api.example.com/{commitment}", { category }, limits),
  );
  expectCode("DATA_SOURCE_INVALID", () =>
    resolveDataSource("https://{category}.example.com/token", { category }, limits),
  );
  expectCode("DATA_SOURCE_INVALID", () =>
    resolveDataSource("https://user:{category}@example.com/token", { category }, limits),
  );
  expectCode("DATA_SOURCE_INVALID", () =>
    resolveDataSource("https://api.example.com/token", { category: "AAAA" }, limits),
  );
});

test("destination policy blocks non-public targets", () => {
  const blocked = [
    "http://example.com/token",
    "https://localhost/token",
    "https://foo.local/token",
    "https://metadata.google.internal/token",
    "https://10.0.0.1/token",
    "https://172.20.1.1/token",
    "https://192.168.1.1/token",
    "https://169.254.169.254/latest/meta-data",
    "https://0x7f000001/token",
    "https://[::1]/token",
    "https://[fe80::1]/token",
    "https://[::ffff:127.0.0.1]/token",
    "https://user:password@example.com/token",
  ];
  for (const target of blocked) {
    assert.throws(
      () => assertPublicHttpsUrl(new URL(target)),
      (error: unknown) => error instanceof TpeError && error.code === "DESTINATION_BLOCKED",
      target,
    );
  }

  const allowed = [
    "https://example.com/token",
    "https://api.example.com:8443/token",
    "https://1.1.1.1/token",
    "https://[2606:4700:4700::1111]/token",
  ];
  for (const target of allowed) assertPublicHttpsUrl(new URL(target));
});

test("extension parsing enforces shape, version, and byte limits", () => {
  const valid = {
    version: "0.1.0",
    dataSource: "https://example.com/token",
    dataTypes: '{"type":"object"}',
    markUp: "hello",
    unknown: "ignored",
  };
  assert.equal(parseExtension(valid, limits).version, "0.1.0");
  expectCode("EXTENSION_INVALID", () => parseExtension({ ...valid, version: "1.0" }, limits));
  expectCode("EXTENSION_INVALID", () => parseExtension({ ...valid, markUp: 1 }, limits));
  expectCode("VERSION_UNSUPPORTED", () => parseExtension({ ...valid, version: "2.0.0" }, limits));
  expectCode("LIMIT_EXCEEDED", () => parseExtension({ ...valid, markUp: "a".repeat(65537) }, limits));
  expectCode("LIMIT_EXCEEDED", () => parseExtension({ ...valid, markUp: "€".repeat(40000) }, limits));
});

test("extension selection prefers NFT, falls back, and never merges", () => {
  const page = (markUp: string, version = "0.1.0") => ({
    extensions: {
      "token-page": { version, dataSource: "https://example.com", dataTypes: '{"type":"object"}', markUp },
    },
  });

  const preferred = selectTokenPageExtension(page("category"), page("nft"));
  assert.equal(preferred?.level, "nft");
  assert.equal(preferred?.extension.markUp, "nft");

  const fallback = selectTokenPageExtension(page("category"), page("nft", "9.0.0"));
  assert.equal(fallback?.level, "category-fallback");
  assert.equal(fallback?.extension.markUp, "category");

  assert.equal(selectTokenPageExtension(page("category", "9.0.0"), page("nft", "9.0.0")), null);
  assert.equal(selectTokenPageExtension(page("category"), { extensions: { "token-page": { version: "0.1.0" } } })?.level, "category-fallback");
  assert.equal(selectTokenPageExtension(undefined, undefined), null);
});

test("schema compilation enforces the root type and local references", () => {
  expectCode("SCHEMA_INVALID", () => compileDataSchema('{"type":"array"}', limits));
  expectCode("SCHEMA_INVALID", () =>
    compileDataSchema('{"$schema":"http://json-schema.org/draft-07/schema#","type":"object"}', limits),
  );
  expectCode("SCHEMA_REMOTE_REF", () =>
    compileDataSchema('{"type":"object","$dynamicRef":"https://example.com/s"}', limits),
  );

  const schema = compileDataSchema(
    '{"type":"object","properties":{"a":{"$ref":"#/$defs/x"}},"required":["a"],"$defs":{"x":{"type":"string"}}}',
    limits,
  );
  assert.equal(schema.validate({ a: "ok" }), true);
  assert.equal(schema.validate({ a: 1 }), false);
  assert.ok(schema.error());
});

test("markup parsing rejects raw HTML and bounds variable references", () => {
  expectCode("TEMPLATE_RAW_HTML", () => parseMarkup("text <b>bold</b>", limits));
  expectCode("LIMIT_EXCEEDED", () => parseMarkup("{{a}}".repeat(513), limits));
  assert.equal(parseMarkup("{{a}}".repeat(512), limits).references.length, 512);
});

test("markup rendering covers supported elements", () => {
  const template = parseMarkup(
    [
      "# Title",
      "",
      "**Bold** and *italic*.",
      "",
      "- one",
      "- two",
      "",
      "> quote",
      "",
      "---",
      "",
      "`code`",
      "",
      "```",
      "{{literal}}",
      "```",
    ].join("\n"),
    limits,
  );
  assert.equal(
    renderMarkup(template, {}, limits),
    [
      "<h1>Title</h1>",
      "<p><strong>Bold</strong> and <em>italic</em>.</p>",
      "<ul>",
      "<li><p>one</p>",
      "</li>",
      "<li><p>two</p>",
      "</li>",
      "</ul>",
      "<blockquote>",
      "<p>quote</p>",
      "</blockquote>",
      "<hr />",
      "<p><code>code</code></p>",
      "<pre><code>{{literal}}",
      "</code></pre>",
      "",
    ].join("\n"),
  );
});

test("scalar values render faithfully", () => {
  const template = parseMarkup("{{n}}|{{b}}|{{z}}|{{missing}}", limits);
  assert.equal(renderMarkup(template, { n: 1842.5, b: false, z: null }, limits), "<p>1842.5|false|—|—</p>\n");
});

test("rendering runs before retrieval and bounds output", async () => {
  let requests = 0;
  const transport = async () => {
    requests += 1;
    return { status: 200, contentType: "application/json", body: "{}" };
  };
  const extension = {
    version: "0.1.0",
    dataSource: "https://example.com/token",
    dataTypes: '{"type":"object"}',
    markUp: "{{a}}".repeat(513),
  };

  await assert.rejects(
    renderTokenPage(extension, { category }, { authorized: true, transport }),
    (error: unknown) => error instanceof TpeError && error.code === "LIMIT_EXCEEDED",
  );
  assert.equal(requests, 0);

  const page = await renderTokenPage(
    { ...extension, markUp: "ok" },
    { category },
    { authorized: true, transport },
  );
  assert.equal(page.html, "<p>ok</p>\n");
  assert.equal(requests, 1);
});

test("transport receives policy-relevant request fields", async () => {
  let seen: { maxBytes: number; accept: string | undefined; url: string } | undefined;
  const page = await renderTokenPage(
    {
      version: "0.1.0",
      dataSource: "https://api.example.com/token/{category}",
      dataTypes: '{"type":"object"}',
      markUp: "ok",
    },
    { category },
    {
      authorized: true,
      transport: async (request) => {
        seen = { maxBytes: request.maxBytes, accept: request.headers["Accept"], url: request.url };
        return { status: 200, contentType: "application/json; charset=utf-8", body: "{}" };
      },
    },
  );
  assert.equal(page.dataSource, `https://api.example.com/token/${category}`);
  assert.deepEqual(seen, {
    maxBytes: DEFAULT_LIMITS.response,
    accept: "application/json",
    url: `https://api.example.com/token/${category}`,
  });
});

test("default transport enforces request policy, decoding, and caps", async () => {
  const originalFetch = globalThis.fetch;
  const calls: RequestInit[] = [];
  const request = (maxBytes: number) => ({
    url: "https://example.com/token",
    headers: { Accept: "application/json" },
    signal: new AbortController().signal,
    maxBytes,
  });

  try {
    globalThis.fetch = (async (_input, init) => {
      calls.push(init ?? {});
      return new Response(new TextEncoder().encode('{"a":"€"}'), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as typeof fetch;

    const response = await fetchTransport(request(1024));
    assert.equal(response.body, '{"a":"€"}');
    assert.equal(calls[0]?.method, "GET");
    assert.equal(calls[0]?.redirect, "manual");
    assert.deepEqual(calls[0]?.headers, { Accept: "application/json" });

    globalThis.fetch = (async () =>
      new Response(new Uint8Array([0xff]), { status: 200 })) as typeof fetch;
    await assert.rejects(
      fetchTransport(request(1024)),
      (error: unknown) => error instanceof TpeError && error.code === "TRANSPORT_ERROR",
    );

    globalThis.fetch = (async () =>
      new Response(new Uint8Array(11), { status: 200 })) as typeof fetch;
    await assert.rejects(
      fetchTransport(request(10)),
      (error: unknown) => error instanceof TpeError && error.code === "RESPONSE_TOO_LARGE",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
