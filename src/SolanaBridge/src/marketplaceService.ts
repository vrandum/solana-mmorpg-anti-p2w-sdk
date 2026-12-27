import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  SECRETS_DIR,
  flattenCatalogItems,
  loadNftCatalog,
  loadTokenomics,
  type TokenomicsConfig,
} from "./config.js";
import { BridgeHttpError } from "./nftBridgeService.js";

export const DEFAULT_MARKET_LEDGER_PATH = path.join(SECRETS_DIR, "devnet-marketplace-ledger.json");

export interface MarketplaceFeeSplit {
  grossVr: number;
  grossMicroVr: string;
  sellerNetVr: number;
  sellerNetMicroVr: string;
  totalFeeVr: number;
  totalFeeMicroVr: string;
  treasuryVr: number;
  treasuryMicroVr: string;
  validatorsVr: number;
  validatorsMicroVr: string;
  eventsPrizePoolVr: number;
  eventsPrizePoolMicroVr: string;
  burnVr: number;
  burnMicroVr: string;
}

export interface MarketplaceListing {
  listingId: string;
  sellerAccount: string;
  sellerWallet: string;
  itemUuid: string;
  sku: string;
  itemName: string;
  tier: string;
  nftAssetAddress?: string;
  priceVr: number;
  status: "Open" | "Sold" | "Cancelled";
  createdAtUtc: string;
  buyerAccount?: string;
  buyerWallet?: string;
  soldAtUtc?: string;
  feeSplit?: MarketplaceFeeSplit;
}

export interface CosmeticItemSpec {
  sku: string;
  name: string;
  category: string;
  visualAssetId: string;
  priceBrlCents: number;
  basePriceVr: number;
  discountedPriceVr: number;
  vrDiscountPct: number;
  combatImpact: 0;
  antiP2W: true;
}

export interface CosmeticOrder {
  orderId: string;
  accountName: string;
  sku: string;
  itemName: string;
  paymentMethod: "VR" | "PIX";
  chargedVr: number | null;
  chargedBrlCents: number | null;
  discountAppliedPct: number;
  combatImpact: 0;
  antiP2WVerified: true;
  createdAtUtc: string;
}

export interface MarketplaceLedger {
  network: string;
  updatedAtUtc: string;
  listings: MarketplaceListing[];
  cosmeticOrders: CosmeticOrder[];
}

const COSMETICS_BASE: Array<{
  sku: string;
  name: string;
  category: string;
  visualAssetId: string;
  priceBrlCents: number;
  basePriceVr: number;
}> = [
  {
    sku: "TITLE_FOUNDER_S1",
    name: "Título Visual: Fundador da Temporada 1",
    category: "Title",
    visualAssetId: "title_founder_gold",
    priceBrlCents: 1990,
    basePriceVr: 200,
  },
  {
    sku: "AURA_LORENCIA_EMBER",
    name: "Aura de Cidade: Brasas de Lorencia (Somente Safe Zone)",
    category: "SafeZoneAura",
    visualAssetId: "aura_city_ember",
    priceBrlCents: 2990,
    basePriceVr: 300,
  },
  {
    sku: "TELEPORT_ARCANE_RING",
    name: "Efeito Visual de Teleporte: Círculo Arcano",
    category: "TeleportEffect",
    visualAssetId: "fx_tp_arcane",
    priceBrlCents: 2490,
    basePriceVr: 250,
  },
  {
    sku: "CHAT_BADGE_PATRON",
    name: "Emblema de Chat: Apoiador do Servidor",
    category: "ChatBadge",
    visualAssetId: "badge_patron_s1",
    priceBrlCents: 1490,
    basePriceVr: 150,
  },
  {
    sku: "PET_VISUAL_PIXIE_SAFEZONE",
    name: "Mascote Visual de Cidade: Pixie Astral (0% Stats)",
    category: "SafeZonePet",
    visualAssetId: "pet_pixie_visual",
    priceBrlCents: 3490,
    basePriceVr: 350,
  },
  {
    sku: "HUD_THEME_SOLANA_OBSIDIAN",
    name: "Tema de Interface: Obsidian Future Mu",
    category: "UiTheme",
    visualAssetId: "ui_theme_obsidian",
    priceBrlCents: 1990,
    basePriceVr: 200,
  },
];

