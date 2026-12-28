import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { getOrCreateAssociatedTokenAccount, transfer } from "@solana/spl-token";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import {
  createSignerFromKeypair,
  generateSigner,
  publicKey as umiPublicKey,
  signerIdentity,
} from "@metaplex-foundation/umi";
import {
  burnV1,
  create,
  fetchAssetV1,
  fetchCollectionV1,
  mplCore,
} from "@metaplex-foundation/mpl-core";
import bs58 from "bs58";
import {
  RPC_ENDPOINT,
  SECRETS_DIR,
  loadDevnetDeployment,
  loadNftCatalog,
  loadTokenomics,
  type TokenomicsConfig,
} from "./config.js";
import { evaluateFullNftEligibility, type NftCandidateInput } from "./eligibility.js";

const TREASURY_KEY_PATH = path.join(SECRETS_DIR, "solana-devnet-treasury.json");
export const DEFAULT_LEDGER_PATH = path.join(SECRETS_DIR, "devnet-bridge-ledger.json");

export interface MintFeeSplit {
  totalVr: number;
  totalMicroVr: string;
  burnVr: number;
  burnMicroVr: string;
  treasuryVr: number;
  treasuryMicroVr: string;
}

export interface NftBridgeRecord {
  bridgeId: string;
  accountName: string;
  characterName?: string;
  itemUuid: string;
  itemName: string;
  sku: string;
  categoryKey: string;
  profile: string;
  tier: string;
  ownerWallet: string;
  collectionAddress: string;
  assetAddress: string;
  status: "Minted" | "ReturnedToGame";
  itemStatusInGame: "NftLocked" | "Active";
  inGameLockSynced?: boolean;
  inGameLockLocation?: string;
  inGameLockSlot?: number;
  inGameRestoredLocation?: string;
  inGameRestoredSlot?: number;
  mintTxSignature: string;
  explorerAssetUrl: string;
  explorerMintTxUrl: string;
  feeSplit: MintFeeSplit;
  mintedAtUtc: string;
  returnTxSignature?: string;
  explorerReturnTxUrl?: string;
  returnedAtUtc?: string;
}

export interface DevnetVrClaim {
  walletPubkey: string;
  amountVr: number;
  txSignature: string;
  explorerTxUrl: string;
  claimedAtUtc: string;
}

export interface BridgeLedger {
  network: string;
  updatedAtUtc: string;
  bridges: NftBridgeRecord[];
  vrFaucetClaims: DevnetVrClaim[];
}

export class BridgeHttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

function explorerAddress(addr: string): string {
  return `https://explorer.solana.com/address/${addr}?cluster=devnet`;
}

function explorerTx(sig: string): string {
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}

export function computeMintFeeSplit(tokenomics: TokenomicsConfig): MintFeeSplit {
  const totalVr = tokenomics.fees.nftBridgeMintFlatVr;
  const totalMicro = BigInt(Math.round(totalVr * 1_000_000));
  const burnPct = BigInt(tokenomics.fees.nftBridgeMintSplit.burnPct);
  const burnMicro = (totalMicro * burnPct) / 100n;
  const treasuryMicro = totalMicro - burnMicro;

  return {
    totalVr,
    totalMicroVr: totalMicro.toString(),
    burnVr: Number(burnMicro) / 1_000_000,
    burnMicroVr: burnMicro.toString(),
    treasuryVr: Number(treasuryMicro) / 1_000_000,
    treasuryMicroVr: treasuryMicro.toString(),
  };
}

export function loadBridgeLedger(ledgerPath: string = DEFAULT_LEDGER_PATH): BridgeLedger {
  if (!fs.existsSync(ledgerPath)) {
    return {
      network: "solana-devnet",
      updatedAtUtc: new Date().toISOString(),
      bridges: [],
      vrFaucetClaims: [],
    };
  }
  return JSON.parse(fs.readFileSync(ledgerPath, "utf-8")) as BridgeLedger;
}

