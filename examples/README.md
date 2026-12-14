# Examples

Illustrative BCMR documents and data source responses for CHIP-2026-12-TPE. They are structural examples, not production metadata: the category identifiers, registry identity, and endpoints are placeholders.

| File | Contents |
|---|---|
| `registry.json` | One registry with a category-level page (`aa…`) and an NFT-level page (`bb…`, type `01`) |
| `fungible-token.data.json` | Response for the category-level page |
| `nft-ticket.data.json` | Response for the NFT-level page |

Preview a page locally without network access:

```sh
node dist/src/cli.js examples/registry.json \
  --category aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa \
  --fixture examples/fungible-token.data.json --yes
```

The NFT example uses `nfts.parse.types["01"]`, matching BCMR's `NftType` placement. Its `parse.bytecode` (`6a`) is a placeholder; a real collection supplies bytecode that identifies each NFT type.
