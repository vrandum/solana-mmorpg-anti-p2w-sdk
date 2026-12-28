# Proposta de Micro-Grant — Superteam Brasil / Solana Ecosystem

> **Posicionamento estratégico (sem risco de copyright):** apresentar o projeto como **infraestrutura open-source reutilizável para MMORPGs .NET na Solana** — **"Solana MMORPG Anti-Dupe & Anti-P2W Bridge SDK"** (usado inicialmente no ecossistema de testes *Future Mu*).

---

## 1. Resumo Executivo (PT-BR & EN)

### Português (Superteam Brasil)
- **Nome do Projeto:** Future Mu — Solana MMORPG Anti-Dupe & Anti-P2W Bridge SDK
- **Categoria:** Gaming Infrastructure / Consumer Apps / Open-Source Tooling (.NET + Solana Metaplex Core)
- **Pedido Sugerido (Instagrant / Micro-grant):** **US$ 5.000 a US$ 10.000** (equity-free, liberado por marcos entregues)
- **Problema que resolvemos:**
  95% dos jogos Web3 falham por dois motivos: (1) **inflação infinita Play-to-Earn** (emissão de tokens em monstros que colapsa o preço) e (2) **duplicação de itens (dupe)** entre banco de dados do servidor de jogo e blockchain. Além disso, a maioria dos jogos Web3 exige placas de vídeo caras, excluindo milhões de jogadores brasileiros com PCs modestos.