export function saveBridgeLedger(
  ledger: BridgeLedger,
  ledgerPath: string = DEFAULT_LEDGER_PATH,
): void {
  fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
  ledger.updatedAtUtc = new Date().toISOString();
  const tmpPath = `${ledgerPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(ledger, null, 2), "utf-8");
  fs.renameSync(tmpPath, ledgerPath);
}

function loadTreasuryKeypair(): Keypair {
  if (!fs.existsSync(TREASURY_KEY_PATH)) {
    throw new BridgeHttpError(
      503,
      "Chave da Treasury Devnet não encontrada. Execute npm run provision:devnet primeiro.",
    );
  }
  const arr = JSON.parse(fs.readFileSync(TREASURY_KEY_PATH, "utf-8")) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(arr));
}

function createUmiWithTreasury(treasury: Keypair) {
  const umi = createUmi(RPC_ENDPOINT).use(mplCore());
  const umiKeypair = umi.eddsa.createKeypairFromSecretKey(treasury.secretKey);
  const umiSigner = createSignerFromKeypair(umi, umiKeypair);
  umi.use(signerIdentity(umiSigner));
  return umi;
}

export function getBridgeSummary(ledgerPath: string = DEFAULT_LEDGER_PATH) {
  const ledger = loadBridgeLedger(ledgerPath);
  let totalBurnVr = 0;
  let totalTreasuryVr = 0;
  let activeMintedCount = 0;
  let returnedCount = 0;

  for (const b of ledger.bridges) {
    totalBurnVr += b.feeSplit.burnVr;
    totalTreasuryVr += b.feeSplit.treasuryVr;
    if (b.status === "Minted") activeMintedCount++;
    else returnedCount++;
  }

  return {
    network: ledger.network,
    updatedAtUtc: ledger.updatedAtUtc,
    stats: {
      totalBridges: ledger.bridges.length,
      activeMintedCount,
      returnedCount,
      totalFeeBurnedVr: Number(totalBurnVr.toFixed(6)),
      totalFeeTreasuryVr: Number(totalTreasuryVr.toFixed(6)),
      devnetVrClaimsCount: ledger.vrFaucetClaims.length,
    },
    bridges: ledger.bridges,
  };
}

export interface LockAndMintRequest {
  accountName: string;
  characterName?: string;
  syncInGameLock?: boolean;
  ownerWallet?: string;
  candidate: NftCandidateInput;
}

function getOpenMuBridgeHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const secret = process.env.FUTUREMU_BRIDGE_SECRET?.trim();
  if (secret) headers["X-Bridge-Secret"] = secret;
  return headers;
}

async function callOpenMuBridgeLock(
  openMuApiUrl: string,
  payload: { accountName: string; characterName: string; itemUuid: string },
): Promise<{ location?: string; slot?: number }> {
  const res = await fetch(`${openMuApiUrl}/api/futuremu/bridge/lock-item`, {
    method: "POST",
    headers: getOpenMuBridgeHeaders(),
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; location?: string; slot?: number };
  if (!res.ok) {
    throw new BridgeHttpError(
      res.status,
      body.error ?? `OpenMU recusou o bloqueio in-game do item (HTTP ${res.status}).`,
      body,
    );
  }
  return body;
}

async function callOpenMuBridgeUnlock(
  openMuApiUrl: string,
  payload: { accountName?: string; characterName?: string; itemUuid: string },
): Promise<{ restoredLocation?: string; restoredSlot?: number }> {
  const res = await fetch(`${openMuApiUrl}/api/futuremu/bridge/unlock-item`, {
    method: "POST",
    headers: getOpenMuBridgeHeaders(),
    body: JSON.stringify(payload),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string; restoredLocation?: string; restoredSlot?: number };
  if (!res.ok) {
    throw new BridgeHttpError(
      res.status,
      body.error ?? `OpenMU recusou a restauracao in-game do item (HTTP ${res.status}).`,
      body,
    );
  }
  return body;
}

export async function lockAndMintFullNft(
  req: LockAndMintRequest,
  ledgerPath: string = DEFAULT_LEDGER_PATH,
  openMuApiUrl?: string,
): Promise<NftBridgeRecord> {
  const accountName = req.accountName?.trim();
  if (!accountName) {
    throw new BridgeHttpError(400, "accountName é obrigatório.");
  }
  if (!req.candidate) {
    throw new BridgeHttpError(400, "candidate é obrigatório.");
  }

  const catalog = loadNftCatalog();
  const decision = evaluateFullNftEligibility(catalog, req.candidate);
  if (!decision.isEligible) {
    throw new BridgeHttpError(400, "Item não elegível para NFT FULL.", decision);
  }

  const ledger = loadBridgeLedger(ledgerPath);
  const existingActive = ledger.bridges.find(
    (b) => b.itemUuid === req.candidate.itemUuid && b.status === "Minted",
  );
  if (existingActive) {
    throw new BridgeHttpError(
      409,
      `Anti-Dupe: itemUuid ${req.candidate.itemUuid} já possui NFT ativo (${existingActive.assetAddress}).`,
      existingActive,
    );
  }

  const deployment = loadDevnetDeployment();
  if (!deployment || deployment.status !== "PROVISIONED" || !deployment.nftCollectionAddress) {
    throw new BridgeHttpError(
      503,
      "Solana Devnet ainda não provisionada. Execute npm run provision:devnet primeiro.",
    );
  }

  const treasury = loadTreasuryKeypair();
  let ownerPubkeyStr = treasury.publicKey.toBase58();
  if (req.ownerWallet?.trim()) {
    try {
      ownerPubkeyStr = new PublicKey(req.ownerWallet.trim()).toBase58();
    } catch {
      throw new BridgeHttpError(400, "ownerWallet não é uma chave pública Solana válida.");
    }
  }

  const tokenomics = loadTokenomics();
  const feeSplit = computeMintFeeSplit(tokenomics);

  const shouldSyncInGame = Boolean(req.characterName?.trim() && req.syncInGameLock !== false && openMuApiUrl);
  let inGameLockInfo: { location?: string; slot?: number } | null = null;
  if (shouldSyncInGame && openMuApiUrl && req.characterName) {
    inGameLockInfo = await callOpenMuBridgeLock(openMuApiUrl, {
      accountName,
      characterName: req.characterName.trim(),
      itemUuid: req.candidate.itemUuid,
    });
  }

  let mintTxSignature: string;
  let assetAddress: string;
  const sku = `${req.candidate.itemGroup}:${req.candidate.itemNumber}`;
  const serialSuffix = ledger.bridges.length + 2;
  const nftName = `${decision.itemName ?? "Future Mu Item"} +${req.candidate.level} FULL #S1-${String(serialSuffix).padStart(4, "0")}`;

  try {
    const umi = createUmiWithTreasury(treasury);
    const collection = await fetchCollectionV1(umi, umiPublicKey(deployment.nftCollectionAddress));
    const assetSigner = generateSigner(umi);

    const mintResult = await create(umi, {
      asset: assetSigner,
      collection,
      owner: umiPublicKey(ownerPubkeyStr),
      name: nftName,
      uri: `https://futuremu.local/metadata/items/${req.candidate.itemUuid}.json`,
      plugins: [
        {
          type: "Attributes",
          attributeList: [
            { key: "project", value: "Future Mu" },
            { key: "season", value: tokenomics.seasonCode },
            { key: "account", value: accountName },
            { key: "item_uuid", value: req.candidate.itemUuid },
            { key: "sku", value: sku },
            { key: "profile", value: decision.qualificationProfile ?? "UNKNOWN" },
            { key: "tier", value: decision.tier ?? "RARE" },
            { key: "origin", value: req.candidate.originSource },
            { key: "anti_p2w", value: "true" },
          ],
        },
      ],
    }).sendAndConfirm(umi);

    mintTxSignature = bs58.encode(mintResult.signature);
    assetAddress = assetSigner.publicKey.toString();
  } catch (err) {
    if (shouldSyncInGame && openMuApiUrl && req.characterName) {
      await callOpenMuBridgeUnlock(openMuApiUrl, {
        accountName,
        characterName: req.characterName.trim(),
        itemUuid: req.candidate.itemUuid,
      }).catch(() => undefined);
    }
    throw err;
  }

  const record: NftBridgeRecord = {
    bridgeId: crypto.randomUUID(),
    accountName,
    characterName: req.characterName?.trim() || undefined,
    itemUuid: req.candidate.itemUuid,
    itemName: nftName,
    sku,
    categoryKey: decision.categoryKey ?? "UNKNOWN",
    profile: decision.qualificationProfile ?? "UNKNOWN",
    tier: decision.tier ?? "RARE",
    ownerWallet: ownerPubkeyStr,
    collectionAddress: deployment.nftCollectionAddress,
    assetAddress,
    status: "Minted",
    itemStatusInGame: "NftLocked",
    inGameLockSynced: shouldSyncInGame,
    inGameLockLocation: inGameLockInfo?.location,
    inGameLockSlot: inGameLockInfo?.slot,
    mintTxSignature,
    explorerAssetUrl: explorerAddress(assetAddress),
    explorerMintTxUrl: explorerTx(mintTxSignature),
    feeSplit,
    mintedAtUtc: new Date().toISOString(),
  };

  ledger.bridges.unshift(record);
  saveBridgeLedger(ledger, ledgerPath);
  return record;
}

