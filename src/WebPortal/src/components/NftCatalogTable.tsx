"use client";

import { useMemo, useState } from "react";
import type { FlattenedNftSku } from "@/lib/phase9Data";

const TIER_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  MYTHIC: { bg: "#3b0764", border: "#a855f7", text: "#e9d5ff" },
  LEGENDARY: { bg: "#451a03", border: "#f59e0b", text: "#fde68a" },
  EPIC: { bg: "#172554", border: "#3b82f6", text: "#bfdbfe" },
  RARE: { bg: "#052e16", border: "#22c55e", text: "#bbf7d0" },
};

export function NftCatalogTable({
  skus,
  categories,
}: {
  skus: FlattenedNftSku[];
  categories: Array<{ categoryKey: string; displayName: string; tier: string; count: number }>;
}) {
  const [query, setQuery] = useState("");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skus.filter((item) => {
      if (tierFilter !== "ALL" && item.tier !== tierFilter) return false;
      if (categoryFilter !== "ALL" && item.categoryKey !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.includes(q) ||
        item.classes.join(" ").toLowerCase().includes(q) ||
        item.categoryDisplayName.toLowerCase().includes(q)
      );
    });
  }, [skus, query, tierFilter, categoryFilter]);

  return (
    <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: "1.2rem" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem", alignItems: "center" }}>
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar item, classe (DK, Elf, DL...) ou ID (12:36)..."
          style={{
            flex: "1 1 240px",
            background: "#0b0f17",
            color: "#e6edf3",
            border: "1px solid #334155",
            borderRadius: 8,
            padding: "0.55rem 0.8rem",
            fontSize: "0.9rem",
          }}
        />
        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
          style={{
            background: "#0b0f17",
            color: "#e6edf3",
            border: "1px solid #334155",
            borderRadius: 8,
            padding: "0.55rem 0.75rem",
            fontSize: "0.88rem",
          }}
        >
          <option value="ALL">Todos os Tiers ({skus.length})</option>
          <option value="MYTHIC">MYTHIC</option>
          <option value="LEGENDARY">LEGENDARY</option>
          <option value="EPIC">EPIC</option>
          <option value="RARE">RARE</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          style={{
            background: "#0b0f17",
            color: "#e6edf3",
            border: "1px solid #334155",
            borderRadius: 8,
            padding: "0.55rem 0.75rem",
            fontSize: "0.88rem",
          }}
        >
          <option value="ALL">Todas as Categorias ({categories.length})</option>
          {categories.map((cat) => (
            <option key={cat.categoryKey} value={cat.categoryKey}>
              {cat.displayName} ({cat.count})
            </option>
          ))}
        </select>
      </div>

      <div style={{ fontSize: "0.85rem", color: "#94a3b8", marginBottom: "0.75rem" }}>
        Exibindo <strong style={{ color: "#e6edf3" }}>{filtered.length}</strong> de{" "}
        <strong style={{ color: "#e6edf3" }}>{skus.length}</strong> itens FULL elegíveis a NFT. Itens comuns ou parciais permanecem 100% off-chain.
      </div>

      <div style={{ overflowX: "auto", maxHeight: 420, overflowY: "auto", border: "1px solid #1e293b", borderRadius: 8 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
          <thead style={{ position: "sticky", top: 0, background: "#0f172a", textAlign: "left" }}>
            <tr>
              <th style={{ padding: "0.6rem 0.75rem", borderBottom: "1px solid #1f2937" }}>Item</th>
              <th style={{ padding: "0.6rem 0.75rem", borderBottom: "1px solid #1f2937" }}>ID S6E3</th>
              <th style={{ padding: "0.6rem 0.75rem", borderBottom: "1px solid #1f2937" }}>Classes</th>
              <th style={{ padding: "0.6rem 0.75rem", borderBottom: "1px solid #1f2937" }}>Tier</th>
              <th style={{ padding: "0.6rem 0.75rem", borderBottom: "1px solid #1f2937" }}>Perfil FULL Exigido</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => {
              const badge = TIER_COLORS[item.tier] ?? TIER_COLORS.RARE;
              return (
                <tr key={item.sku} style={{ borderBottom: "1px solid #1e293b" }}>
                  <td style={{ padding: "0.55rem 0.75rem", fontWeight: 600 }}>{item.name}</td>
                  <td style={{ padding: "0.55rem 0.75rem", fontFamily: "monospace", color: "#94a3b8" }}>{item.sku}</td>
                  <td style={{ padding: "0.55rem 0.75rem", color: "#cbd5e1" }}>{item.classes.join(", ")}</td>
                  <td style={{ padding: "0.55rem 0.75rem" }}>
                    <span
                      style={{
                        background: badge.bg,
                        border: `1px solid ${badge.border}`,
                        color: badge.text,
                        padding: "0.15rem 0.5rem",
                        borderRadius: 999,
                        fontSize: "0.74rem",
                        fontWeight: 700,
                      }}
                    >
                      {item.tier}
                    </span>
                  </td>
                  <td style={{ padding: "0.55rem 0.75rem", fontFamily: "monospace", fontSize: "0.78rem", color: "#38bdf8" }}>
                    {item.profile}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
