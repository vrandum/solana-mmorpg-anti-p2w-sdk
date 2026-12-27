"use client";

import { useEffect, useState } from "react";

interface FeeSplit {
  grossVr: number;
  sellerNetVr: number;
  totalFeeVr: number;
  treasuryVr: number;
  validatorsVr: number;
  eventsPrizePoolVr: number;
  burnVr: number;
}

interface VrListing {
  listingId: string;
  sellerAccount: string;
  sku: string;
  itemName: string;
  tier: string;
  priceVr: number;
  status: "Open" | "Sold" | "Cancelled";
  buyerAccount?: string;
  feeSplit?: FeeSplit;
}

interface MarketSnapshot {
  stats: {
    openCount: number;
    soldCount: number;
    volumeVr: number;
    treasuryVr: number;
    validatorsVr: number;
    eventsPrizePoolVr: number;
    burnVr: number;
  };
  listings: VrListing[];
}

const BRIDGE_BASE = process.env.NEXT_PUBLIC_SOLANA_BRIDGE_URL ?? "http://127.0.0.1:8095";

export function MarketplaceVrPanel() {
  const [snapshot, setSnapshot] = useState<MarketSnapshot | null>(null);
  const [sellerAccount, setSellerAccount] = useState("test0");
  const [buyerAccount, setBuyerAccount] = useState("player_buyer");
  const [itemGroup, setItemGroup] = useState(12);
  const [itemNumber, setItemNumber] = useState(36);
  const [priceVr, setPriceVr] = useState(1000);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/marketplace/listings`);
      if (res.ok) setSnapshot((await res.json()) as MarketSnapshot);
    } catch {
      // SolanaBridge offline
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleCreateListing() {
    setBusy(true);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/marketplace/listings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sellerAccount, itemGroup, itemNumber, priceVr }),
      });
      const data = (await res.json()) as { listing?: VrListing; error?: string };
      if (res.ok && data.listing) {
        setNotice(`Anúncio ${data.listing.listingId} criado: ${data.listing.itemName} por ${data.listing.priceVr} $VR.`);
        await refresh();
      } else {
        setNotice(`Anúncio rejeitado: ${data.error ?? res.status}`);
      }
    } catch (err) {
      setNotice(`Erro de conexão com SolanaBridge: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleBuy(listingId: string) {
    setBusy(true);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/marketplace/buy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId, buyerAccount }),
      });
      const data = (await res.json()) as { listing?: VrListing; error?: string };
      if (res.ok && data.listing?.feeSplit) {
        const f = data.listing.feeSplit;
        setNotice(
          `Compra P2P liquidada! Vendedor: ${f.sellerNetVr} $VR · Taxa 5% (${f.totalFeeVr} $VR) -> Tesouro ${f.treasuryVr} · Validadores ${f.validatorsVr} · Eventos ${f.eventsPrizePoolVr} · Burn ${f.burnVr}.`,
        );
        await refresh();
      } else {
        setNotice(`Compra recusada: ${data.error ?? res.status}`);
      }
    } catch (err) {
      setNotice(`Erro na compra: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: "2rem", background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: "1.25rem" }}>
      <h2 style={{ marginTop: 0, fontSize: "1.25rem", color: "#38bdf8" }}>
        Marketplace P2P em $VR (Taxa 5% → 30% Tesouro · 30% Validadores · 25% Eventos · 15% Burn)
      </h2>

      {snapshot && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "1.2rem", fontSize: "0.86rem", color: "#cbd5e1", marginBottom: "1rem" }}>
          <span>Abertos: <strong>{snapshot.stats.openCount}</strong></span>
          <span>Vendidos: <strong style={{ color: "#4ade80" }}>{snapshot.stats.soldCount}</strong></span>
          <span>Volume: <strong style={{ color: "#f59e0b" }}>{snapshot.stats.volumeVr} $VR</strong></span>
          <span>Tesouro (30%): <strong>{snapshot.stats.treasuryVr} $VR</strong></span>
          <span>Validadores (30%): <strong>{snapshot.stats.validatorsVr} $VR</strong></span>
          <span>Eventos (25%): <strong>{snapshot.stats.eventsPrizePoolVr} $VR</strong></span>
          <span>Burn (15%): <strong style={{ color: "#f87171" }}>{snapshot.stats.burnVr} $VR</strong></span>
        </div>
      )}

      <div style={{ display: "grid", gap: "0.65rem", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", marginBottom: "0.85rem", fontSize: "0.84rem" }}>
        <label>Vendedor <input value={sellerAccount} onChange={(e) => setSellerAccount(e.target.value)} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
        <label>Comprador Teste <input value={buyerAccount} onChange={(e) => setBuyerAccount(e.target.value)} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
        <label>Grupo FULL <input type="number" value={itemGroup} onChange={(e) => setItemGroup(Number(e.target.value))} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
        <label>Número FULL <input type="number" value={itemNumber} onChange={(e) => setItemNumber(Number(e.target.value))} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
        <label>Preço ($VR) <input type="number" value={priceVr} onChange={(e) => setPriceVr(Number(e.target.value))} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
      </div>

      <button
        type="button"
        onClick={() => void handleCreateListing()}
        disabled={busy}
        style={{ background: "#2563eb", color: "#fff", border: 0, borderRadius: 8, padding: "0.55rem 1rem", fontWeight: 700, cursor: "pointer", marginBottom: "0.85rem" }}
      >
        Anunciar Item FULL no Marketplace P2P
      </button>

      {notice && (
        <div style={{ background: "#0b0f17", border: "1px solid #1e293b", borderRadius: 8, padding: "0.65rem 0.85rem", fontSize: "0.85rem", color: "#fde68a", marginBottom: "0.9rem" }}>
          {notice}
        </div>
      )}

      <div style={{ display: "grid", gap: "0.75rem" }}>
        {(snapshot?.listings ?? []).map((l) => (
          <div key={l.listingId} style={{ background: "#0b0f17", border: "1px solid #1e293b", borderRadius: 10, padding: "0.9rem", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
            <div>
              <div style={{ fontWeight: 700 }}>
                {l.itemName} <span style={{ color: "#94a3b8", fontSize: "0.82rem" }}>({l.sku} · {l.tier})</span>
              </div>
              <div style={{ fontSize: "0.8rem", color: "#94a3b8" }}>
                ID: {l.listingId} · Vendedor: {l.sellerAccount}
                {l.buyerAccount ? ` · Comprador: ${l.buyerAccount}` : ""}
              </div>
              {l.feeSplit && (
                <div style={{ fontSize: "0.78rem", color: "#86efac", marginTop: "0.2rem" }}>
                  Split 5%: Tesouro {l.feeSplit.treasuryVr} · Validadores {l.feeSplit.validatorsVr} · Eventos {l.feeSplit.eventsPrizePoolVr} · Burn {l.feeSplit.burnVr} $VR
                </div>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <strong style={{ color: "#f59e0b", fontSize: "1.05rem" }}>{l.priceVr.toLocaleString("pt-BR")} $VR</strong>
              {l.status === "Open" ? (
                <button
                  type="button"
                  onClick={() => void handleBuy(l.listingId)}
                  disabled={busy}
                  style={{ background: "#059669", color: "#fff", border: 0, borderRadius: 8, padding: "0.45rem 0.9rem", fontWeight: 700, cursor: "pointer" }}
                >
                  Comprar P2P
                </button>
              ) : (
                <span style={{ color: "#4ade80", fontWeight: 700, fontSize: "0.84rem" }}>VENDIDO</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
