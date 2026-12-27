import { fetchPlatformJson } from "@/lib/platformApi";

type EconomySnapshot = {
  totalFaucetsZen: number;
  totalSinksZen: number;
  netZenDelta: number;
  sinkToFaucetRatio: number;
  giniCoefficient: number;
  openListingsCount: number;
  openRmtAlertsCount: number;
};

const fallbackMetrics: EconomySnapshot = {
  totalFaucetsZen: 76376088094,
  totalSinksZen: 63768176369,
  netZenDelta: 12607911725,
  sinkToFaucetRatio: 0.8349,
  giniCoefficient: 0.2168,
  openListingsCount: 0,
  openRmtAlertsCount: 0,
};

export default async function EconomyPage() {
  const { data: metrics, live } = await fetchPlatformJson<EconomySnapshot>("/api/v1/economy/metrics", fallbackMetrics);

  return (
    <section>
      <h1 style={{ fontSize: "1.75rem", marginBottom: "0.5rem" }}>Transparência Econômica &amp; Anti-RMT</h1>
      <p style={{ color: "#94a3b8", marginBottom: "1.5rem" }}>
        Indicadores auditáveis de saúde econômica (metas: razão Sink/Faucet &ge; 0.75 e Gini &le; 0.65).
        Fonte: <strong style={{ color: live ? "#22c55e" : "#f59e0b" }}>{live ? "Telemetria em Tempo Real" : "Baseline Simulação 90 Dias"}</strong>
      </p>

      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem" }}>
          <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>Razão Sink / Faucet</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "#22c55e" }}>{(metrics.sinkToFaucetRatio * 100).toFixed(1)}%</div>
        </div>
        <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem" }}>
          <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>Coeficiente de Gini</div>
          <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "#38bdf8" }}>{metrics.giniCoefficient.toFixed(4)}</div>
        </div>
        <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem" }}>
          <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>Total Faucets (Zen)</div>
          <div style={{ fontSize: "1.2rem", fontWeight: 700 }}>{metrics.totalFaucetsZen.toLocaleString("pt-BR")}</div>
        </div>
        <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem" }}>
          <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>Total Sinks (Zen)</div>
          <div style={{ fontSize: "1.2rem", fontWeight: 700 }}>{metrics.totalSinksZen.toLocaleString("pt-BR")}</div>
        </div>
      </div>
    </section>
  );
}
