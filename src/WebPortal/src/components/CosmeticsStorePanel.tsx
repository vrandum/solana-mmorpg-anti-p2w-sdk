"use client";

import { useEffect, useState } from "react";

interface CosmeticSpec {
  sku: string;
  name: string;
  category: string;
  priceBrlCents: number;
  basePriceVr: number;
  discountedPriceVr: number;
  vrDiscountPct: number;
  combatImpact: 0;
}

interface CosmeticOrder {
  orderId: string;
  accountName: string;
  sku: string;
  itemName: string;
  paymentMethod: "VR" | "PIX";
  chargedVr: number | null;
  chargedBrlCents: number | null;
  discountAppliedPct: number;
  createdAtUtc: string;
}

const BRIDGE_BASE = process.env.NEXT_PUBLIC_SOLANA_BRIDGE_URL ?? "http://127.0.0.1:8095";

const FALLBACK_ITEMS: CosmeticSpec[] = [
  { sku: "TITLE_FOUNDER_S1", name: "Título Visual: Fundador da Temporada 1", category: "Title", priceBrlCents: 1990, basePriceVr: 200, discountedPriceVr: 180, vrDiscountPct: 10, combatImpact: 0 },
  { sku: "AURA_LORENCIA_EMBER", name: "Aura de Cidade: Brasas de Lorencia (Somente Safe Zone)", category: "SafeZoneAura", priceBrlCents: 2990, basePriceVr: 300, discountedPriceVr: 270, vrDiscountPct: 10, combatImpact: 0 },
  { sku: "TELEPORT_ARCANE_RING", name: "Efeito Visual de Teleporte: Círculo Arcano", category: "TeleportEffect", priceBrlCents: 2490, basePriceVr: 250, discountedPriceVr: 225, vrDiscountPct: 10, combatImpact: 0 },
  { sku: "CHAT_BADGE_PATRON", name: "Emblema de Chat: Apoiador do Servidor", category: "ChatBadge", priceBrlCents: 1490, basePriceVr: 150, discountedPriceVr: 135, vrDiscountPct: 10, combatImpact: 0 },
  { sku: "PET_VISUAL_PIXIE_SAFEZONE", name: "Mascote Visual de Cidade: Pixie Astral (0% Stats)", category: "SafeZonePet", priceBrlCents: 3490, basePriceVr: 350, discountedPriceVr: 315, vrDiscountPct: 10, combatImpact: 0 },
  { sku: "HUD_THEME_SOLANA_OBSIDIAN", name: "Tema de Interface: Obsidian Future Mu", category: "UiTheme", priceBrlCents: 1990, basePriceVr: 200, discountedPriceVr: 180, vrDiscountPct: 10, combatImpact: 0 },
];

export function CosmeticsStorePanel() {
  const [items, setItems] = useState<CosmeticSpec[]>(FALLBACK_ITEMS);
  const [orders, setOrders] = useState<CosmeticOrder[]>([]);
  const [accountName, setAccountName] = useState("test0");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/cosmetics`);
      if (res.ok) {
        const data = (await res.json()) as { items: CosmeticSpec[]; recentOrders: CosmeticOrder[] };
        setItems(data.items);
        setOrders(data.recentOrders);
      }
    } catch {
      // fallback estático permanece
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleOrder(sku: string, paymentMethod: "VR" | "PIX") {
    setBusy(true);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/cosmetics/order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountName, sku, paymentMethod }),
      });
      const data = (await res.json()) as { order?: CosmeticOrder; error?: string };
      if (res.ok && data.order) {
        const priceLabel =
          data.order.paymentMethod === "VR"
            ? `${data.order.chargedVr} $VR (-${data.order.discountAppliedPct}%)`
            : `R$ ${((data.order.chargedBrlCents ?? 0) / 100).toFixed(2).replace(".", ",")} via Pix`;
        setNotice(`Pedido cosmético ${data.order.orderId} confirmado para '${data.order.accountName}': ${data.order.itemName} (${priceLabel} · 0% impacto em combate).`);
        await refresh();
      } else {
        setNotice(`Pedido recusado: ${data.error ?? res.status}`);
      }
    } catch (err) {
      setNotice(`Erro ao registrar pedido: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap", marginBottom: "1rem" }}>
        <label style={{ fontSize: "0.88rem", color: "#cbd5e1" }}>
          Conta no Future Mu:{" "}
          <input
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            style={{ background: "#111827", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem 0.65rem" }}
          />
        </label>
        <span style={{ fontSize: "0.84rem", color: "#38bdf8" }}>
          Pagando com <strong>$VR</strong> você recebe <strong>10% de desconto</strong> automático.
        </span>
      </div>

      {notice && (
        <div style={{ background: "#111827", border: "1px solid #16a34a", borderRadius: 8, padding: "0.7rem 0.9rem", fontSize: "0.86rem", color: "#86efac", marginBottom: "1rem" }}>
          {notice}
        </div>
      )}

      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        {items.map((item) => (
          <div key={item.sku} style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1.1rem", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "0.9rem" }}>
            <div>
              <div style={{ fontSize: "0.75rem", color: "#38bdf8", fontWeight: 700 }}>{item.category} · {item.sku}</div>
              <h2 style={{ fontSize: "1.05rem", margin: "0.4rem 0 0.55rem" }}>{item.name}</h2>
              <div style={{ fontSize: "0.82rem", color: "#4ade80" }}>Impacto em combate: 0% (Estritamente visual · Anti-P2W)</div>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.65rem" }}>
                <span style={{ fontSize: "0.95rem", color: "#cbd5e1" }}>
                  Pix: <strong>R$ {(item.priceBrlCents / 100).toFixed(2).replace(".", ",")}</strong>
                </span>
                <span style={{ fontSize: "0.95rem", color: "#f59e0b" }}>
                  <s style={{ color: "#64748b", fontSize: "0.8rem", marginRight: 5 }}>{item.basePriceVr}</s>
                  <strong>{item.discountedPriceVr} $VR (-10%)</strong>
                </span>
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleOrder(item.sku, "VR")}
                  style={{ flex: 1, background: "#d97706", color: "#fff", border: 0, borderRadius: 6, padding: "0.45rem 0.6rem", fontWeight: 700, fontSize: "0.82rem", cursor: "pointer" }}
                >
                  Comprar em $VR (-10%)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleOrder(item.sku, "PIX")}
                  style={{ flex: 1, background: "#1d4ed8", color: "#fff", border: 0, borderRadius: 6, padding: "0.45rem 0.6rem", fontWeight: 700, fontSize: "0.82rem", cursor: "pointer" }}
                >
                  Pix Instantâneo
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {orders.length > 0 && (
        <div style={{ marginTop: "1.5rem", background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem" }}>
          <h3 style={{ marginTop: 0, fontSize: "1rem" }}>Pedidos Cosméticos Auditados (Devnet)</h3>
          <div style={{ display: "grid", gap: "0.5rem", fontSize: "0.83rem" }}>
            {orders.map((o) => (
              <div key={o.orderId} style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", color: "#cbd5e1", borderBottom: "1px solid #1f2937", paddingBottom: "0.4rem" }}>
                <span><strong>{o.orderId}</strong> · {o.accountName} · {o.itemName}</span>
                <span style={{ color: "#4ade80" }}>
                  {o.paymentMethod === "VR" ? `${o.chargedVr} $VR (-${o.discountAppliedPct}%)` : `Pix R$ ${((o.chargedBrlCents ?? 0) / 100).toFixed(2).replace(".", ",")}`} · 0% Stats
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
