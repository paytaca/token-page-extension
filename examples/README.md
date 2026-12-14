# Examples

Illustrative BCMR documents and data source responses for CHIP-2026-12-TPE. They are structural examples, not production metadata: the category identifiers, registry identity, and endpoints are placeholders.

| File | Contents |
|---|---|
| `registry.json` | One registry with a simple category-level page (`aa…`), an NFT-level page (`bb…`, type `01`), and a richer category-level page (`cc…`) |
| `fungible-token.data.json` | Response for the `aa…` page |
| `nft-ticket.data.json` | Response for the `bb…` page |
| `complex-token.data.json` | Response for the `cc…` page |

Preview a page locally without network access:

```sh
node dist/src/cli.js examples/registry.json \
  --category cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc \
  --fixture examples/complex-token.data.json --yes
```

The `cc…` example demonstrates nested property paths, lists, blockquotes, inline emphasis, a horizontal separator, and a code block while staying within the presentation elements supported by version 0.1.0. It does not use tables or HTML containers: both are outside the current markup model.

The NFT example uses `nfts.parse.types["01"]`, matching BCMR's `NftType` placement. Its `parse.bytecode` (`6a`) is a placeholder; a real collection supplies bytecode that identifies each NFT type.
