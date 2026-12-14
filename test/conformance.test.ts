import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  TpeError,
  renderTokenPage,
  selectTokenPageExtension,
  type ExtensionContainer,
  type TokenPageContext,
  type Transport,
} from "../src/index.js";

interface TransportFixture {
  status: number;
  contentType: string | null;
  body: string;
  bodyPaddingBytes?: number;
}

interface Expectation {
  html?: string;
  dataSource?: string;
  error?: string;
  level?: "nft" | "category" | "category-fallback" | null;
  version?: string;
  requests?: number;
}

interface Case {
  id: string;
  title: string;
  spec: string;
  kind?: "selection";
  extension?: unknown;
  context?: TokenPageContext;
  authorized?: boolean;
  transport?: TransportFixture;
  category?: ExtensionContainer;
  nft?: ExtensionContainer | null;
  expect: Expectation;
}

interface CaseFile {
  version: number;
  cases: Case[];
}

const file = JSON.parse(
  readFileSync(new URL("../../conformance/cases.json", import.meta.url), "utf8"),
) as CaseFile;

const POSTFETCH_FAILURE: Record<string, true> = {
  SCHEMA_VALIDATION: true,
  JSON_DUPLICATE_KEY: true,
  RESPONSE_TOO_LARGE: true,
  TRANSPORT_ERROR: true,
  INTERPOLATION_INVALID: true,
};

for (const testCase of file.cases) {
  test(`${testCase.id} ${testCase.title}`, async () => {
    if (testCase.kind === "selection") {
      const selected = selectTokenPageExtension(testCase.category, testCase.nft ?? undefined);
      if (testCase.expect.level === null || testCase.expect.level === undefined) {
        assert.equal(selected, null);
        return;
      }
      assert.ok(selected, "expected a selected extension");
      assert.equal(selected.level, testCase.expect.level);
      if (testCase.expect.version !== undefined) {
        assert.equal(selected.extension.version, testCase.expect.version);
      }
      return;
    }

    const fixture = testCase.transport;
    let requests = 0;
    const transport: Transport = async (request) => {
      requests += 1;
      assert.equal(request.headers["Accept"], "application/json");
      if (fixture === undefined) throw new Error("case declares no transport response");
      const body = fixture.body + " ".repeat(fixture.bodyPaddingBytes ?? 0);
      return { status: fixture.status, contentType: fixture.contentType, body };
    };

    const expectedRequests =
      testCase.expect.requests ??
      (testCase.expect.html !== undefined
        ? 1
        : testCase.expect.error !== undefined && POSTFETCH_FAILURE[testCase.expect.error] === true
          ? 1
          : 0);

    try {
      const page = await renderTokenPage(testCase.extension, testCase.context ?? { category: "" }, {
        authorized: testCase.authorized ?? false,
        transport,
      });
      if (testCase.expect.error !== undefined) {
        assert.fail(`expected ${testCase.expect.error}, rendered ${page.html}`);
      }
      assert.equal(page.html, testCase.expect.html);
      if (testCase.expect.dataSource !== undefined) {
        assert.equal(page.dataSource, testCase.expect.dataSource);
      }
    } catch (error) {
      if (!(error instanceof TpeError)) throw error;
      if (testCase.expect.error === undefined) {
        assert.fail(`unexpected ${error.code}: ${error.message}`);
      }
      assert.equal(error.code, testCase.expect.error, error.message);
    }

    assert.equal(requests, expectedRequests, "unexpected number of transport requests");
  });
}
