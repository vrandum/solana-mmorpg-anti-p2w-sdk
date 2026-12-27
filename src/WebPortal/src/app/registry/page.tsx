import { fetchPlatformJson } from "@/lib/platformApi";

type SupplyCap = {
  capKey: string;
  displayName: string;
  maxActiveSupply: number;
  effectiveMaxSupply: number;
  activeCount: number;
  destroyedCount: number;
  remainingSlots: number;
};

const fallbackCaps: SupplyCap[] = [
  { capKey: "WINGS_LV3_ALL", displayName: "Asas Nível 3 (Todas as Classes)", maxActiveSupply: 25, effectiveMaxSupply: 25, activeCount: 0, destroyedCount: 0, remainingSlots: 25 },
  { capKey: "WEAPONS_380_ELITE", displayName: "Armas Nível 380 Elite", maxActiveSupply: 60, effectiveMaxSupply: 60, activeCount: 0, destroyedCount: 0, remainingSlots: 60 },
  { capKey: "WEAPONS_ARCHANGEL", displayName: "Armas Archangel (Absolute)", maxActiveSupply: 15, effectiveMaxSupply: 15, activeCount: 0, destroyedCount: 0, remainingSlots: 15 },
  { capKey: "SETS_380_DRAGON_KNIGHT", displayName: "Peças de Set Nível 380", maxActiveSupply: 120, effectiveMaxSupply: 120, activeCount: 0, destroyedCount: 0, remainingSlots: 120 },
  { capKey: "FENRIR_GOLD", displayName: "Fenrir Dourado", maxActiveSupply: 10, effectiveMaxSupply: 10, activeCount: 0, destroyedCount: 0, remainingSlots: 10 },
];

export default async function RegistryPage() {
  const { data: caps, live } = await fetchPlatformJson<SupplyCap[]>("/api/v1/registry/caps", fallbackCaps);

  return (
    <section>
      <h1 style={{ fontSize: "1.75rem", marginBottom: "0.5rem" }}>Registro Global de Itens &amp; Supply Caps</h1>
      <p style={{ color: "#94a3b8", marginBottom: "1.5rem" }}>
        Todo item valioso nasce exclusivamente dentro do jogo, recebe UUID único e tem cadeia de custódia auditada por SHA-256.
        Status da API: <strong style={{ color: live ? "#22c55e" : "#f59e0b" }}>{live ? "Ao Vivo" : "Catálogo Estático (API offline)"}</strong>
      </p>

      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))" }}>
        {caps.map((cap) => (
          <div key={cap.capKey} style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1.1rem" }}>
            <div style={{ fontSize: "0.78rem", color: "#f59e0b", fontWeight: 700 }}>{cap.capKey}</div>
            <h2 style={{ fontSize: "1.05rem", margin: "0.35rem 0 0.75rem" }}>{cap.displayName}</h2>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem", color: "#cbd5e1" }}>
              <span>Ativos: <strong>{cap.activeCount}</strong> / {cap.effectiveMaxSupply}</span>
              <span>Restantes: <strong style={{ color: "#22c55e" }}>{cap.remainingSlots}</strong></span>
            </div>
            <div style={{ marginTop: "0.4rem", fontSize: "0.82rem", color: "#94a3b8" }}>
              Destruídos: {cap.destroyedCount} · Teto inicial: {cap.maxActiveSupply}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
