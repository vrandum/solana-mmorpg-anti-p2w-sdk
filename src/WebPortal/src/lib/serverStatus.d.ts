export interface ConnectEndpoint {
  label: string;
  address: string;
  port: number;
}

export interface NormalizedSystemStatus {
  reachable: boolean;
  isReady: boolean;
  serverName: string;
  season: string;
  progressionMode: string;
  directTradeEnabled: boolean;
  gameplayEffectStrictlyForbidden: boolean;
  postgresConnected: boolean;
  redisConnected: boolean;
  openMuConnected: boolean;
  missingCustomSchemasCount: number;
  connectEndpoints: ConnectEndpoint[];
}

export function normalizeSystemStatus(rawStatus: unknown): NormalizedSystemStatus;
export function formatClientEndpoints(
  ports?: { originalClient104d?: number; openSourceMuMain?: number },
  host?: string
): ConnectEndpoint[];
