import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { Connection, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import {
  PORT,
  RPC_ENDPOINT,
  flattenCatalogItems,
  loadDevnetDeployment,
  loadNftCatalog,
  loadSupplyCaps,
  loadTokenomics,
} from "./config.js";
import { evaluateFullNftEligibility, type NftCandidateInput } from "./eligibility.js";
import {
  createWalletLinkChallenge,
  verifyEd25519WalletSignature,
  type WalletChallenge,
} from "./walletAuth.js";
import {
  BridgeHttpError,
  DEFAULT_LEDGER_PATH,
  claimDevnetTestVr,
  getBridgeSummary,
  lockAndMintFullNft,
  returnAndUnlockFullNft,
  type LockAndMintRequest,
  type ReturnAndUnlockRequest,
} from "./nftBridgeService.js";
import {
  DEFAULT_MARKET_LEDGER_PATH,
  buyMarketplaceListing,
  createCosmeticOrder,
  createMarketplaceListing,
  getCosmeticsCatalog,
  getMarketplaceSnapshot,
  type BuyListingInput,
  type CosmeticOrderInput,
  type CreateListingInput,
} from "./marketplaceService.js";
import { getPersistenceStatus } from "./postgresSync.js";
import { getLiveSeasonRankings, getSeasonRankings } from "./rankingsService.js";

const OPENMU_LIVE_API_URL = process.env.OPENMU_LIVE_API_URL ?? "http://127.0.0.1:5000";

const pendingChallenges = new Map<string, WalletChallenge>();
const verifiedLinks = new Map<string, { accountName: string; walletPubkey: string; verifiedAtUtc: string }>();

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
  });
  res.end(JSON.stringify(payload, null, 2));
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf-8").trim();
  return (raw ? JSON.parse(raw) : {}) as T;
}