export interface ReturnAndUnlockRequest {
  assetAddress?: string;
  itemUuid?: string;
  burnTxSignature?: string;
}

export async function returnAndUnlockFullNft(
  req: ReturnAndUnlockRequest,
  ledgerPath: string = DEFAULT_LEDGER_PATH,
  openMuApiUrl?: string,
): Promise<NftBridgeRecord> {
  if (!req.assetAddress?.trim() && !req.itemUuid?.trim()) {
    throw new BridgeHttpError(400, "Informe assetAddress ou itemUuid para Return & Unlock.");
  }

  const ledger = loadBridgeLedger(ledgerPath);
  const record = ledger.bridges.find((b) =>
    req.assetAddress?.trim()
      ? b.assetAddress === req.assetAddress.trim()
      : b.itemUuid === req.itemUuid?.trim(),
  );

  if (!record) {
    throw new BridgeHttpError(404, "Registro de ponte NFT não encontrado.");
  }
  if (record.status === "ReturnedToGame") {
    throw new BridgeHttpError(
      409,
      `Anti-Dupe: NFT ${record.assetAddress} já foi devolvido ao jogo em ${record.returnedAtUtc}.`,
      record,
    );
  }

  const treasury = loadTreasuryKeypair();
  const treasuryPubkey = treasury.publicKey.toBase58();
  const connection = new Connection(RPC_ENDPOINT, "confirmed");
  const accountInfo = await connection.getAccountInfo(new PublicKey(record.assetAddress));

  let returnTxSignature: string;

  if (accountInfo === null) {
    // Asset já foi queimado on-chain pela carteira do jogador
    if (!req.burnTxSignature?.trim()) {
      throw new BridgeHttpError(
        400,
        "Asset não encontrado on-chain. Informe burnTxSignature da transação de queima para auditoria.",
      );
    }
    returnTxSignature = req.burnTxSignature.trim();
  } else {
    const umi = createUmiWithTreasury(treasury);
    const asset = await fetchAssetV1(umi, umiPublicKey(record.assetAddress));
    if (asset.owner.toString() !== treasuryPubkey) {
      throw new BridgeHttpError(
        400,
        `NFT pertence à carteira ${asset.owner.toString()}. Transfira para a Treasury (${treasuryPubkey}) ou queime na carteira antes de destravar no jogo.`,
      );
    }

    const burnResult = await burnV1(umi, {
      asset: umiPublicKey(record.assetAddress),
      collection: umiPublicKey(record.collectionAddress),
    }).sendAndConfirm(umi);
    returnTxSignature = bs58.encode(burnResult.signature);
  }

  if (record.inGameLockSynced && openMuApiUrl) {
    const unlocked = await callOpenMuBridgeUnlock(openMuApiUrl, {
      accountName: record.accountName,
      characterName: record.characterName,
      itemUuid: record.itemUuid,
    });
    record.inGameRestoredLocation = unlocked.restoredLocation;
    record.inGameRestoredSlot = unlocked.restoredSlot;
  }

  record.status = "ReturnedToGame";
  record.itemStatusInGame = "Active";
  record.returnTxSignature = returnTxSignature;
  record.explorerReturnTxUrl = explorerTx(returnTxSignature);
  record.returnedAtUtc = new Date().toISOString();

  saveBridgeLedger(ledger, ledgerPath);
  return record;
}