export function computeMarketplaceFeeSplit(
  grossPriceVr: number,
  tokenomics: TokenomicsConfig,
): MarketplaceFeeSplit {
  if (!Number.isFinite(grossPriceVr) || grossPriceVr <= 0) {
    throw new BridgeHttpError(400, "priceVr deve ser maior que zero.");
  }

  const grossMicro = BigInt(Math.round(grossPriceVr * 1_000_000));
  const feeBps = BigInt(Math.round(tokenomics.fees.marketplaceP2PPercent * 100));
  const totalFeeMicro = (grossMicro * feeBps) / 10_000n;
  const sellerNetMicro = grossMicro - totalFeeMicro;

  const { treasuryPct, validatorsPct, eventsPrizePoolPct } = tokenomics.fees.marketplaceSplit;
  const treasuryMicro = (totalFeeMicro * BigInt(treasuryPct)) / 100n;
  const validatorsMicro = (totalFeeMicro * BigInt(validatorsPct)) / 100n;
  const eventsMicro = (totalFeeMicro * BigInt(eventsPrizePoolPct)) / 100n;
  // Resto inteiro fica no burn para garantir conservação exata de micro-VR (zero perda de arredondamento)
  const burnMicro = totalFeeMicro - treasuryMicro - validatorsMicro - eventsMicro;

  return {
    grossVr: Number(grossMicro) / 1_000_000,
    grossMicroVr: grossMicro.toString(),
    sellerNetVr: Number(sellerNetMicro) / 1_000_000,
    sellerNetMicroVr: sellerNetMicro.toString(),
    totalFeeVr: Number(totalFeeMicro) / 1_000_000,
    totalFeeMicroVr: totalFeeMicro.toString(),
    treasuryVr: Number(treasuryMicro) / 1_000_000,
    treasuryMicroVr: treasuryMicro.toString(),
    validatorsVr: Number(validatorsMicro) / 1_000_000,
    validatorsMicroVr: validatorsMicro.toString(),
    eventsPrizePoolVr: Number(eventsMicro) / 1_000_000,
    eventsPrizePoolMicroVr: eventsMicro.toString(),
    burnVr: Number(burnMicro) / 1_000_000,
    burnMicroVr: burnMicro.toString(),
  };
}

export function computeCosmeticVrPrice(baseVr: number, tokenomics: TokenomicsConfig): number {
  const discountPct = tokenomics.fees.cosmeticsStoreVrDiscountPct;
  const baseMicro = BigInt(Math.round(baseVr * 1_000_000));
  const discountedMicro = (baseMicro * BigInt(100 - discountPct)) / 100n;
  return Number(discountedMicro) / 1_000_000;
}

function createInitialSeedLedger(): MarketplaceLedger {
  const now = new Date().toISOString();
  return {
    network: "solana-devnet",
    updatedAtUtc: now,
    listings: [
      {
        listingId: "MKT-S1-DEMO-001",
        sellerAccount: "player_lorencia",
        sellerWallet: "6e6n8DRCsZVKouAF1maWajBRRbHtURVSwoJPjkVnZ7SN",
        itemUuid: "90000001-1111-4222-8333-000000000001",
        sku: "12:36",
        itemName: "Wing of Storm +15 FULL",
        tier: "MYTHIC",
        nftAssetAddress: "AyXgnwU2EmUhwQuHbyy4wFWg4J9k6NN5Kurhg5DrVRD9",
        priceVr: 1200,
        status: "Open",
        createdAtUtc: now,
      },
      {
        listingId: "MKT-S1-DEMO-002",
        sellerAccount: "dk_validator",
        sellerWallet: "6e6n8DRCsZVKouAF1maWajBRRbHtURVSwoJPjkVnZ7SN",
        itemUuid: "90000002-1111-4222-8333-000000000002",
        sku: "0:22",
        itemName: "Bone Blade +15 380 FULL",
        tier: "LEGENDARY",
        priceVr: 850,
        status: "Open",
        createdAtUtc: now,
      },
    ],
    cosmeticOrders: [],
  };
}