export function createBridgeServer(options?: {
  ledgerPath?: string;
  marketLedgerPath?: string;
  openMuApiUrl?: string;
}): http.Server {
  const ledgerPath = options?.ledgerPath ?? DEFAULT_LEDGER_PATH;
  const marketLedgerPath = options?.marketLedgerPath ?? DEFAULT_MARKET_LEDGER_PATH;
  const openMuApiUrl = options?.openMuApiUrl ?? OPENMU_LIVE_API_URL;
  const connection = new Connection(RPC_ENDPOINT, "confirmed");

  return http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type,Authorization",
      });
      res.end();
      return;
    }

    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
    const pathname = url.pathname;

    try {
      if (req.method === "GET" && pathname === "/health") {
        const deployment = loadDevnetDeployment();
        sendJson(res, 200, {
          service: "future-mu-solana-bridge",
          status: "ok",
          network: "solana-devnet",
          rpcEndpoint: RPC_ENDPOINT,
          deploymentStatus: deployment?.status ?? "NOT_PROVISIONED",
          persistence: getPersistenceStatus(),
          timestampUtc: new Date().toISOString(),
        });
        return;
      }

      if (req.method === "GET" && pathname === "/api/solana/config") {
        const catalog = loadNftCatalog();
        const deployment = loadDevnetDeployment();
        sendJson(res, 200, {
          projectName: catalog.projectName,
          network: catalog.network,
          rpcEndpoint: RPC_ENDPOINT,
          token: catalog.token,
          nftPolicy: catalog.nftPolicy,
          deployment,
        });
        return;
      }

      if (req.method === "GET" && pathname === "/api/solana/tokenomics") {
        sendJson(res, 200, {
          tokenomics: loadTokenomics(),
          supplyCaps: loadSupplyCaps(),
          catalogSummary: {
            categories: loadNftCatalog().eligibleCategories.length,
            totalFullSkus: flattenCatalogItems(loadNftCatalog()).length,
          },
          deployment: loadDevnetDeployment(),
        });
        return;
      }

      if (req.method === "POST" && pathname === "/api/solana/wallet/challenge") {
        const body = await readJsonBody<{ accountName?: string; walletPubkey?: string }>(req);
        if (!body.accountName?.trim() || !body.walletPubkey?.trim()) {
          sendJson(res, 400, { error: "accountName e walletPubkey são obrigatórios." });
          return;
        }
        const challenge = createWalletLinkChallenge(body.accountName.trim(), body.walletPubkey.trim());
        pendingChallenges.set(challenge.nonce, challenge);
        sendJson(res, 200, challenge);
        return;
      }

      if (req.method === "POST" && pathname === "/api/solana/wallet/verify") {
        const body = await readJsonBody<{
          nonce?: string;
          walletPubkey?: string;
          signature?: string;
        }>(req);

        if (!body.nonce || !body.walletPubkey || !body.signature) {
          sendJson(res, 400, { error: "nonce, walletPubkey e signature (base58) são obrigatórios." });
          return;
        }

        const challenge = pendingChallenges.get(body.nonce);
        if (!challenge) {
          sendJson(res, 404, { error: "Challenge não encontrado ou já utilizado." });
          return;
        }
        if (Date.now() > Date.parse(challenge.expiresAtUtc)) {
          pendingChallenges.delete(body.nonce);
          sendJson(res, 400, { error: "Challenge expirado. Solicite um novo." });
          return;
        }
        if (challenge.walletPubkey !== body.walletPubkey) {
          sendJson(res, 400, { error: "Carteira diferente da informada no challenge." });
          return;
        }

        const valid = verifyEd25519WalletSignature(body.walletPubkey, challenge.message, body.signature);
        if (!valid) {
          sendJson(res, 401, { error: "Assinatura Ed25519 inválida." });
          return;
        }

        pendingChallenges.delete(body.nonce);
        const link = {
          accountName: challenge.accountName,
          walletPubkey: challenge.walletPubkey,
          verifiedAtUtc: new Date().toISOString(),
        };
        verifiedLinks.set(challenge.accountName.toLowerCase(), link);
        sendJson(res, 200, { verified: true, link });
        return;
      }

      if (req.method === "GET" && pathname.startsWith("/api/solana/vr/balance/")) {
        const pubkeyStr = decodeURIComponent(pathname.slice("/api/solana/vr/balance/".length));
        let ownerPubkey: PublicKey;
        try {
          ownerPubkey = new PublicKey(pubkeyStr);
        } catch {
          sendJson(res, 400, { error: "Chave pública Solana inválida." });
          return;
        }

        const deployment = loadDevnetDeployment();
        const solLamports = await connection.getBalance(ownerPubkey);
        let vrUiAmount = 0;
        let vrRawAmount = "0";

        if (deployment?.vrTokenMint) {
          try {
            const mintPubkey = new PublicKey(deployment.vrTokenMint);
            const ata = getAssociatedTokenAddressSync(mintPubkey, ownerPubkey);
            const tokenBal = await connection.getTokenAccountBalance(ata);
            vrUiAmount = tokenBal.value.uiAmount ?? 0;
            vrRawAmount = tokenBal.value.amount;
          } catch {
            // Conta ATA ainda não existe -> saldo 0 $VR
          }
        }

        sendJson(res, 200, {
          walletPubkey: ownerPubkey.toBase58(),
          network: "solana-devnet",
          solBalance: solLamports / 1e9,
          vrTokenMint: deployment?.vrTokenMint ?? null,
          vrBalance: vrUiAmount,
          vrRawAmount,
        });
        return;
      }

      if (req.method === "POST" && pathname === "/api/solana/nft/check-eligibility") {
        const candidate = await readJsonBody<NftCandidateInput>(req);
        const catalog = loadNftCatalog();
        const decision = evaluateFullNftEligibility(catalog, candidate);
        sendJson(res, 200, decision);
        return;
      }

      if (req.method === "GET" && pathname === "/api/solana/nft/bridges") {
        sendJson(res, 200, getBridgeSummary(ledgerPath));
        return;
      }

      if (req.method === "POST" && pathname === "/api/solana/nft/lock-and-mint") {
        const body = await readJsonBody<LockAndMintRequest>(req);
        const record = await lockAndMintFullNft(body, ledgerPath, openMuApiUrl);
        sendJson(res, 201, { status: "Minted", record });
        return;
      }

      if (req.method === "POST" && pathname === "/api/solana/nft/return-and-unlock") {
        const body = await readJsonBody<ReturnAndUnlockRequest>(req);
        const record = await returnAndUnlockFullNft(body, ledgerPath, openMuApiUrl);
        sendJson(res, 200, { status: "ReturnedToGame", record });
        return;
      }

      if (req.method === "GET" && pathname === "/api/solana/custody") {
        try {
          const upstream = await fetch(`${openMuApiUrl}/api/futuremu/bridge/custody`);
          const data = await upstream.json();
          sendJson(res, upstream.status, data);
        } catch (err) {
          sendJson(res, 503, { error: `OpenMU offline em ${openMuApiUrl}`, details: String(err) });
        }
        return;
      }

      if (req.method === "POST" && pathname === "/api/solana/vr/devnet-faucet") {
        const body = await readJsonBody<{ walletPubkey?: string }>(req);
        if (!body.walletPubkey?.trim()) {
          sendJson(res, 400, { error: "walletPubkey é obrigatório." });
          return;
        }
        const claim = await claimDevnetTestVr(body.walletPubkey, ledgerPath);
        sendJson(res, 201, { claimed: true, claim });
        return;
      }

      if (req.method === "GET" && pathname === "/api/solana/marketplace/listings") {
        sendJson(res, 200, getMarketplaceSnapshot(marketLedgerPath));
        return;
      }

      if (req.method === "POST" && pathname === "/api/solana/marketplace/listings") {
        const body = await readJsonBody<CreateListingInput>(req);
        const listing = createMarketplaceListing(body, marketLedgerPath);
        sendJson(res, 201, { listing });
        return;
      }

      if (req.method === "POST" && pathname === "/api/solana/marketplace/buy") {
        const body = await readJsonBody<BuyListingInput>(req);
        const listing = buyMarketplaceListing(body, marketLedgerPath);
        sendJson(res, 200, { sold: true, listing });
        return;
      }

      if (req.method === "GET" && pathname === "/api/solana/cosmetics") {
        sendJson(res, 200, getCosmeticsCatalog(marketLedgerPath));
        return;
      }

      if (req.method === "POST" && pathname === "/api/solana/cosmetics/order") {
        const body = await readJsonBody<CosmeticOrderInput>(req);
        const order = createCosmeticOrder(body, marketLedgerPath);
        sendJson(res, 201, { ordered: true, order });
        return;
      }

      if (req.method === "GET" && pathname === "/api/solana/rankings") {
        sendJson(res, 200, await getLiveSeasonRankings(marketLedgerPath, openMuApiUrl));
        return;
      }

      if (req.method === "GET" && pathname === "/api/solana/live-economy") {
        try {
          const upstream = await fetch(`${openMuApiUrl}/api/futuremu/economy`);
          if (!upstream.ok) {
            sendJson(res, 502, { error: `OpenMU economy API retornou HTTP ${upstream.status}` });
            return;
          }
          sendJson(res, 200, await upstream.json());
        } catch (err) {
          sendJson(res, 503, { error: `OpenMU offline em ${openMuApiUrl}`, details: String(err) });
        }
        return;
      }

      if (req.method === "GET" && pathname.startsWith("/api/solana/character/") && pathname.endsWith("/full-items")) {
        const charName = decodeURIComponent(
          pathname.slice("/api/solana/character/".length, pathname.length - "/full-items".length),
        );
        try {
          const upstream = await fetch(`${openMuApiUrl}/api/futuremu/character/${encodeURIComponent(charName)}/full-items`);
          const data = await upstream.json();
          sendJson(res, upstream.status, data);
        } catch (err) {
          sendJson(res, 503, { error: `OpenMU offline em ${openMuApiUrl}`, details: String(err) });
        }
        return;
      }

      sendJson(res, 404, { error: "Rota não encontrada." });
    } catch (err) {
      if (err instanceof BridgeHttpError) {
        sendJson(res, err.statusCode, { error: err.message, details: err.details });
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      sendJson(res, 500, { error: msg });
    }
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"))) {
  const server = createBridgeServer();
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Future Mu SolanaBridge ouvindo em http://127.0.0.1:${PORT} (RPC=${RPC_ENDPOINT})`);
  });
}