export async function claimDevnetTestVr(
  walletPubkey: string,
  ledgerPath: string = DEFAULT_LEDGER_PATH,
): Promise<DevnetVrClaim> {
  const deployment = loadDevnetDeployment();
  if (!deployment || deployment.network !== "solana-devnet" || !deployment.vrTokenMint) {
    throw new BridgeHttpError(
      503,
      "Faucet de teste $VR disponível apenas com Solana Devnet provisionada.",
    );
  }

  let recipient: PublicKey;
  try {
    recipient = new PublicKey(walletPubkey.trim());
  } catch {
    throw new BridgeHttpError(400, "Chave pública Solana inválida.");
  }

  const ledger = loadBridgeLedger(ledgerPath);
  const existing = ledger.vrFaucetClaims.find((c) => c.walletPubkey === recipient.toBase58());
  if (existing) {
    throw new BridgeHttpError(
      409,
      `Carteira ${recipient.toBase58()} já recebeu os 100 $VR de teste na Devnet.`,
      existing,
    );
  }

  const treasury = loadTreasuryKeypair();
  const connection = new Connection(RPC_ENDPOINT, "confirmed");
  const mintPubkey = new PublicKey(deployment.vrTokenMint);

  const sourceAta = await getOrCreateAssociatedTokenAccount(
    connection,
    treasury,
    mintPubkey,
    treasury.publicKey,
  );
  const destAta = await getOrCreateAssociatedTokenAccount(
    connection,
    treasury,
    mintPubkey,
    recipient,
  );

  const amountVr = 100;
  const amountMicro = BigInt(amountVr) * 1_000_000n;
  const txSignature = await transfer(
    connection,
    treasury,
    sourceAta.address,
    destAta.address,
    treasury.publicKey,
    amountMicro,
  );

  const claim: DevnetVrClaim = {
    walletPubkey: recipient.toBase58(),
    amountVr,
    txSignature,
    explorerTxUrl: explorerTx(txSignature),
    claimedAtUtc: new Date().toISOString(),
  };

  ledger.vrFaucetClaims.push(claim);
  saveBridgeLedger(ledger, ledgerPath);
  return claim;
}
