import { isRecord, type TokenPageExtension } from "chip-2026-12-tpe";
import complexResponse from "../../examples/complex-token.data.json";
import fungibleResponse from "../../examples/fungible-token.data.json";
import lendingResponse from "../../examples/lending-nft.data.json";
import nftResponse from "../../examples/nft-ticket.data.json";
import stablecoinResponse from "../../examples/stablecoin.data.json";
import registryJson from "../../examples/registry.json";

/**
 * The registry file is the single source of truth for the demo extensions.
 * JSON is narrowed through `isRecord` at every read below, so the boundary cast
 * only describes the expected shape and is never trusted blindly.
 */
const registry = registryJson as unknown as {
  identities?: Record<string, Record<string, { extensions?: unknown; token?: unknown }>>;
};

const FUNGIBLE_CATEGORY = "a".repeat(64);
const NFT_CATEGORY = "b".repeat(64);
const COMPLEX_CATEGORY = "c".repeat(64);
const LENDING_CATEGORY = "d".repeat(64);
const STABLE_CATEGORY = "e".repeat(64);
const NFT_TYPE = "01";
const LENDING_TYPE = "02";

function readExtension(container: unknown): TokenPageExtension | null {
  if (!isRecord(container)) return null;
  const extension = container["token-page"];
  if (!isRecord(extension)) return null;
  const version = extension["version"];
  const dataSource = extension["dataSource"];
  const dataTypes = extension["dataTypes"];
  const markUp = extension["markUp"];
  if (
    typeof version !== "string" ||
    typeof dataSource !== "string" ||
    typeof dataTypes !== "string" ||
    typeof markUp !== "string"
  ) {
    return null;
  }
  return { ...extension, version, dataSource, dataTypes, markUp };
}

function latestSnapshot(category: string): { extensions?: unknown; token?: unknown } | null {
  const revisions = registry.identities?.[category];
  if (!revisions) return null;
  const revision = Object.keys(revisions).sort().at(-1);
  if (revision === undefined) return null;
  return revisions[revision] ?? null;
}

function categoryExtension(category: string): TokenPageExtension | null {
  const snapshot = latestSnapshot(category);
  return snapshot ? readExtension(snapshot.extensions) : null;
}

function nftExtension(category: string, nftType: string): TokenPageExtension | null {
  const snapshot = latestSnapshot(category);
  if (!snapshot || !isRecord(snapshot.token)) return null;
  const nfts = snapshot.token["nfts"];
  if (!isRecord(nfts)) return null;
  const parse = nfts["parse"];
  if (!isRecord(parse)) return null;
  const types = parse["types"];
  if (!isRecord(types)) return null;
  const type = types[nftType];
  if (!isRecord(type)) return null;
  return readExtension(type["extensions"]);
}

export interface Preset {
  id: string;
  label: string;
  description: string;
  group: "Starter" | "Complex";
  category: string;
  commitment: string;
  sampleData: string;
  extension: TokenPageExtension;
}

const fungible = categoryExtension(FUNGIBLE_CATEGORY);
const nft = nftExtension(NFT_CATEGORY, NFT_TYPE);
const complex = categoryExtension(COMPLEX_CATEGORY);
const lending = nftExtension(LENDING_CATEGORY, LENDING_TYPE);
const stablecoin = categoryExtension(STABLE_CATEGORY);
if (!fungible || !nft || !complex || !lending || !stablecoin) {
  throw new Error("token-page extension examples are missing from examples/registry.json");
}

export const PRESETS: readonly Preset[] = [
  {
    id: "fungible",
    label: "Fungible stats",
    description: "Category-level extension for a fungible token.",
    group: "Starter",
    category: FUNGIBLE_CATEGORY,
    commitment: "",
    sampleData: JSON.stringify(fungibleResponse, null, 2),
    extension: fungible,
  },
  {
    id: "nft",
    label: "NFT ticket",
    description: "Type-level extension resolved with {category} and {commitment}.",
    group: "Starter",
    category: NFT_CATEGORY,
    commitment: "010203",
    sampleData: JSON.stringify(nftResponse, null, 2),
    extension: nft,
  },
  {
    id: "complex",
    label: "Complex token brief",
    description: "Nested metrics, reserve reporting, policy notes, quotes, lists, and a code block.",
    group: "Complex",
    category: COMPLEX_CATEGORY,
    commitment: "",
    sampleData: JSON.stringify(complexResponse, null, 2),
    extension: complex,
  },
  {
    id: "lending",
    label: "Lending receipt NFT",
    description: "An NFT-level loan receipt with repayment terms, collateral, and liquidation thresholds.",
    group: "Complex",
    category: LENDING_CATEGORY,
    commitment: "020304",
    sampleData: JSON.stringify(lendingResponse, null, 2),
    extension: lending,
  },
  {
    id: "stablecoin",
    label: "Stablecoin disclosure",
    description: "Reserve composition, collateral ratio, redemption terms, and attestation details.",
    group: "Complex",
    category: STABLE_CATEGORY,
    commitment: "",
    sampleData: JSON.stringify(stablecoinResponse, null, 2),
    extension: stablecoin,
  },
];
