import { normalizeSystemStatus } from "@/lib/serverStatus.mjs";

export const dynamic = "force-dynamic";

async function fetchPlatformStatus() {
  const baseUrl = process.env.PLATFORM_API_INTERNAL_URL || "http://platform-api:5000";
  try {
    const response = await fetch(`${baseUrl}/api/v1/system/status`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) {
      return normalizeSystemStatus(null);
    }
    const payload = await response.json();
    return normalizeSystemStatus(payload);
  } catch {
    return normalizeSystemStatus(null);
  }
}

export default async function HomePage() {
  const status = await fetchPlatformStatus();

  return (
    <main className="container">
      <span className="badge">Fase 1 — Ambiente Base • {status.season}</span>
      <h1 style={{ marginTop: "0.75rem", marginBottom: "0.35rem" }}>{status.serverName}</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>
        Economia de itens limitados obtíveis exclusivamente in-game, trocas auditadas por
        Validadores em Custódia e monetização 100% cosmética.
      </p>

      <section className="grid">
        <article className="card">
          <h2>Status da Infraestrutura</h2>
          <p>
            API da Plataforma:{" "}
            <span className={status.reachable ? "status-ok" : "status-warn"}>
              {status.reachable ? "Online" : "Aguardando PlatformApi"}
            </span>
          </p>
          <p>
            PostgreSQL 18 (6 schemas):{" "}
            <span className={status.postgresConnected && status.missingCustomSchemasCount === 0 ? "status-ok" : "status-warn"}>
              {status.postgresConnected
                ? `Conectado (faltam ${status.missingCustomSchemasCount} schemas)`
                : "Offline"}
            </span>
          </p>
          <p>
            Redis 7:{" "}
            <span className={status.redisConnected ? "status-ok" : "status-warn"}>
              {status.redisConnected ? "Conectado" : "Offline"}
            </span>
          </p>
          <p>
            OpenMU Core:{" "}
            <span className={status.openMuConnected ? "status-ok" : "status-warn"}>
              {status.openMuConnected ? "Respondendo" : "Inicializando / Offline"}
            </span>
          </p>
        </article>

        <article className="card">
          <h2>Conexão do Cliente (Local)</h2>
          <p style={{ color: "var(--muted)", fontSize: "0.92rem" }}>
            Clientes MU bloqueiam <code>127.0.0.1</code>; utilize <code>127.127.127.127</code> no
            ClientLauncher.
          </p>
          <ul style={{ paddingLeft: "1.1rem" }}>
            {status.connectEndpoints.map((ep) => (
              <li key={ep.port} style={{ marginBottom: "0.5rem" }}>
                <strong>{ep.label}:</strong> <code>{ep.address}</code>
              </li>
            ))}
          </ul>
          <p style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
            AdminPanel técnico OpenMU (rede local): <code>http://localhost:8081</code>
          </p>
        </article>

        <article className="card">
          <h2>Travas Ativas de Integridade</h2>
          <ul style={{ paddingLeft: "1.1rem" }}>
            <li>
              Progressão: <strong>{status.progressionMode}</strong> (D7)
            </li>
            <li>
              Trade Direto: <strong>{status.directTradeEnabled ? "Ativo (ERRO)" : "Desativado (Custódia obrigatória)"}</strong>
            </li>
            <li>
              Cosméticos sem vantagem de combate:{" "}
              <strong>{status.gameplayEffectStrictlyForbidden ? "Garantido" : "ERRO"}</strong>
            </li>
          </ul>
        </article>
      </section>
    </main>
  );
}
