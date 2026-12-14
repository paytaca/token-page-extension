# Development and reference implementation

[`README.md`](README.md) is the normative CHIP. This file covers the repository built around it: layout, running the reference implementation, the conformance suite, and implementation limits.

| Path | Contents |
|---|---|
| [`README.md`](README.md) | The specification |
| [`schema/token-page-extension.schema.json`](schema/token-page-extension.schema.json) | JSON Schema for the extension object itself |
| [`examples/`](examples) | BCMR registry with category- and NFT-level pages, plus data fixtures |
| [`conformance/`](conformance) | Machine-readable conformance cases and their format |
| [`src/`](src) | TypeScript reference implementation (validation, retrieval, rendering) |
| [`test/`](test) | Conformance runner and unit tests |
| [`site/`](site) | Vite + React composer and preview, deployed from [`vercel.json`](vercel.json) |

## Quick start

Requires Node.js 20.19 or newer.

```sh
npm ci
npm test
```

Authoring preview against a local response (no network access):

```sh
node dist/src/cli.js examples/registry.json \
  --category aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa \
  --fixture examples/fungible-token.data.json \
  --yes
```

NFT-level page, resolved with a commitment:

```sh
node dist/src/cli.js examples/registry.json \
  --category bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb \
  --commitment 010203 --nft-type 01 \
  --fixture examples/nft-ticket.data.json --yes --json
```

`--fixture` substitutes a local JSON body for the data source; it is for authoring and testing only. Without it, the CLI fetches over HTTPS and requires `--yes` as the user's authorization for that request. Exit codes: `0` success, `1` token page failure, `2` usage error.

## Web composer

[`site/`](site) is a Vite + React app that composes an extension, runs the same pre-retrieval checks, and previews rendered markup from authored sample data or from a live data source. The Example selector loads either starter page or one of three complex pages: a token brief, a lending receipt NFT, or a stablecoin disclosure.

Live validation is opt-in: **Fetch live data** performs one credential-free HTTPS GET from the browser after the pre-retrieval stages pass, validates the response against the schema, and renders the live page. The request uses `credentials: "omit"`, rejects redirects, enforces the response size limit and timeout, and applies the same destination policy as the reference implementation. Because the request originates in the browser, the data source must allow CORS from the deployed origin; literal private, loopback, and single-label hosts are blocked, but DNS resolution is enforced by the browser rather than pinned by this page.

```sh
npm install
npm run dev:site      # http://localhost:5173
npm run build:site    # typecheck and write site/dist
```

Deploy on Vercel by importing the repository. [`vercel.json`](vercel.json) builds from the repository root with `npm run build:site` and serves `site/dist`; no environment variables or server functions are required. The site imports `src/` through a Vite alias and TypeScript path mapping, so library edits show up without rebuilding the package.

## Reference implementation

```ts
import {
  renderTokenPage,
  selectTokenPageExtension,
} from "chip-2026-12-tpe";

const selected = selectTokenPageExtension(identitySnapshot, nftType);
if (selected) {
  const page = await renderTokenPage(
    selected.extension,
    { category, commitment },
    { authorized: true },
  );
  // page.html, page.dataSource, page.data, page.fetchedAt
}
```

Implemented behavior worth knowing before embedding it:

- Only version `0.1.0` is accepted; unsupported versions fail closed.
- The data source must be HTTPS, credential-free, and free of literal private, loopback, link-local, or single-label hosts. Redirects are never followed.
- Responses are parsed with a strict RFC 8259 parser that rejects duplicate member names, and bounded before and during parsing.
- Schemas may reference only fragments within the supplied document; remote `$ref` and `$dynamicRef` values are rejected.
- Templates containing raw HTML are rejected. Interpolated values are escaped and never reparsed, so they cannot become markup, links, or HTML.
- Rendering fails if a referenced value is an object or array.
- No caching is implemented; caching, freshness display, and BCMR authentication belong to the consumer.

Known limits of this implementation:

- DNS names are screened textually. The specification requires connection-level enforcement against DNS rebinding and resolution changes; a production consumer must pin or re-check the resolved address at connect time.
- JSON Schema `pattern` is evaluated with the host `RegExp` engine, which cannot bound backtracking. Consumers processing untrusted schemas should substitute a linear-time engine (for example RE2 via Ajv's `code.regExp` option).
- The default transport uses the platform `fetch`; it enforces the body cap while streaming and the request timeout via `AbortSignal`.

## Conformance suite

[`conformance/cases.json`](conformance/cases.json) contains 38 implementation-independent cases: extension validation, data source resolution, schema and markup security, resource limits, and selection rules. `npm test` runs them against the reference implementation.

Cases 15.1–15.23 of the specification are covered except 15.22 (unauthenticated metadata), which is a consumer-layer BCMR authentication obligation rather than an extension-level behavior; see [`conformance/README.md`](conformance/README.md).

## Security

The extension deliberately separates three trust layers: authenticated BCMR metadata, schema-validated external data, and wallet-controlled rendering. Schema validation does not establish factual accuracy, and page content must never be presented as a wallet-controlled confirmation or prompt. See §10 of the specification for the full security model and §7.5.5 for consent and privacy requirements.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md). Specification changes should come with a version history entry in the CHIP; behavior changes should come with conformance cases.

## License

[CC0 1.0 Universal](LICENSE).
