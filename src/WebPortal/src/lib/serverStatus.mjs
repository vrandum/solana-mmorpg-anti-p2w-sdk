/**
 * Utilitário puro (sem dependências externas) para normalizar a resposta de status
 * vinda da `PlatformApi` e formatar portas de conexão dos clientes MU Online.
 */

export const DEFAULT_CONNECT_PORTS = Object.freeze({
  originalClient104d: 44405,
  openSourceMuMain: 44406,
});

/**
 * Normaliza o payload de `/api/v1/system/status` da `PlatformApi`.
 * @param {unknown} rawStatus Payload JSON bruto (ou nulo caso a API esteja indisponível).
 */
export function normalizeSystemStatus(rawStatus) {
  if (!rawStatus || typeof rawStatus !== "object") {
    return {
      reachable: false,
      isReady: false,
      serverName: "MU Validator Server",
      season: "Season 6 Episode 3",
      progressionMode: "NoReset",
      directTradeEnabled: false,
      gameplayEffectStrictlyForbidden: true,
      postgresConnected: false,
      redisConnected: false,
      openMuConnected: false,
      missingCustomSchemasCount: 6,
      connectEndpoints: formatClientEndpoints(DEFAULT_CONNECT_PORTS),
    };
  }

  const data = /** @type {Record<string, any>} */ (rawStatus);
  const health = data.health && typeof data.health === "object" ? data.health : {};
  const postgres = health.postgres && typeof health.postgres === "object" ? health.postgres : {};
  const redis = health.redis && typeof health.redis === "object" ? health.redis : {};
  const openMu = health.openMu && typeof health.openMu === "object" ? health.openMu : {};
  const ports = data.connectPorts && typeof data.connectPorts === "object"
    ? data.connectPorts
    : DEFAULT_CONNECT_PORTS;

  return {
    reachable: true,
    isReady: Boolean(health.isReady),
    serverName: typeof data.serverName === "string" ? data.serverName : "MU Validator Server",
    season: typeof data.season === "string" ? data.season : "Season 6 Episode 3",
    progressionMode: typeof data.progressionMode === "string" ? data.progressionMode : "NoReset",
    directTradeEnabled: Boolean(data.validatorRules?.directTradeEnabled),
    gameplayEffectStrictlyForbidden: data.cosmeticsPolicy?.gameplayEffectStrictlyForbidden !== false,
    postgresConnected: Boolean(postgres.connected),
    redisConnected: Boolean(redis.connected),
    openMuConnected: Boolean(openMu.connected),
    missingCustomSchemasCount: Array.isArray(postgres.missingCustomSchemas)
      ? postgres.missingCustomSchemas.length
      : 6,
    connectEndpoints: formatClientEndpoints(ports),
  };
}

/**
 * Formata as duas portas oficiais de conexão para testes locais e clientes S6E3.
 * @param {{ originalClient104d?: number, openSourceMuMain?: number }} ports
 * @param {string} host
 */
export function formatClientEndpoints(ports = DEFAULT_CONNECT_PORTS, host = "127.127.127.127") {
  const safeHost = typeof host === "string" && host.trim().length > 0 ? host.trim() : "127.127.127.127";
  const port104d = Number.isInteger(ports?.originalClient104d) && ports.originalClient104d > 0
    ? ports.originalClient104d
    : DEFAULT_CONNECT_PORTS.originalClient104d;
  const portMuMain = Number.isInteger(ports?.openSourceMuMain) && ports.openSourceMuMain > 0
    ? ports.openSourceMuMain
    : DEFAULT_CONNECT_PORTS.openSourceMuMain;

  return [
    {
      label: "Cliente Original S6E3 (1.04d ENG)",
      address: `${safeHost}:${port104d}`,
      port: port104d,
    },
    {
      label: "Cliente Open Source (MuMain)",
      address: `${safeHost}:${portMuMain}`,
      port: portMuMain,
    },
  ];
}
