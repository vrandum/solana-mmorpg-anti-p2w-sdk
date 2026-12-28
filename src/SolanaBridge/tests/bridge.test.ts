import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { flattenCatalogItems, loadNftCatalog, loadTokenomics } from "../src/config.js";
import { evaluateFullNftEligibility } from "../src/eligibility.js";
import { computeMintFeeSplit } from "../src/nftBridgeService.js";
import { computeCosmeticVrPrice, computeMarketplaceFeeSplit } from "../src/marketplaceService.js";
import { createWalletLinkChallenge, verifyEd25519WalletSignature } from "../src/walletAuth.js";
import { createBridgeServer } from "../src/server.js";

describe("Future Mu SolanaBridge", () => {
  it("carrega tokenomics-vr.json e nft-full-catalog.json consistentes", () => {
    const tokenomics = loadTokenomics();
    const catalog = loadNftCatalog();
    assert.equal(tokenomics.token.symbol, "VR");
    assert.equal(tokenomics.token.fixedMaxSupply, 100_000_000);
    assert.equal(tokenomics.token.monsterDropEmission, 0);
    const totalSkus = flattenCatalogItems(catalog).length;
    assert.equal(totalSkus, 115);
  });

  it("valida assinatura Ed25519 real e rejeita assinatura adulterada", () => {
    const kp = nacl.sign.keyPair();
    const pubkey = bs58.encode(kp.publicKey);
    const challenge = createWalletLinkChallenge("player_vr", pubkey);
    const msgBytes = new TextEncoder().encode(challenge.message);
    const sig = bs58.encode(nacl.sign.detached(msgBytes, kp.secretKey));

    assert.equal(verifyEd25519WalletSignature(pubkey, challenge.message, sig), true);
    assert.equal(verifyEd25519WalletSignature(pubkey, challenge.message + "!", sig), false);
  });

  it("aceita item FULL e bloqueia item parcial/online/WebShop", () => {
    const catalog = loadNftCatalog();
    const ok = evaluateFullNftEligibility(catalog, {
      itemUuid: "11111111-2222-3333-4444-555555555555",
      itemGroup: 12,
      itemNumber: 36,
      level: 15,
      lifeOption: 28,
      hasLuck: true,
      supportsSkill: false,
      hasSkill: false,
      excellentOptionCount: 4,
      hasOption380: false,
      socketCount: 0,
      originSource: "ChaosMachine",
      status: "Active",
      isAccountOffline: true,
    });
    assert.equal(ok.isEligible, true);
    assert.equal(ok.tier, "MYTHIC");

    const partial = evaluateFullNftEligibility(catalog, {
      itemUuid: "11111111-2222-3333-4444-555555555555",
      itemGroup: 0,
      itemNumber: 22,
      level: 13,
      lifeOption: 28,
      hasLuck: true,
      supportsSkill: true,
      hasSkill: true,
      excellentOptionCount: 6,
      hasOption380: true,
      socketCount: 0,
      originSource: "BossDrop",
      status: "Active",
      isAccountOffline: true,
    });
    assert.equal(partial.isEligible, false);
  });

  it("responde /health e /api/solana/tokenomics via HTTP", async () => {
    const server = createBridgeServer();
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");

    try {
      const healthRes = await fetch(`http://127.0.0.1:${addr.port}/health`);
      assert.equal(healthRes.status, 200);
      const health = (await healthRes.json()) as { status: string; network: string };
      assert.equal(health.status, "ok");
      assert.equal(health.network, "solana-devnet");

      const tokRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/tokenomics`);
      assert.equal(tokRes.status, 200);
      const tok = (await tokRes.json()) as { catalogSummary: { totalFullSkus: number } };
      assert.equal(tok.catalogSummary.totalFullSkus, 115);
    } finally {
      server.close();
    }
  });

  it("conserva micro-VR exato no split de taxa de mint e protege rotas da ponte", async () => {
    const split = computeMintFeeSplit(loadTokenomics());
    assert.equal(split.totalVr, 25);
    assert.equal(BigInt(split.burnMicroVr) + BigInt(split.treasuryMicroVr), BigInt(split.totalMicroVr));
    assert.equal(split.burnVr, 12.5);
    assert.equal(split.treasuryVr, 12.5);

    const tmpLedger = path.join(os.tmpdir(), `futuremu-bridge-test-${Date.now()}.json`);
    const server = createBridgeServer({ ledgerPath: tmpLedger });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");

    try {
      const listRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/nft/bridges`);
      assert.equal(listRes.status, 200);
      const listJson = (await listRes.json()) as { stats: { totalBridges: number } };
      assert.equal(listJson.stats.totalBridges, 0);

      // Rejeita item comum (Kris 0:0) antes de tocar na blockchain
      const badMintRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/nft/lock-and-mint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountName: "test0",
          candidate: {
            itemUuid: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
            itemGroup: 0,
            itemNumber: 0,
            level: 15,
            lifeOption: 28,
            hasLuck: true,
            supportsSkill: true,
            hasSkill: true,
            excellentOptionCount: 6,
            hasOption380: false,
            socketCount: 0,
            originSource: "BossDrop",
            status: "Active",
            isAccountOffline: true,
          },
        }),
      });
      assert.equal(badMintRes.status, 400);

      // Rejeita return de asset inexistente
      const notFoundRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/nft/return-and-unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetAddress: "Inexistente1111111111111111111111111111111" }),
      });
      assert.equal(notFoundRes.status, 404);
    } finally {
      server.close();
      if (fs.existsSync(tmpLedger)) fs.unlinkSync(tmpLedger);
    }
  });

  it("liquida Marketplace P2P com split exato 30/30/25/15 e Loja 100% Cosmética com -10% em $VR", async () => {
    const tokenomics = loadTokenomics();
    const split = computeMarketplaceFeeSplit(1000, tokenomics);
    assert.equal(split.sellerNetVr, 950);
    assert.equal(split.totalFeeVr, 50);
    assert.equal(split.treasuryVr, 15);
    assert.equal(split.validatorsVr, 15);
    assert.equal(split.eventsPrizePoolVr, 12.5);
    assert.equal(split.burnVr, 7.5);
    assert.equal(
      BigInt(split.sellerNetMicroVr) +
        BigInt(split.treasuryMicroVr) +
        BigInt(split.validatorsMicroVr) +
        BigInt(split.eventsPrizePoolMicroVr) +
        BigInt(split.burnMicroVr),
      BigInt(split.grossMicroVr),
    );
    assert.equal(computeCosmeticVrPrice(200, tokenomics), 180);

    const tmpBridge = path.join(os.tmpdir(), `futuremu-bridge-mkt-${Date.now()}.json`);
    const tmpMarket = path.join(os.tmpdir(), `futuremu-market-${Date.now()}.json`);
    const server = createBridgeServer({ ledgerPath: tmpBridge, marketLedgerPath: tmpMarket });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");

    try {
      // Criar anúncio FULL (Wing of Storm 12:36)
      const createRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/marketplace/listings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sellerAccount: "seller_a", itemGroup: 12, itemNumber: 36, priceVr: 1000 }),
      });
      assert.equal(createRes.status, 201);
      const created = (await createRes.json()) as { listing: { listingId: string } };

      // Bloquear auto-compra (wash trading)
      const selfBuy = await fetch(`http://127.0.0.1:${addr.port}/api/solana/marketplace/buy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: created.listing.listingId, buyerAccount: "seller_a" }),
      });
      assert.equal(selfBuy.status, 400);

      // Comprar P2P válido
      const buyRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/marketplace/buy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: created.listing.listingId, buyerAccount: "buyer_b" }),
      });
      assert.equal(buyRes.status, 200);

      // Bloquear compra duplicada
      const dupBuy = await fetch(`http://127.0.0.1:${addr.port}/api/solana/marketplace/buy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: created.listing.listingId, buyerAccount: "buyer_c" }),
      });
      assert.equal(dupBuy.status, 409);

      // Cosméticos 100% Anti-P2W com -10% em $VR
      const cosRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/cosmetics`);
      assert.equal(cosRes.status, 200);
      const cosData = (await cosRes.json()) as { items: Array<{ combatImpact: number }> };
      assert.ok(cosData.items.length >= 4);
      assert.ok(cosData.items.every((i) => i.combatImpact === 0));

      const orderRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/cosmetics/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountName: "buyer_b", sku: "TITLE_FOUNDER_S1", paymentMethod: "VR" }),
      });
      assert.equal(orderRes.status, 201);
      const orderJson = (await orderRes.json()) as { order: { chargedVr: number; combatImpact: number } };
      assert.equal(orderJson.order.chargedVr, 180);
      assert.equal(orderJson.order.combatImpact, 0);

      // Rankings premiados (Resets, PK, Farm) integrados ao fundo de eventos
      const rankRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/rankings`);
      assert.equal(rankRes.status, 200);
      const rankJson = (await rankRes.json()) as {
        fundingSource: { marketplaceEventsShareVr: number; totalWeeklyPrizePoolVr: number };
        categories: {
          resets: { entries: Array<{ rank: number; estimatedRewardVr: number }> };
          pk: { entries: Array<{ rank: number; estimatedRewardVr: number }> };
          farm: { entries: Array<{ rank: number; estimatedRewardVr: number }> };
        };
      };
      assert.equal(rankJson.fundingSource.marketplaceEventsShareVr, 12.5);
      assert.equal(rankJson.categories.resets.entries.length, 10);
      assert.equal(rankJson.categories.pk.entries.length, 10);
      assert.equal(rankJson.categories.farm.entries.length, 10);
      assert.ok(rankJson.categories.resets.entries[0].estimatedRewardVr > 0);
    } finally {
      server.close();
      if (fs.existsSync(tmpBridge)) fs.unlinkSync(tmpBridge);
      if (fs.existsSync(tmpMarket)) fs.unlinkSync(tmpMarket);
    }
  });

  it("propaga lock-item anti-dupe (409 se conta online) e proxy /api/solana/custody do OpenMU", async () => {
    const http = await import("node:http");
    let lockCalls = 0;
    const mockOpenMu = http.createServer((req, res) => {
      if (req.method === "GET" && req.url === "/api/futuremu/bridge/custody") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ lockedCount: 1, unlockedCount: 0, records: [] }));
        return;
      }
      if (req.method === "POST" && req.url === "/api/futuremu/bridge/lock-item") {
        lockCalls++;
        res.writeHead(409, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Conta online: deslogue do jogo antes de bloquear o item." }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => mockOpenMu.listen(0, "127.0.0.1", resolve));
    const mockAddr = mockOpenMu.address();
    assert.ok(mockAddr && typeof mockAddr === "object");

    const tmpLedger = path.join(os.tmpdir(), `futuremu-bridge-custody-${Date.now()}.json`);
    const server = createBridgeServer({
      ledgerPath: tmpLedger,
      openMuApiUrl: `http://127.0.0.1:${mockAddr.port}`,
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");

    try {
      const custodyRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/custody`);
      assert.equal(custodyRes.status, 200);
      const custodyJson = (await custodyRes.json()) as { lockedCount: number };
      assert.equal(custodyJson.lockedCount, 1);

      const onlineLockRes = await fetch(`http://127.0.0.1:${addr.port}/api/solana/nft/lock-and-mint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountName: "test0",
          characterName: "test0Dl",
          syncInGameLock: true,
          candidate: {
            itemUuid: "22222222-3333-4444-5555-666666666666",
            itemGroup: 12,
            itemNumber: 36,
            level: 15,
            lifeOption: 28,
            hasLuck: true,
            supportsSkill: false,
            hasSkill: false,
            excellentOptionCount: 4,
            hasOption380: false,
            socketCount: 0,
            originSource: "ChaosMachine",
            status: "Active",
            isAccountOffline: true,
          },
        }),
      });
      assert.equal(onlineLockRes.status, 409);
      assert.equal(lockCalls, 1);
    } finally {
      server.close();
      mockOpenMu.close();
      if (fs.existsSync(tmpLedger)) fs.unlinkSync(tmpLedger);
    }
  });
});