- **Nossa Solução (já rodando na Solana Devnet):**
  1. **Motor Anti-Dupe 1:1 (C# .NET 10 + TypeScript + PostgreSQL 17 Persistente):** somente itens *endgame* FULL legitimamente obtidos in-game (rastreados por UUID único) podem ser travados (`NftLocked`, conta obrigatoriamente offline) e convertidos em **Metaplex Core NFTs** via fluxo reversível `Lock & Mint ↔ Return & Unlock` (com `burnV1` on-chain).
  2. **Economia Circular 100% Anti-P2W e Supply Fixo:**
     - **On-chain:** token utilitário SPL (`$VR`, `100.000.000` fixos, **0 emissão por monstros**), receita sustentada por cosméticos e taxas reais com conservação exata em micro-unidades (Marketplace P2P `5%`: 30% Treasury / 30% Validadores / 25% Eventos / 15% Burn; Mint `25 $VR`: 50% Burn / 50% Treasury).
     - **In-game deflacionário:** curva exponencial de Zen por Reset (`10k → 450k → 1M, 2M, 4M...`) fechando no **Grand Reset (20 Resets)**, estoque circulante limitado de joias (`Chaos 600 / Soul 450 / Bless 400 / Creation 250`) com reciclagem ao vender no NPC e liquidação automática (`50% Zen`) após `72h` ociosas (*demurrage*), reciclagem de drops intermediários (`/desmanchar`), **9 jaulas Arena Elite Party** e **4 World Raid Bosses em equipe** (anti-multiconta: 1 prêmio por IP).
  3. **Inclusão de Hardware (PCs Fracos) + Launcher Windows (`.exe`):** cliente DirectX 11 otimizado + Remaster HD leve rodando a **68–74 FPS em Intel HD Graphics 4000 (GPU integrada de 2012)**, empacotado com launcher nativo `Future Mu.exe` e 36 bots vivos para simulação contínua de economia.

### English Pitch (Superteam Earn / Colosseum / Solana Foundation)
- **Project Name:** Solana MMORPG Anti-Dupe & Anti-P2W Bridge SDK (*Future Mu Reference Implementation*)
- **One-liner:** An open-source .NET + Solana (Metaplex Core + SPL) bridge and anti-P2W economic engine that enables low-end PC MMORPGs to turn verified endgame items into reversible 1:1 NFTs with zero token emission inflation.
- **Key Differentiators:**
  - **100% Anti-P2W & Fixed Supply:** Zero monster-drop token printing; revenue from cosmetics + P2P fees with deterministic micro-unit fee splits.
  - **Strict 1:1 Anti-Dupe State Machine:** Offline-account enforcement, UUID item registry, `NftLocked` lock-state, HTTP `409` duplicate mint rejection, and verified on-chain `burnV1` for `Return & Unlock`.
  - **Built for LATAM Hardware:** Verified at 74 FPS on a 2012 Intel HD 4000 iGPU using DirectX 11 + compressed WebP HD textures.

---

## 2. Provas Técnicas Reais na Solana Devnet (Auditáveis Agora)

Todos os links abaixo estão ativos e verificáveis no Solana Explorer (`devnet`):

| Artefato | Endereço / Assinatura | Link Verificável |
| :--- | :--- | :--- |
| **Repositório Público Open-Source (MIT)** | `vrandum/solana-mmorpg-anti-p2w-sdk` | https://github.com/vrandum/solana-mmorpg-anti-p2w-sdk |
| **Treasury Devnet** | `6e6n8DRCsZVKouAF1maWajBRRbHtURVSwoJPjkVnZ7SN` | https://explorer.solana.com/address/6e6n8DRCsZVKouAF1maWajBRRbHtURVSwoJPjkVnZ7SN?cluster=devnet |
| **Token SPL `$VR` (100M, 6 dec, `freezeAuthority=null`)** | `7U4XFggXTef791T4UYmuUEUTwzX83UcMKqeoSYJHKjgz` | https://explorer.solana.com/address/7U4XFggXTef791T4UYmuUEUTwzX83UcMKqeoSYJHKjgz?cluster=devnet |
| **Coleção Metaplex Core (`Future Mu — Full Relics`)** | `DQ16bLo4ec9zT4NzdZ9aLLdSCsaEth6yAV1SNHtPHL7o` | https://explorer.solana.com/address/DQ16bLo4ec9zT4NzdZ9aLLdSCsaEth6yAV1SNHtPHL7o?cluster=devnet |
| **NFT FULL #1 (`Wing of Storm +15 FULL #S1-0001`)** | `AyXgnwU2EmUhwQuHbyy4wFWg4J9k6NN5Kurhg5DrVRD9` | https://explorer.solana.com/address/AyXgnwU2EmUhwQuHbyy4wFWg4J9k6NN5Kurhg5DrVRD9?cluster=devnet |
| **NFT FULL #3 Ao Vivo do PostgreSQL (`Sovereign Void Armor +15 FULL #S1-0003`)** | `7JinWwaXYoRRCyH48FMyVyMSPW4ggjcebGSxKvPf91g6` | https://explorer.solana.com/address/7JinWwaXYoRRCyH48FMyVyMSPW4ggjcebGSxKvPf91g6?cluster=devnet |
| **TX Lock & Mint Ao Vivo (`Sovereign Void Armor +15 FULL`)** | `3uGjrrQMr4NhWvA2SGtTtsNHFavMe7GU6Axx6LcfTkdQLSZ61qN4uhjvkKvj1Hd9Z1J2SNS8LuoWa7ozhg4Bkv8A` | https://explorer.solana.com/tx/3uGjrrQMr4NhWvA2SGtTtsNHFavMe7GU6Axx6LcfTkdQLSZ61qN4uhjvkKvj1Hd9Z1J2SNS8LuoWa7ozhg4Bkv8A?cluster=devnet |
| **Teste E2E — TX Lock & Mint (`Minted`)** | `4qTK2Ris2rHM2JSWK16DxjB12ox6uLFyNXiXcz2t4xnCS4EH76VakSDaZmg7eus2hJNRqLDb59bJteb46cfYmZpF` | https://explorer.solana.com/tx/4qTK2Ris2rHM2JSWK16DxjB12ox6uLFyNXiXcz2t4xnCS4EH76VakSDaZmg7eus2hJNRqLDb59bJteb46cfYmZpF?cluster=devnet |
| **Teste E2E — TX Return & Unlock (`burnV1`)** | `xEK7GeajAr6PwyYmckchrkHSUzC33S97eqYw9FEEab8E57VFHhTnDXBiSNn7ALSaWmTXdPPdbbQMRM2Dkdp3CzC` | https://explorer.solana.com/tx/xEK7GeajAr6PwyYmckchrkHSUzC33S97eqYw9FEEab8E57VFHhTnDXBiSNn7ALSaWmTXdPPdbbQMRM2Dkdp3CzC?cluster=devnet |

### Testes Automatizados & Stack Persistente Verificados
- **PostgreSQL 17.5 Persistente:** `29` contas, `113` personagens, `965` itens, `6.525` spots, `36` bots vivos + API `/api/futuremu/economy`, `/rankings` e `/character/{name}/full-items`.
- **C# .NET 10 (`PlatformApi.Tests` + `OpenMU` + `FutureMuDX`):** builds Release `0 Error(s)` + testes de regras Anti-P2W e conservação de taxas.
- **TypeScript (`SolanaBridge`):** `6/6` passando (assinatura Ed25519 real, split de micro-VR, proteção anti-dupe, elegibilidade `Sovereign Void` + bloqueio de itens comuns, Marketplace P2P 30/30/25/15).
- **Next.js Portal (`WebPortal`):** `/economy`, `/rankings`, `/web3` e `/tokenomics` respondendo `HTTP 200` com telemetria ao vivo do PostgreSQL.
- **Desktop Launcher:** `Future Mu.exe` (`10,44 MB`, PyInstaller Windows) integrando todos os 4 serviços + cliente DX11.

---

## 3. Marcos (Milestones) & Uso do Recurso (Exemplo para US$ 7.500)

| Marco | Entregável Concreto | Prazo | Alocação |
| :--- | :--- | :---: | :---: |
| **M1 — Open-Source SDK & PostgreSQL Bridge** | Publicar repositório GitHub público (MIT) com o SDK `.NET + SolanaBridge`, testes de integração PostgreSQL e auditoria de `mintAuthority = null`. | Semana 1–3 | US$ 2.500 |
| **M2 — Beta Público & Infraestrutura** | Hospedar servidor dedicado/VPS + Portal `/tokenomics` & `/web3` com 100+ testadores brasileiros na Solana Devnet (Phantom/Solflare). | Semana 4–6 | US$ 2.500 |
| **M3 — Marketplace P2P & Documentação PT-BR/EN** | Lançar Escrow P2P em `$VR`/SOL Devnet com split automático (30/30/25/15) + guia técnico para desenvolvedores LATAM integrarem Metaplex Core em jogos `.NET`. | Semana 7–10 | US$ 2.500 |

---

## 4. Checklist Antes de Submeter em `https://earn.superteam.fun`
1. **Repositório GitHub público** (limpo, sem `.secrets/` e sem assets proprietários de terceiros — apenas o código da ponte, docs, portal e engine open-source).
2. **Vídeo demo de 2 minutos** (gravar a tela mostrando `/tokenomics`, `/web3` fazendo `Lock & Mint` → Solana Explorer → `Return & Unlock`, e o cliente rodando a 74 FPS).
3. **Carteira Solana (Phantom/Solflare)** e **conta GitHub/X/Discord** do fundador para receber o grant em USDC caso aprovado.
4. **URL de inscrição oficial:** `https://earn.superteam.fun/grants/` (selecionar **Superteam Brazil**).