export function loadMarketplaceLedger(
  ledgerPath: string = DEFAULT_MARKET_LEDGER_PATH,
): MarketplaceLedger {
  if (!fs.existsSync(ledgerPath)) {
    const seed = createInitialSeedLedger();
    saveMarketplaceLedger(seed, ledgerPath);
    return seed;
  }
  return JSON.parse(fs.readFileSync(ledgerPath, "utf-8")) as MarketplaceLedger;
}

export function saveMarketplaceLedger(
  ledger: MarketplaceLedger,
  ledgerPath: string = DEFAULT_MARKET_LEDGER_PATH,
): void {
  fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
  ledger.updatedAtUtc = new Date().toISOString();
  const tmpPath = `${ledgerPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(ledger, null, 2), "utf-8");
  fs.renameSync(tmpPath, ledgerPath);
}

export function getMarketplaceSnapshot(ledgerPath: string = DEFAULT_MARKET_LEDGER_PATH) {
  const ledger = loadMarketplaceLedger(ledgerPath);
  let volumeVr = 0;
  let treasuryVr = 0;
  let validatorsVr = 0;
  let eventsVr = 0;
  let burnVr = 0;
  let openCount = 0;
  let soldCount = 0;

  for (const item of ledger.listings) {
    if (item.status === "Open") openCount++;
    if (item.status === "Sold" && item.feeSplit) {
      soldCount++;
      volumeVr += item.feeSplit.grossVr;
      treasuryVr += item.feeSplit.treasuryVr;
      validatorsVr += item.feeSplit.validatorsVr;
      eventsVr += item.feeSplit.eventsPrizePoolVr;
      burnVr += item.feeSplit.burnVr;
    }
  }

  return {
    network: ledger.network,
    updatedAtUtc: ledger.updatedAtUtc,
    feePolicy: loadTokenomics().fees,
    stats: {
      openCount,
      soldCount,
      volumeVr: Number(volumeVr.toFixed(6)),
      treasuryVr: Number(treasuryVr.toFixed(6)),
      validatorsVr: Number(validatorsVr.toFixed(6)),
      eventsPrizePoolVr: Number(eventsVr.toFixed(6)),
      burnVr: Number(burnVr.toFixed(6)),
    },
    listings: ledger.listings,
  };
}

export interface CreateListingInput {
  sellerAccount: string;
  sellerWallet?: string;
  itemUuid?: string;
  itemGroup: number;
  itemNumber: number;
  priceVr: number;
  nftAssetAddress?: string;
}

export function createMarketplaceListing(
  input: CreateListingInput,
  ledgerPath: string = DEFAULT_MARKET_LEDGER_PATH,
): MarketplaceListing {
  const sellerAccount = input.sellerAccount?.trim();
  if (!sellerAccount) {
    throw new BridgeHttpError(400, "sellerAccount é obrigatório.");
  }
  if (!Number.isFinite(input.priceVr) || input.priceVr <= 0) {
    throw new BridgeHttpError(400, "priceVr deve ser um número positivo.");
  }

  const catalog = loadNftCatalog();
  const matched = flattenCatalogItems(catalog).find(
    (i) => i.group === input.itemGroup && i.number === input.itemNumber,
  );
  if (!matched) {
    throw new BridgeHttpError(
      400,
      `Item (${input.itemGroup}:${input.itemNumber}) não pertence ao catálogo oficial de 115 itens FULL.`,
    );
  }

  const ledger = loadMarketplaceLedger(ledgerPath);
  const listing: MarketplaceListing = {
    listingId: `MKT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    sellerAccount,
    sellerWallet: input.sellerWallet?.trim() || "6e6n8DRCsZVKouAF1maWajBRRbHtURVSwoJPjkVnZ7SN",
    itemUuid: input.itemUuid?.trim() || crypto.randomUUID(),
    sku: `${matched.group}:${matched.number}`,
    itemName: `${matched.name} +15 FULL`,
    tier: matched.category.tier,
    nftAssetAddress: input.nftAssetAddress?.trim() || undefined,
    priceVr: Number(input.priceVr.toFixed(6)),
    status: "Open",
    createdAtUtc: new Date().toISOString(),
  };

  ledger.listings.unshift(listing);
  saveMarketplaceLedger(ledger, ledgerPath);
  return listing;
}

export interface BuyListingInput {
  listingId: string;
  buyerAccount: string;
  buyerWallet?: string;
}

