# Conformance cases

[`cases.json`](cases.json) is a machine-readable set of cases for CHIP-2026-12-TPE version 0.1.0. `npm test` runs every case against the reference implementation in [`../src`](../src).

## Format

```json
{
  "version": 1,
  "cases": [
    {
      "id": "15.1",
      "title": "Valid response",
      "spec": "§15.1",
      "extension": { "version": "0.1.0", "dataSource": "…", "dataTypes": "…", "markUp": "…" },
      "context": { "category": "aa…", "commitment": null },
      "authorized": true,
      "transport": { "status": 200, "contentType": "application/json", "body": "{\"holders\":1842}" },
      "expect": { "html": "<p><strong>Token Holders:</strong> 1842</p>\n" }
    }
  ]
}
```

### Render cases

| Field | Meaning |
|---|---|
| `extension` | Extension object passed to the renderer, exactly as published in BCMR. |
| `context` | Token context: `category` (64 lowercase hex) and optional `commitment`. |
| `authorized` | Whether the user has authorized retrieval. Defaults to `false` in the runner. |
| `transport` | Canned data source response. `bodyPaddingBytes` appends ASCII spaces to exercise size limits. |
| `expect.html` | Canonical HTML for the rendered page. |
| `expect.dataSource` | Expected fully resolved data source URI, when relevant. |
| `expect.error` | Expected `TpeError` code; the case fails if rendering succeeds. |
| `expect.requests` | Expected number of data source requests. Defaults: `1` when a response is consumed or a post-retrieval error occurs, otherwise `0`. |

### Selection cases

`"kind": "selection"` cases exercise §7.2 placement rules without rendering.

| Field | Meaning |
|---|---|
| `category` | Identity snapshot container (`{ "extensions": { … } }`). |
| `nft` | NFT type container, or `null`. |
| `expect.level` | `"nft"`, `"category"`, `"category-fallback"`, or `null`. |
| `expect.version` | Version of the selected extension. |

## Interpretation

The `expect.html` values are the reference implementation's canonical serialization of the parsed template. The specification leaves visual appearance to the consumer, so an implementation with a native renderer should compare the semantic result instead: text content, heading levels, list structure, and — for security cases — the absence of active links, raw HTML, or reparsed markup. Error codes, resolved URIs, selection levels, and request counts are portable as written.

## Coverage

Cases `15.1`–`15.21` and `15.23` mirror the test cases in §15 of the specification. `X.*` cases add coverage for supported markup elements, escaping, reference limits, selection preference, and transport policy.

### Consumer-layer obligations not expressible here

- **§15.22 Unauthenticated metadata.** Whether a registry's claim about a token is authenticated is decided by BCMR verification, not by the extension. A consumer MUST NOT render an extension from an unverified registry as an issuer-defined page. This suite cannot observe that decision; it is a requirement on the consumer's metadata layer.
- **Consent interface.** §7.5.5 requires an explicit user action or a previously granted, revocable permission. The cases verify that no request occurs without authorization, not how consent is obtained.
- **Freshness and caching.** §7.5.7 requires cache entries to be keyed by network, category, NFT context, resolved URI, and extension definition; stale data must be marked. No cache is implemented here.
- **Presentation isolation.** §10.5 requires token pages to be visually distinct from wallet-controlled confirmations, prompts, and warnings.

## Adding a case

1. Cite the specification section in `spec`.
2. Keep the case independent of reference implementation internals: use only the extension object, token context, canned transport, and expected outcome.
3. Prefer an error code over prose. When asserting rendered output, assert the security-relevant property (for example, that an injected value produced no `<a>` element).
4. Run `npm test`.
