-- Fase 9: Schema solana — Vinculação de carteiras (Ed25519), Livro-Razão idempotente de $VR,
-- Ponte Anti-Dupe de NFTs FULL (Lock & Mint / Return & Unlock) e auditoria de splits de taxas.

CREATE SCHEMA IF NOT EXISTS solana;

CREATE TABLE IF NOT EXISTS solana.wallet_links (
    link_id UUID PRIMARY KEY,
    account_name VARCHAR(64) NOT NULL UNIQUE,
    wallet_pubkey VARCHAR(64) NOT NULL UNIQUE,
    challenge_nonce VARCHAR(128) NOT NULL,
    ed25519_signature VARCHAR(160) NOT NULL,
    network VARCHAR(24) NOT NULL DEFAULT 'solana-devnet',
    status VARCHAR(24) NOT NULL DEFAULT 'Verified' CHECK (status IN ('Verified', 'Revoked', 'Suspended')),
    verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS solana.vr_token_ledger (
    entry_id UUID PRIMARY KEY,
    account_name VARCHAR(64) NOT NULL,
    wallet_pubkey VARCHAR(64) NULL,
    direction VARCHAR(32) NOT NULL CHECK (direction IN (
        'Deposit',
        'Withdraw',
        'MarketplaceFee',
        'MintFee',
        'ValidatorReward',
        'EventPrize',
        'CosmeticPurchase',
        'Burn'
    )),
    amount_vr_micro BIGINT NOT NULL CHECK (amount_vr_micro > 0),
    tx_signature VARCHAR(128) NULL UNIQUE,
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    status VARCHAR(24) NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Pending', 'Confirmed', 'Failed', 'Reversed')),
    reference_id VARCHAR(128) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vr_ledger_account_created
    ON solana.vr_token_ledger (account_name, created_at DESC);

CREATE TABLE IF NOT EXISTS solana.nft_bridges (
    bridge_id UUID PRIMARY KEY,
    item_uuid UUID NOT NULL UNIQUE,
    sku_key VARCHAR(80) NOT NULL,
    item_group SMALLINT NOT NULL,
    item_number SMALLINT NOT NULL,
    qualification_profile VARCHAR(48) NOT NULL,
    tier VARCHAR(24) NOT NULL CHECK (tier IN ('MYTHIC', 'LEGENDARY', 'EPIC', 'RARE')),
    owner_account VARCHAR(64) NOT NULL,
    wallet_pubkey VARCHAR(64) NOT NULL,
    nft_mint_address VARCHAR(64) NULL UNIQUE,
    collection_address VARCHAR(64) NULL,
    state VARCHAR(32) NOT NULL CHECK (state IN (
        'LOCKED_PENDING_MINT',
        'MINTED_ON_SOLANA',
        'RETURN_PENDING_UNLOCK',
        'UNLOCKED_IN_GAME',
        'QUARANTINED'
    )),
    lock_tx_signature VARCHAR(128) NULL UNIQUE,
    return_tx_signature VARCHAR(128) NULL UNIQUE,
    mint_fee_vr_micro BIGINT NOT NULL DEFAULT 25000000 CHECK (mint_fee_vr_micro >= 0),
    metadata_uri TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nft_bridges_owner_state
    ON solana.nft_bridges (owner_account, state);

CREATE INDEX IF NOT EXISTS idx_nft_bridges_wallet_state
    ON solana.nft_bridges (wallet_pubkey, state);

CREATE TABLE IF NOT EXISTS solana.fee_distribution_log (
    distribution_id UUID PRIMARY KEY,
    source_type VARCHAR(32) NOT NULL CHECK (source_type IN ('MarketplaceP2P', 'NftBridgeMint')),
    reference_id VARCHAR(128) NOT NULL UNIQUE,
    gross_fee_vr_micro BIGINT NOT NULL CHECK (gross_fee_vr_micro > 0),
    treasury_vr_micro BIGINT NOT NULL CHECK (treasury_vr_micro >= 0),
    validators_vr_micro BIGINT NOT NULL CHECK (validators_vr_micro >= 0),
    events_pool_vr_micro BIGINT NOT NULL CHECK (events_pool_vr_micro >= 0),
    burn_vr_micro BIGINT NOT NULL CHECK (burn_vr_micro >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_fee_split_exact_sum CHECK (
        treasury_vr_micro + validators_vr_micro + events_pool_vr_micro + burn_vr_micro = gross_fee_vr_micro
    )
);

INSERT INTO audit.schema_migrations (version, description)
VALUES (
    '0008_phase9_solana_web3',
    'Fase 9: Schema solana (wallet_links Ed25519, vr_token_ledger idempotente, nft_bridges anti-dupe e fee_distribution_log).'
)
ON CONFLICT (version) DO NOTHING;

GRANT USAGE ON SCHEMA solana TO mu_platform;
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA solana TO mu_platform;