export function buyMarketplaceListing(
  input: BuyListingInput,
  ledgerPath: string = DEFAULT_MARKET_LEDGER_PATH,
): MarketplaceListing {
  const listingId = input.listingId?.trim();
  const buyerAccount = input.buyerAccount?.trim();
  if (!listingId || !buyerAccount) {
    throw new BridgeHttpError(400, "listingId e buyerAccount são obrigatórios.");
  }

  const ledger = loadMarketplaceLedger(ledgerPath);
  const listing = ledger.listings.find((l) => l.listingId === listingId);
  if (!listing) {
    throw new BridgeHttpError(404, `Anúncio '${listingId}' não encontrado.`);
  }
  if (listing.status !== "Open") {
    throw new BridgeHttpError(409, `Anúncio '${listingId}' já foi encerrado (${listing.status}).`);
  }
  if (listing.sellerAccount.toLowerCase() === buyerAccount.toLowerCase()) {
    throw new BridgeHttpError(400, "Wash-trading bloqueado: vendedor não pode comprar o próprio item.");
  }

  const feeSplit = computeMarketplaceFeeSplit(listing.priceVr, loadTokenomics());
  listing.status = "Sold";
  listing.buyerAccount = buyerAccount;
  listing.buyerWallet = input.buyerWallet?.trim() || "DEVNET_BUYER_SANDBOX";
  listing.soldAtUtc = new Date().toISOString();
  listing.feeSplit = feeSplit;

  saveMarketplaceLedger(ledger, ledgerPath);
  return listing;
}

export function getCosmeticsCatalog(ledgerPath: string = DEFAULT_MARKET_LEDGER_PATH) {
  const tokenomics = loadTokenomics();
  const ledger = loadMarketplaceLedger(ledgerPath);
  const items: CosmeticItemSpec[] = COSMETICS_BASE.map((c) => ({
    ...c,
    discountedPriceVr: computeCosmeticVrPrice(c.basePriceVr, tokenomics),
    vrDiscountPct: tokenomics.fees.cosmeticsStoreVrDiscountPct,
    combatImpact: 0,
    antiP2W: true,
  }));

  return {
    gameplayEffectStrictlyForbidden: true,
    vrDiscountPct: tokenomics.fees.cosmeticsStoreVrDiscountPct,
    items,
    recentOrders: ledger.cosmeticOrders.slice(0, 15),
  };
}

export interface CosmeticOrderInput {
  accountName: string;
  sku: string;
  paymentMethod: "VR" | "PIX";
}

export function createCosmeticOrder(
  input: CosmeticOrderInput,
  ledgerPath: string = DEFAULT_MARKET_LEDGER_PATH,
): CosmeticOrder {
  const accountName = input.accountName?.trim();
  const sku = input.sku?.trim();
  if (!accountName || !sku) {
    throw new BridgeHttpError(400, "accountName e sku são obrigatórios.");
  }
  if (input.paymentMethod !== "VR" && input.paymentMethod !== "PIX") {
    throw new BridgeHttpError(400, "paymentMethod deve ser 'VR' ou 'PIX'.");
  }

  const tokenomics = loadTokenomics();
  const item = COSMETICS_BASE.find((c) => c.sku === sku);
  if (!item) {
    throw new BridgeHttpError(404, `Cosmético '${sku}' não encontrado no catálogo oficial.`);
  }

  const ledger = loadMarketplaceLedger(ledgerPath);
  const order: CosmeticOrder = {
    orderId: `COS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    accountName,
    sku: item.sku,
    itemName: item.name,
    paymentMethod: input.paymentMethod,
    chargedVr:
      input.paymentMethod === "VR"
        ? computeCosmeticVrPrice(item.basePriceVr, tokenomics)
        : null,
    chargedBrlCents: input.paymentMethod === "PIX" ? item.priceBrlCents : null,
    discountAppliedPct:
      input.paymentMethod === "VR" ? tokenomics.fees.cosmeticsStoreVrDiscountPct : 0,
    combatImpact: 0,
    antiP2WVerified: true,
    createdAtUtc: new Date().toISOString(),
  };

  ledger.cosmeticOrders.unshift(order);
  saveMarketplaceLedger(ledger, ledgerPath);
  return order;
}
