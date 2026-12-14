# Examples

Illustrative BCMR documents and data source responses for CHIP-2026-12-TPE. They are structural examples, not production metadata: the category identifiers, registry identity, and endpoints are placeholders.

| File | Contents |
|---|---|
| `registry.json` | One registry with two starter pages (`aa…`, `bb…` type `01`) and three complex pages (`cc…`, `dd…` type `02`, `ee…`) |
| `fungible-token.data.json` | Response for the `aa…` page |
| `nft-ticket.data.json` | Response for the `bb…` page |
| `complex-token.data.json` | Response for the `cc…` token brief |
| `lending-nft.data.json` | Response for the `dd…` loan receipt |
| `stablecoin.data.json` | Response for the `ee…` stablecoin disclosure |

Preview a page locally without network access:

```sh
node dist/src/cli.js examples/registry.json \
  --category cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc \
  --fixture examples/complex-token.data.json --yes
```

The complex examples demonstrate nested property paths, lists, blockquotes, inline emphasis, horizontal separators, and code blocks while staying within the presentation elements supported by version 0.1.0. They do not use tables or HTML containers: both are outside the current markup model.

The `bb…` and `dd…` NFT examples use `nfts.parse.types` (`"01"` and `"02"`), matching BCMR's `NftType` placement. Their `parse.bytecode` (`6a`) is a placeholder; a real collection supplies bytecode that identifies each NFT type.
