# Fase 9 — Etapa 2: Tokenomics `$VR`, SolanaBridge (Devnet) e Portal Web3

## 1. Arquitetura Entregue
- **Configuração Oficial:** [`config/tokenomics-vr.json`](../../config/tokenomics-vr.json) (`100.000.000 $VR` fixos, 6 decimais, emissão por monstros = `0`, 100% Anti-P2W) + [`config/nft-full-catalog.json`](../../config/nft-full-catalog.json) (115 SKUs FULL em 8 categorias / 6 perfis).
- **Banco PostgreSQL:** [`infra/postgres/init/08-phase9-solana-web3.sql`](../../infra/postgres/init/08-phase9-solana-web3.sql) — schema `solana` com `wallet_links`, `vr_token_ledger` (idempotente), `nft_bridges` (anti-dupe 1:1) e `fee_distribution_log` (com `CHECK` garantindo conservação exata da soma dos splits).
- **Engine C# Anti-P2W + Testes NUnit:** [`src/ServerPlugins/Web3/FullItemNftEligibilityEngine.cs`](../../src/ServerPlugins/Web3/FullItemNftEligibilityEngine.cs) + [`tests/PlatformApi.Tests/Phase9SolanaWeb3Tests.cs`](../../tests/PlatformApi.Tests/Phase9SolanaWeb3Tests.cs) (`TrackedItemStatus.NftLocked` adicionado em `ItemRegistryEngine.cs`).
- **Microserviço SolanaBridge (TypeScript):** [`src/SolanaBridge/`](../../src/SolanaBridge/) — verificação real de assinatura `Ed25519` (`tweetnacl`), consulta de saldo `$VR` na Solana Devnet RPC, validador FULL e script de provisionamento real (`scripts/provision-devnet.ts`).
- **Portal Web (`src/WebPortal`):**
  - `/tokenomics`: página oficial explicando toda a economia sustentável do Future Mu, alocação de 100M `$VR`, divisão das taxas (5% Marketplace / 25 `$VR` Mint), Supply Caps da Temporada 1, fluxo Anti-Dupe e tabela pesquisável/filtrável dos 115 itens FULL.
  - `/web3`: painel para conectar carteira Phantom/Solflare, assinar vinculação gratuita Ed25519, consultar saldo `$VR` Devnet e testar elegibilidade de itens FULL na ponte.

## 2. Como Executar Localmente

### A) Financiar a Treasury Devnet e Criar o Token `$VR` + Coleção NFT On-Chain
A chave privada de testes fica protegida em `.secrets/solana-devnet-treasury.json` (listada no `.gitignore`).
1. Solicite `1-2 SOL` gratuitos na Devnet em `https://faucet.solana.com/` para o endereço listado em [`config/solana-devnet-deployment.json`](../../config/solana-devnet-deployment.json).
2. Execute:
```powershell
$env:TEMP='D:\tmp'; $env:TMP='D:\tmp'
Set-Location 'D:\projetos\mu-validator-server\src\SolanaBridge'
npm run provision:devnet
```
Isso criará o SPL Token `$VR` (`100.000.000` supply, 6 decimais), a coleção Metaplex Core `Future Mu — Full Relics`, mintará 1 NFT FULL de teste (`Wing of Storm +15 FULL`) e atualizará `config/solana-devnet-deployment.json` com os links do Solana Explorer.

### B) Subir a Ponte SolanaBridge (`:8095`) e o Portal Web (`:3000`)
```powershell
# Terminal 1 — SolanaBridge
$env:TEMP='D:\tmp'; $env:TMP='D:\tmp'
Set-Location 'D:\projetos\mu-validator-server\src\SolanaBridge'
npm run dev

# Terminal 2 — Portal Web (/tokenomics e /web3)
$env:TEMP='D:\tmp'; $env:TMP='D:\tmp'
Set-Location 'D:\projetos\mu-validator-server\src\WebPortal'
npm run dev
```
Acesse:
- `http://localhost:3000/tokenomics`
- `http://localhost:3000/web3`

## 3. Endereços Provisionados e Verificados (Solana Devnet — 2026-12-27)
- **Status:** `PROVISIONED` (verificado via JSON-RPC `https://api.devnet.solana.com`)
- **Treasury Devnet:** `6e6n8DRCsZVKouAF1maWajBRRbHtURVSwoJPjkVnZ7SN` (`2.495064 SOL` restantes)
- **Token SPL `$VR` (100.000.000, 6 decimais, `freezeAuthority=null`):** `7U4XFggXTef791T4UYmuUEUTwzX83UcMKqeoSYJHKjgz`
- **Conta ATA da Treasury (`$VR`):** `ynnoeM4W27fRTHrpwx3GKbBJwRzuCQ1GqAFxZjeQAEc`
- **Coleção Metaplex Core (`Future Mu — Full Relics`):** `DQ16bLo4ec9zT4NzdZ9aLLdSCsaEth6yAV1SNHtPHL7o` (owner `CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d`)
- **NFT FULL de Exemplo (`Wing of Storm +15 FULL #S1-0001`):** `AyXgnwU2EmUhwQuHbyy4wFWg4J9k6NN5Kurhg5DrVRD9`
- **Assinatura da TX do NFT:** `G2pU78SrUhwT3sGLPJYPaoBmUU4BFLLcLFRVL7AhVtLdZP4WTEowQG7vfPVYdxSYmarNsdrDUj58PtTaW9wJMZw`
- **Nota de Segurança Mainnet:** em produção (e opcionalmente na Devnet), revogar `mintAuthority` para `null` após o mint inicial de `100.000.000 $VR` para garantir teto fixo imutável on-chain.
