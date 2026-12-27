/**
 * Adaptador opcional de sincronização PostgreSQL para o schema `solana`
 * definido em `infra/postgres/init/08-phase9-solana-web3.sql`.
 *
 * Quando `DATABASE_URL` não está configurada (ex.: ambiente local sem Docker/VT-x),
 * a SolanaBridge opera em modo `json-ledger` atômico em `.secrets/` sem bloquear testes.
 * Quando `DATABASE_URL` está presente, expõe os comandos SQL parametrizados prontos
 * para auditoria/replicação idempotente.
 */
export interface PersistenceStatus {
  mode: "postgres-ready" | "json-ledger";
  databaseUrlConfigured: boolean;
  schemaFile: string;
}

export function getPersistenceStatus(): PersistenceStatus {
  const configured = Boolean(process.env.DATABASE_URL?.trim());
  return {
    mode: configured ? "postgres-ready" : "json-ledger",
    databaseUrlConfigured: configured,
    schemaFile: "infra/postgres/init/08-phase9-solana-web3.sql",
  };
}

export function buildFeeDistributionInsertSql(params: {
  sourceType: "MARKETPLACE_P2P" | "NFT_MINT";
  sourceRefId: string;
  grossMicroVr: string;
  treasuryMicroVr: string;
  validatorsMicroVr: string;
  eventsMicroVr: string;
  burnMicroVr: string;
}): { sql: string; values: string[] } {
  return {
    sql: `INSERT INTO solana.fee_distribution_log
      (source_type, source_ref_id, gross_fee_micro_vr, treasury_micro_vr, validators_micro_vr, events_pool_micro_vr, burn_micro_vr)
      VALUES ($1, $2, $3::bigint, $4::bigint, $5::bigint, $6::bigint, $7::bigint)
      ON CONFLICT (source_type, source_ref_id) DO NOTHING;`,
    values: [
      params.sourceType,
      params.sourceRefId,
      params.grossMicroVr,
      params.treasuryMicroVr,
      params.validatorsMicroVr,
      params.eventsMicroVr,
      params.burnMicroVr,
    ],
  };
}
