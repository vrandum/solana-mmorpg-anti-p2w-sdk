import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
export const CONFIG_DIR = path.join(REPO_ROOT, "config");
export const SECRETS_DIR = path.join(REPO_ROOT, ".secrets");

export const RPC_ENDPOINT = process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com";
export const PORT = Number(process.env.SOLANA_BRIDGE_PORT ?? 8095);

export interface QualificationProfile {
  description: string;
  minLevel: number;
  minLifeOption: number;
  requireLuck: boolean;
  requireSkillIfSupported: boolean;
  minExcellentOptions: number;
  requireOption380: boolean;
  minSocketCount: number;
  requiredSpecialOption?: string;
}

export interface NftEligibleItem {
  group: number;
  number: number;
  name: string;
  classes?: string[];
}

export interface NftEligibleSet {
  number: number;
  name: string;
  groups: number[];
  classes: string[];
}

export interface NftEligibleCategory {
  categoryKey: string;
  displayName: string;
  profile: string;
  tier: "MYTHIC" | "LEGENDARY" | "EPIC" | "RARE";
  supplyCapKey?: string;
  items?: NftEligibleItem[];
  sets?: NftEligibleSet[];
}

export function flattenCatalogItems(catalog: NftFullCatalog): Array<{
  category: NftEligibleCategory;
  group: number;
  number: number;
  name: string;
  classes: string[];
}> {
  const pieceNames: Record<number, string> = {
    7: "Helm",
    8: "Armor",
    9: "Pants",
    10: "Gloves",
    11: "Boots",
  };
  const out: Array<{
    category: NftEligibleCategory;
    group: number;
    number: number;
    name: string;
    classes: string[];
  }> = [];

  for (const category of catalog.eligibleCategories) {
    if (category.items) {
      for (const item of category.items) {
        out.push({
          category,
          group: item.group,
          number: item.number,
          name: item.name,
          classes: item.classes ?? [],
        });
      }
    }
    if (category.sets) {
      for (const set of category.sets) {
        for (const group of set.groups) {
          out.push({
            category,
            group,
            number: set.number,
            name: `${set.name} ${pieceNames[group] ?? `Group${group}`}`,
            classes: set.classes,
          });
        }
      }
    }
  }
  return out;
}

export interface NftFullCatalog {
  projectName: string;
  network: string;
  token: {
    name: string;
    symbol: string;
    decimals: number;
    antiP2W: boolean;
  };
  nftPolicy: {
    onlyFullItemsEligible: boolean;
    mintOnlyFromInGameOrigin: boolean;
    requireTrackedItemUuid: boolean;
    requireAccountOfflineForBridge: boolean;
    collectionName: string;
  };
  fullQualificationProfiles: Record<string, QualificationProfile>;
  eligibleCategories: NftEligibleCategory[];
}

export interface TokenomicsConfig {
  projectName: string;
  seasonCode: string;
  network: string;
  token: {
    name: string;
    symbol: string;
    decimals: number;
    fixedMaxSupply: number;
    monsterDropEmission: number;
    mintAuthorityRevokedOnMainnet: boolean;
  };
  antiP2W: Record<string, boolean>;
  fees: {
    marketplaceP2PPercent: number;
    marketplaceSplit: {
      treasuryPct: number;
      validatorsPct: number;
      eventsPrizePoolPct: number;
      burnPct: number;
    };
    nftBridgeMintFlatVr: number;
    nftBridgeMintSplit: {
      burnPct: number;
      treasuryPct: number;
    };
    cosmeticsStoreVrDiscountPct: number;
  };
  allocation: Array<{
    key: string;
    label: string;
    percent: number;
    amountVr: number;
    vestingRule: string;
  }>;
  bridgeGuards: Record<string, unknown>;
}

export interface DevnetDeployment {
  status: "PROVISIONED" | "AWAITING_DEVNET_FAUCET";
  network: string;
  rpcEndpoint: string;
  updatedAtUtc: string;
  treasuryPubkey: string;
  treasurySolBalance: number;
  vrTokenMint?: string;
  vrTreasuryAta?: string;
  vrInitialMintedAmount?: number;
  nftCollectionAddress?: string;
  sampleFullNftAddress?: string;
  sampleFullNftName?: string;
  sampleFullNftTxSignature?: string;
  explorerUrls: {
    treasury: string;
    vrTokenMint?: string;
    nftCollection?: string;
    sampleFullNft?: string;
  };
  faucetInstruction?: string;
}

export function loadJsonFile<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

export function loadNftCatalog(): NftFullCatalog {
  return loadJsonFile<NftFullCatalog>(path.join(CONFIG_DIR, "nft-full-catalog.json"));
}

export function loadTokenomics(): TokenomicsConfig {
  return loadJsonFile<TokenomicsConfig>(path.join(CONFIG_DIR, "tokenomics-vr.json"));
}

export function loadSupplyCaps(): Record<string, unknown> {
  return loadJsonFile<Record<string, unknown>>(path.join(CONFIG_DIR, "supply-caps.json"));
}

export function loadDevnetDeployment(): DevnetDeployment | null {
  const filePath = path.join(CONFIG_DIR, "solana-devnet-deployment.json");
  if (!fs.existsSync(filePath)) return null;
  return loadJsonFile<DevnetDeployment>(filePath);
}
