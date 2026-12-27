# Solana MMORPG Anti-Dupe & Anti-P2W Bridge SDK (*Future Mu Reference Implementation*)

Open-source **.NET 10 + TypeScript + Next.js + Solana (SPL Token & Metaplex Core)** architecture designed to bridge MMORPG endgame items into reversible 1:1 NFTs with **zero token inflation**, **strict anti-dupe guarantees**, and **100% Anti-Pay-to-Win economics**.

---

## Core Architecture

1. **100% Anti-P2W Fixed-Supply Utility Economy (`$VR`)**
   - Fixed supply: **`100,000,000 $VR`** (6 decimals, `freezeAuthority = null`, `mintAuthority` sealable via `npm run seal:supply -- --confirm-seal`).
   - **Zero monster-drop token emission** (eliminates Play-to-Earn death spirals).
   - Revenue & sinks:
     - **P2P Marketplace (`5%` fee):** exact micro-unit conservation split (`30%` Treasury / `30%` Validators / `25%` Events Prize Pool / `15%` Burn).
     - **FULL Item → NFT Mint (`25 $VR` flat fee):** `50%` Burn / `50%` Treasury.
     - **100% Cosmetic Store:** `0%` combat impact (`-10%` discount when paid in `$VR`).
2. **Strict 1:1 Anti-Dupe State Machine (`Lock & Mint ↔ Return & Unlock`)**
   - Only verified endgame FULL items (115 SKUs across 6 qualification profiles) earned in-game (tracked by UUID) can enter the bridge.
   - Enforces **offline account**, rejects WebShop/non-game origins, blocks duplicate mints (`HTTP 409 Conflict`), transitions item status to `NftLocked`, and requires verified on-chain Metaplex Core `burnV1` to return the item to `Active`.
3. **Ed25519 Wallet Linking + PostgreSQL Schema Ready**
   - Cryptographic challenge/verify (`tweetnacl`) for Phantom/Solflare wallet ownership without gas fees.
   - Idempotent PostgreSQL schema (`infra/postgres/init/08-phase9-solana-web3.sql`) with `CHECK` constraints enforcing micro-VR split conservation.

---

## Live Solana Devnet Verification Proofs

| Artifact | Address / Signature | Explorer (`devnet`) |
| :--- | :--- | :--- |
| **Treasury Devnet** | `6e6n8DRCsZVKouAF1maWajBRRbHtURVSwoJPjkVnZ7SN` | https://explorer.solana.com/address/6e6n8DRCsZVKouAF1maWajBRRbHtURVSwoJPjkVnZ7SN?cluster=devnet |
| **SPL Token `$VR` (100M, 6 dec)** | `7U4XFggXTef791T4UYmuUEUTwzX83UcMKqeoSYJHKjgz` | https://explorer.solana.com/address/7U4XFggXTef791T4UYmuUEUTwzX83UcMKqeoSYJHKjgz?cluster=devnet |
| **Metaplex Core Collection** | `DQ16bLo4ec9zT4NzdZ9aLLdSCsaEth6yAV1SNHtPHL7o` | https://explorer.solana.com/address/DQ16bLo4ec9zT4NzdZ9aLLdSCsaEth6yAV1SNHtPHL7o?cluster=devnet |
| **Sample FULL NFT #1** | `AyXgnwU2EmUhwQuHbyy4wFWg4J9k6NN5Kurhg5DrVRD9` | https://explorer.solana.com/address/AyXgnwU2EmUhwQuHbyy4wFWg4J9k6NN5Kurhg5DrVRD9?cluster=devnet |
| **E2E `Lock & Mint` TX** | `4qTK2Ris2rHM2JSWK16DxjB12ox6uLFyNXiXcz2t4xnCS4EH76VakSDaZmg7eus2hJNRqLDb59bJteb46cfYmZpF` | https://explorer.solana.com/tx/4qTK2Ris2rHM2JSWK16DxjB12ox6uLFyNXiXcz2t4xnCS4EH76VakSDaZmg7eus2hJNRqLDb59bJteb46cfYmZpF?cluster=devnet |
| **E2E `Return & Unlock` (`burnV1`) TX** | `xEK7GeajAr6PwyYmckchrkHSUzC33S97eqYw9FEEab8E57VFHhTnDXBiSNn7ALSaWmTXdPPdbbQMRM2Dkdp3CzC` | https://explorer.solana.com/tx/xEK7GeajAr6PwyYmckchrkHSUzC33S97eqYw9FEEab8E57VFHhTnDXBiSNn7ALSaWmTXdPPdbbQMRM2Dkdp3CzC?cluster=devnet |

---

## Quickstart (Solana Devnet)

```bash
# 1. Run SolanaBridge API & tests
cd src/SolanaBridge
npm install
npm test
npm run dev

# 2. Run WebPortal (/tokenomics, /web3, /market, /store)
cd ../WebPortal
npm install
npm run dev
```

## License
MIT — zero proprietary game assets or secret keys are included in this repository.
