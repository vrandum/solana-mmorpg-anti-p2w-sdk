import { fetchPlatformJson } from "@/lib/platformApi";

type AuditEntry = { sequenceId: number; actorAccount: string; actorRole: string; commandName: string; allowed: boolean; denialReason?: string };
type RmtAlert = { alertId: number; ruleCode: string; severity: string; primaryAccount: string; details: string };
type AntiCheatEvent = { eventId: number; accountName: string; ruleCode: string; totalRiskScore: number; recommendDisconnect: boolean };

export default async function AdminPage() {
  const { data: rbacLogs } = await fetchPlatformJson<AuditEntry[]>("/api/v1/rbac/audit?max=20", []);
  const { data: rmtAlerts } = await fetchPlatformJson<RmtAlert[]>("/api/v1/economy/rmt-alerts", []);
  const { data: antiCheatEvents } = await fetchPlatformJson<AntiCheatEvent[]>("/api/v1/security/anticheat/events?max=20", []);

  return (
    <section>
      <h1 style={{ fontSize: "1.75rem", marginBottom: "0.5rem" }}>Painel Administrativo &amp; Segurança</h1>
      <p style={{ color: "#94a3b8", marginBottom: "1.5rem" }}>
        Visão consolidada de auditoria RBAC de Game Masters, alertas Anti-RMT, incidentes Anti-Dupe e eventos Anti-Cheat server-side.
      </p>

      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem" }}>
          <h2 style={{ fontSize: "1.05rem", marginBottom: "0.6rem", color: "#f59e0b" }}>Auditoria RBAC de GMs ({rbacLogs.length})</h2>
          {rbacLogs.length === 0 ? <p style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Nenhum comando auditado registrado ainda.</p> : (
            <ul style={{ paddingLeft: "1.1rem", fontSize: "0.85rem" }}>
              {rbacLogs.map((l) => (
                <li key={l.sequenceId}>{l.actorAccount} ({l.actorRole}): <code>{l.commandName}</code> — {l.allowed ? "OK" : `NEGADO (${l.denialReason})`}</li>
              ))}
            </ul>
          )}
        </div>

        <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem" }}>
          <h2 style={{ fontSize: "1.05rem", marginBottom: "0.6rem", color: "#ef4444" }}>Alertas Anti-RMT ({rmtAlerts.length})</h2>
          {rmtAlerts.length === 0 ? <p style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Sem alertas Anti-RMT abertos.</p> : (
            <ul style={{ paddingLeft: "1.1rem", fontSize: "0.85rem" }}>
              {rmtAlerts.map((a) => (
                <li key={a.alertId}>[{a.severity}] {a.ruleCode} · {a.primaryAccount}: {a.details}</li>
              ))}
            </ul>
          )}
        </div>

        <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem" }}>
          <h2 style={{ fontSize: "1.05rem", marginBottom: "0.6rem", color: "#38bdf8" }}>Telemetria Anti-Cheat ({antiCheatEvents.length})</h2>
          {antiCheatEvents.length === 0 ? <p style={{ color: "#94a3b8", fontSize: "0.88rem" }}>Sem eventos suspeitos registrados.</p> : (
            <ul style={{ paddingLeft: "1.1rem", fontSize: "0.85rem" }}>
              {antiCheatEvents.map((e) => (
                <li key={e.eventId}>{e.accountName} · {e.ruleCode} (Score: {e.totalRiskScore})</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
