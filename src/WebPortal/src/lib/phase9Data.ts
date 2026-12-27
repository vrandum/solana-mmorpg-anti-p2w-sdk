import fs from "node:fs";
import path from "node:path";

export interface FlattenedNftSku {
  sku: string;
  group: number;
  number: number;
  name: string;
  classes: string[];
  categoryKey: string;
  categoryDisplayName: string;
  tier: "MYTHIC" | "LEGENDARY" | "EPIC" | "RARE";
  profile: string;
  supplyCapKey?: string;
}

export interface TokenomicsData {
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
  bridgeGuards: {
    requireAccountOffline: boolean;
    requireTrackedItemUuid: boolean;
    minAccountAgeDaysForMint: number;
    maxDailyWithdrawVrPerAccount: number;
    cooldownSecondsBetweenBridges: number;
  };
}

export interface SupplyCapsData {
  seasonCode: string;
  capReachedBehavior: string;
  caps: Array<{
    capKey: string;
    displayName: string;
    maxActiveSupply: number;
    reopenOnDestroyPct: number;
    allowedOrigins: string[];
  }>;
}

export interface DevnetDeploymentData {
  status: "PROVISIONED" | "AWAITING_DEVNET_FAUCET";
  network: string;
  rpcEndpoint: string;
  updatedAtUtc: string;
  treasuryPubkey: string;
  treasurySolBalance: number;
  vrTokenMint?: string;
  nftCollectionAddress?: string;
  sampleFullNftAddress?: string;
  sampleFullNftName?: string;
  explorerUrls: {
    treasury: string;
    vrTokenMint?: string;
    nftCollection?: string;
    sampleFullNft?: string;
  };
  faucetInstruction?: string;
}

interface RawCatalog {
  fullQualificationProfiles: Record<
    string,
    {
      description: string;
      minLevel: number;
      minLifeOption: number;
      requireLuck: boolean;
      minExcellentOptions: number;
      requireOption380: boolean;
      minSocketCount: number;
      requiredSpecialOption?: string;
    }
  >;
  eligibleCategories: Array<{
    categoryKey: string;
    displayName: string;
    tier: "MYTHIC" | "LEGENDARY" | "EPIC" | "RARE";
    profile: string;
    supplyCapKey?: string;
    items?: Array<{ group: number; number: number; name: string; classes?: string[] }>;
    sets?: Array<{ number: number; name: string; groups: number[]; classes: string[] }>;
  }>;
}

function resolveConfigPath(filename: string): string | null {
  const candidates = [
    path.resolve(process.cwd(), "..", "..", "config", filename),
    path.resolve(process.cwd(), "config", filename),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function readJsonOrNull<T>(filename: string): T | null {
  const p = resolveConfigPath(filename);
  if (!p) return null;
  try {
    return JSON.parse(fs.readFileSync(p, "utf-8")) as T;
  } catch {
    return null;
  }
}

export function loadPhase9Bundle(): {
  tokenomics: TokenomicsData;
  supplyCaps: SupplyCapsData;
  skus: FlattenedNftSku[];
  profiles: RawCatalog["fullQualificationProfiles"];
  categories: Array<{ categoryKey: string; displayName: string; tier: string; count: number }>;
  deployment: DevnetDeploymentData | null;
} {
  const tokenomics = readJsonOrNull<TokenomicsData>("tokenomics-vr.json") ?? {
    projectName: "Future Mu",
    seasonCode: "S1-LAUNCH",
    network: "solana-devnet",
    token: {
      name: "Future Mu VR",
      symbol: "VR",
      decimals: 6,
      fixedMaxSupply: 100_000_000,
      monsterDropEmission: 0,
      mintAuthorityRevokedOnMainnet: true,
    },
    fees: {
      marketplaceP2PPercent: 5.0,
      marketplaceSplit: { treasuryPct: 30, validatorsPct: 30, eventsPrizePoolPct: 25, burnPct: 15 },
      nftBridgeMintFlatVr: 25,
      nftBridgeMintSplit: { burnPct: 50, treasuryPct: 50 },
      cosmeticsStoreVrDiscountPct: 10,
    },
    allocation: [],
    bridgeGuards: {
      requireAccountOffline: true,
      requireTrackedItemUuid: true,
      minAccountAgeDaysForMint: 7,
      maxDailyWithdrawVrPerAccount: 25000,
      cooldownSecondsBetweenBridges: 300,
    },
  };

  const supplyCaps = readJsonOrNull<SupplyCapsData>("supply-caps.json") ?? {
    seasonCode: "S1-LAUNCH",
    capReachedBehavior: "EVENT_CRAFT_ONLY",
    caps: [],
  };

  const rawCatalog = readJsonOrNull<RawCatalog>("nft-full-catalog.json");
  const pieceNames: Record<number, string> = {
    7: "Helm",
    8: "Armor",
    9: "Pants",
    10: "Gloves",
    11: "Boots",
  };

  const skus: FlattenedNftSku[] = [];
  const categories: Array<{ categoryKey: string; displayName: string; tier: string; count: number }> = [];

  if (rawCatalog) {
    for (const cat of rawCatalog.eligibleCategories) {
      let count = 0;
      if (cat.items) {
        for (const item of cat.items) {
          skus.push({
            sku: `${item.group}:${item.number}`,
            group: item.group,
            number: item.number,
            name: item.name,
            classes: item.classes ?? ["All"],
            categoryKey: cat.categoryKey,
            categoryDisplayName: cat.displayName,
            tier: cat.tier,
            profile: cat.profile,
            supplyCapKey: cat.supplyCapKey,
          });
          count++;
        }
      }
      if (cat.sets) {
        for (const set of cat.sets) {
          for (const g of set.groups) {
            skus.push({
              sku: `${g}:${set.number}`,
              group: g,
              number: set.number,
              name: `${set.name} ${pieceNames[g] ?? `Group${g}`}`,
              classes: set.classes,
              categoryKey: cat.categoryKey,
              categoryDisplayName: cat.displayName,
              tier: cat.tier,
              profile: cat.profile,
              supplyCapKey: cat.supplyCapKey,
            });
            count++;
          }
        }
      }
      categories.push({
        categoryKey: cat.categoryKey,
        displayName: cat.displayName,
        tier: cat.tier,
        count,
      });
    }
  }

  const deployment = readJsonOrNull<DevnetDeploymentData>("solana-devnet-deployment.json");

  return {
    tokenomics,
    supplyCaps,
    skus,
    profiles: rawCatalog?.fullQualificationProfiles ?? {},
    categories,
    deployment,
  };
}
