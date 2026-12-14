#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import {
  TpeError,
  renderTokenPage,
  selectTokenPageExtension,
  type ExtensionContainer,
  type TokenPageContext,
  type Transport,
} from "./index.js";
import { isRecord } from "./guards.js";

const USAGE = `Usage: tpe <registry.json> --category <hex> [options]

Renders a token page from a BCMR registry file.

Options:
  --category <hex>     CashTokens category id (64 lowercase hex characters)
  --commitment <hex>   NFT commitment, when rendering an individual NFT
  --nft-type <key>     NFT type key under token.nfts in the BCMR snapshot
  --fixture <file>     Preview against a local JSON response instead of the network
  --yes                Authorize retrieval from the data source (required)
  --json               Print the resolved page as JSON instead of HTML
  -h, --help           Show this message

Exit codes: 0 success, 1 token page failure, 2 usage error.`;

interface Arguments {
  registry: string;
  category: string;
  commitment?: string;
  nftType?: string;
  fixture?: string;
  yes: boolean;
  json: boolean;
}

class UsageError extends Error {}

function parseArguments(argv: readonly string[]): Arguments | null {
  let registry: string | undefined;
  let category: string | undefined;
  let commitment: string | undefined;
  let nftType: string | undefined;
  let fixture: string | undefined;
  let yes = false;
  let json = false;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    switch (argument) {
      case "-h":
      case "--help":
        return null;
      case "--yes":
        yes = true;
        break;
      case "--json":
        json = true;
        break;
      case "--category":
        category = argv[++index];
        break;
      case "--commitment":
        commitment = argv[++index];
        break;
      case "--nft-type":
        nftType = argv[++index];
        break;
      case "--fixture":
        fixture = argv[++index];
        break;
      default:
        if (argument?.startsWith("-")) throw new UsageError(`unknown option ${argument}`);
        if (registry !== undefined) throw new UsageError("only one registry file may be given");
        registry = argument;
    }
  }

  if (registry === undefined) throw new UsageError("a registry file is required");
  if (category === undefined) throw new UsageError("--category is required");
  return {
    registry,
    category,
    ...(commitment !== undefined ? { commitment } : {}),
    ...(nftType !== undefined ? { nftType } : {}),
    ...(fixture !== undefined ? { fixture } : {}),
    yes,
    json,
  };
}

/** Narrows a BCMR node to the only part the extension needs: its extensions. */
function extensionsOf(value: unknown): ExtensionContainer {
  if (!isRecord(value)) return {};
  const extensions = value["extensions"];
  return isRecord(extensions) ? { extensions } : {};
}

function latestSnapshot(registry: unknown, category: string): Record<string, unknown> {
  if (!isRecord(registry)) throw new TpeError("EXTENSION_INVALID", "registry must be an object");
  const identities = registry["identities"];
  if (!isRecord(identities)) throw new TpeError("EXTENSION_INVALID", "registry has no identities");
  const revisions = identities[category];
  if (!isRecord(revisions)) {
    throw new TpeError("EXTENSION_INVALID", `registry has no identity for category ${category}`);
  }
  const latestKey = Object.keys(revisions).sort().at(-1);
  if (latestKey === undefined) {
    throw new TpeError("EXTENSION_INVALID", `identity for ${category} has no revisions`);
  }
  const snapshot = revisions[latestKey];
  if (!isRecord(snapshot)) throw new TpeError("EXTENSION_INVALID", "identity revision must be an object");
  return snapshot;
}

function nftTypeOf(snapshot: unknown, nftType: string): ExtensionContainer | undefined {
  if (!isRecord(snapshot)) return undefined;
  const token = snapshot["token"];
  if (!isRecord(token)) return undefined;
  const nfts = token["nfts"];
  if (!isRecord(nfts)) return undefined;
  const parse = nfts["parse"];
  if (!isRecord(parse)) return undefined;
  const types = parse["types"];
  if (!isRecord(types)) return undefined;
  return extensionsOf(types[nftType]);
}

async function main(argv: readonly string[]): Promise<number> {
  let args: Arguments | null;
  try {
    args = parseArguments(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`${error.message}\n\n${USAGE}\n`);
      return 2;
    }
    throw error;
  }
  if (args === null) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }

  const registry: unknown = JSON.parse(await readFile(args.registry, "utf8"));
  const snapshot = latestSnapshot(registry, args.category);
  const nft = args.nftType === undefined ? undefined : nftTypeOf(snapshot, args.nftType);

  const selected = selectTokenPageExtension(extensionsOf(snapshot), nft);
  if (!selected) {
    throw new TpeError("EXTENSION_INVALID", "no supported token-page extension was found");
  }

  const context: TokenPageContext = {
    category: args.category,
    ...(args.commitment !== undefined ? { commitment: args.commitment } : {}),
  };

  const transport: Transport | undefined =
    args.fixture === undefined
      ? undefined
      : await fixtureTransport(args.fixture);

  const page = await renderTokenPage(selected.extension, context, {
    authorized: args.yes,
    ...(transport !== undefined ? { transport } : {}),
  });

  if (args.json) {
    process.stdout.write(
      `${JSON.stringify(
        { level: selected.level, dataSource: page.dataSource, fetchedAt: page.fetchedAt, data: page.data },
        null,
        2,
      )}\n`,
    );
  } else {
    process.stdout.write(`${page.html}\n`);
  }
  return 0;
}

/** Authoring preview: serve a local response without touching the network. */
async function fixtureTransport(path: string): Promise<Transport> {
  const body = await readFile(path, "utf8");
  return async () => ({ status: 200, contentType: "application/json", body });
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    if (error instanceof TpeError) process.stderr.write(`${error.message}\n`);
    else process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
