"use client";

import { useEffect, useState } from "react";
import type { DevnetDeploymentData } from "@/lib/phase9Data";

interface BridgeRecord {
  bridgeId: string;
  accountName: string;
  characterName?: string;
  itemUuid: string;
  itemName: string;
  sku: string;
  tier: string;
  ownerWallet: string;
  assetAddress: string;
  status: "Minted" | "ReturnedToGame";
  itemStatusInGame: "NftLocked" | "Active";
  inGameLockSynced?: boolean;
  inGameLockLocation?: string;
  inGameLockSlot?: number;
  inGameRestoredLocation?: string;
  inGameRestoredSlot?: number;
  explorerAssetUrl: string;
  explorerMintTxUrl: string;
  explorerReturnTxUrl?: string;
  feeSplit: { totalVr: number; burnVr: number; treasuryVr: number };
  mintedAtUtc: string;
  returnedAtUtc?: string;
}

interface BridgeSummaryResponse {
  stats: {
    totalBridges: number;
    activeMintedCount: number;
    returnedCount: number;
    totalFeeBurnedVr: number;
    totalFeeTreasuryVr: number;
  };
  bridges: BridgeRecord[];
}

interface SolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toString(): string };
  connect: () => Promise<{ publicKey: { toString(): string } }>;
  disconnect?: () => Promise<void>;
  signMessage?: (message: Uint8Array, display?: string) => Promise<{ signature: Uint8Array } | Uint8Array>;
}

declare global {
  interface Window {
    solana?: SolanaProvider;
    solflare?: SolanaProvider;
  }
}

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function toBase58(bytes: Uint8Array): string {
  let digits = [0];
  for (let i = 0; i < bytes.length; i++) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let res = "";
  for (let i = 0; i < bytes.length && bytes[i] === 0; i++) res += "1";
  for (let i = digits.length - 1; i >= 0; i--) res += BASE58_ALPHABET[digits[i]];
  return res;
}

const BRIDGE_BASE = process.env.NEXT_PUBLIC_SOLANA_BRIDGE_URL ?? "http://127.0.0.1:8095";

export function SolanaWeb3Panel({ deployment }: { deployment: DevnetDeploymentData | null }) {
  const [walletAddress, setWalletAddress] = useState<string>("");
  const [walletName, setWalletName] = useState<string>("");
  const [accountName, setAccountName] = useState<string>("test0");
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [balanceInfo, setBalanceInfo] = useState<{ solBalance: number; vrBalance: number } | null>(null);

  // Simulador de elegibilidade FULL
  const [itemGroup, setItemGroup] = useState<number>(12);
  const [itemNumber, setItemNumber] = useState<number>(36);
  const [level, setLevel] = useState<number>(15);
  const [lifeOption, setLifeOption] = useState<number>(28);
  const [hasLuck, setHasLuck] = useState<boolean>(true);
  const [excCount, setExcCount] = useState<number>(4);
  const [hasOption380, setHasOption380] = useState<boolean>(false);
  const [socketCount, setSocketCount] = useState<number>(0);
  const [isOffline, setIsOffline] = useState<boolean>(true);
  const [originSource, setOriginSource] = useState<string>("ChaosMachine");
  const [eligibilityResult, setEligibilityResult] = useState<string>("");
  const [bridgeBusy, setBridgeBusy] = useState<boolean>(false);
  const [bridgeSummary, setBridgeSummary] = useState<BridgeSummaryResponse | null>(null);
  const [bridgeNotice, setBridgeNotice] = useState<string>("");

  // Leitura real de itens FULL do personagem no OpenMU
  interface LiveFullItem {
    itemUuid: string;
    itemName: string;
    itemGroup: number;
    itemNumber: number;
    level: number;
    lifeOption: number;
    hasLuck: boolean;
    supportsSkill: boolean;
    hasSkill: boolean;
    excellentOptionCount: number;
    socketCount: number;
    slot: number;
    location: string;
  }
  const [charSearchName, setCharSearchName] = useState<string>("test0Dl");
  const [liveCharInfo, setLiveCharInfo] = useState<{
    accountName: string;
    characterName: string;
    characterClass: string;
    isAccountOffline: boolean;
    items: LiveFullItem[];
  } | null>(null);
  const [liveCharMsg, setLiveCharMsg] = useState<string>("");

  async function handleLoadCharacterFullItems() {
    setLiveCharMsg(`Consultando itens FULL de '${charSearchName}' no servidor OpenMU...`);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/character/${encodeURIComponent(charSearchName.trim())}/full-items`);
      const data = await res.json();
      if (!res.ok) {
        setLiveCharInfo(null);
        setLiveCharMsg(`Não encontrado: ${data.error ?? res.status}`);
        return;
      }
      setLiveCharInfo(data);
      setAccountName(data.accountName);
      setLiveCharMsg(`${data.fullItemCount} item(ns) FULL encontrados em ${data.characterName} (${data.characterClass}) — Conta ${data.isAccountOffline ? "OFFLINE (pronta p/ mint)" : "ONLINE (deslogue para mintar)"}.`);
    } catch (err) {
      setLiveCharMsg(`Erro ao consultar OpenMU via SolanaBridge: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function handleMintLiveFullItem(item: LiveFullItem) {
    if (!liveCharInfo) return;
    setBridgeBusy(true);
    setBridgeNotice(`Mintando '${item.itemName} +${item.level} FULL' na Solana Devnet...`);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/nft/lock-and-mint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountName: liveCharInfo.accountName,
          characterName: liveCharInfo.characterName,
          syncInGameLock: true,
          ownerWallet: walletAddress || undefined,
          candidate: {
            itemUuid: item.itemUuid,
            itemName: item.itemName,
            itemGroup: item.itemGroup,
            itemNumber: item.itemNumber,
            level: item.level,
            lifeOption: item.lifeOption,
            hasLuck: item.hasLuck,
            supportsSkill: item.supportsSkill,
            hasSkill: item.hasSkill,
            excellentOptionCount: item.excellentOptionCount,
            hasOption380: false,
            socketCount: item.socketCount,
            originSource: "BossDrop",
            status: "Active",
            isAccountOffline: liveCharInfo.isAccountOffline,
          },
        }),
      });
      const data = (await res.json()) as { record?: BridgeRecord; error?: string };
      if (res.ok && data.record) {
        setBridgeNotice(`NFT FULL '${data.record.itemName}' mintado na Solana Devnet e bloqueado em custódia no PostgreSQL! Asset: ${data.record.assetAddress}`);
        await refreshBridges();
        await handleLoadCharacterFullItems();
      } else {
        setBridgeNotice(`Mint recusado: ${data.error ?? res.status}`);
      }
    } catch (err) {
      setBridgeNotice(`Erro ao mintar item FULL: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBridgeBusy(false);
    }
  }

  async function refreshBridges() {
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/nft/bridges`);
      if (res.ok) {
        setBridgeSummary((await res.json()) as BridgeSummaryResponse);
      }
    } catch {
      // SolanaBridge pode estar offline em build estático
    }
  }

  useEffect(() => {
    void refreshBridges();
  }, []);

  function getProvider(): { provider: SolanaProvider; label: string } | null {
    if (typeof window === "undefined") return null;
    if (window.solana?.isPhantom) return { provider: window.solana, label: "Phantom" };
    if (window.solflare?.isSolflare) return { provider: window.solflare, label: "Solflare" };
    if (window.solana) return { provider: window.solana, label: "Solana Wallet" };
    return null;
  }

  async function handleConnect() {
    const detected = getProvider();
    if (!detected) {
      setStatusMsg("Nenhuma extensão Phantom ou Solflare detectada neste navegador. Instale a Phantom e mude para Devnet.");
      return;
    }
    try {
      const resp = await detected.provider.connect();
      const pubkey = resp.publicKey?.toString() ?? detected.provider.publicKey?.toString() ?? "";
      setWalletAddress(pubkey);
      setWalletName(detected.label);
      setStatusMsg(`Carteira ${detected.label} conectada: ${pubkey}`);

      const balRes = await fetch(`${BRIDGE_BASE}/api/solana/vr/balance/${encodeURIComponent(pubkey)}`);
      if (balRes.ok) {
        const data = (await balRes.json()) as { solBalance: number; vrBalance: number };
        setBalanceInfo(data);
      }
    } catch (err) {
      setStatusMsg(`Falha ao conectar carteira: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function handleLinkWallet() {
    const detected = getProvider();
    if (!detected || !walletAddress) {
      setStatusMsg("Conecte sua carteira Solana primeiro.");
      return;
    }
    if (!detected.provider.signMessage) {
      setStatusMsg("Esta carteira não suporta signMessage (Ed25519).");
      return;
    }
    try {
      const chRes = await fetch(`${BRIDGE_BASE}/api/solana/wallet/challenge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountName, walletPubkey: walletAddress }),
      });
      const challenge = (await chRes.json()) as { nonce: string; message: string; error?: string };
      if (!chRes.ok) {
        setStatusMsg(`Erro ao gerar challenge: ${challenge.error ?? chRes.status}`);
        return;
      }

      const encoded = new TextEncoder().encode(challenge.message);
      const signed = await detected.provider.signMessage(encoded, "utf8");
      const sigBytes = signed instanceof Uint8Array ? signed : signed.signature;
      const sigBase58 = toBase58(sigBytes);

      const verRes = await fetch(`${BRIDGE_BASE}/api/solana/wallet/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nonce: challenge.nonce, walletPubkey: walletAddress, signature: sigBase58 }),
      });
      const ver = (await verRes.json()) as { verified?: boolean; error?: string };
      if (verRes.ok && ver.verified) {
        setStatusMsg(`Conta '${accountName}' vinculada com assinatura Ed25519 verificada!`);
      } else {
        setStatusMsg(`Verificação rejeitada: ${ver.error ?? verRes.status}`);
      }
    } catch (err) {
      setStatusMsg(`Erro na vinculação (confirme se SolanaBridge está rodando em ${BRIDGE_BASE}): ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function buildCandidatePayload(itemUuid: string) {
    return {
      itemUuid,
      itemGroup,
      itemNumber,
      level,
      lifeOption,
      hasLuck,
      supportsSkill: itemGroup <= 5,
      hasSkill: itemGroup <= 5,
      excellentOptionCount: excCount,
      hasOption380,
      socketCount,
      specialOption: itemGroup === 13 && itemNumber === 37 ? "GoldFenrir" : null,
      originSource,
      status: "Active" as const,
      isAccountOffline: isOffline,
    };
  }

  async function handleCheckEligibility() {
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/nft/check-eligibility`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildCandidatePayload("11111111-2222-3333-4444-555555555555")),
      });
      const data = await res.json();
      setEligibilityResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setEligibilityResult(`SolanaBridge offline em ${BRIDGE_BASE}. Inicie com: cd src/SolanaBridge && npm run dev\nErro: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function handleLockAndMint() {
    setBridgeBusy(true);
    setBridgeNotice("Enviando transação Lock & Mint real para a Solana Devnet...");
    try {
      const generatedUuid =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `11111111-2222-4333-8444-${Date.now().toString().padStart(12, "0").slice(-12)}`;
      const res = await fetch(`${BRIDGE_BASE}/api/solana/nft/lock-and-mint`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountName,
          ownerWallet: walletAddress || undefined,
          candidate: buildCandidatePayload(generatedUuid),
        }),
      });
      const data = (await res.json()) as { record?: BridgeRecord; error?: string; details?: unknown };
      setEligibilityResult(JSON.stringify(data, null, 2));
      if (res.ok && data.record) {
        setBridgeNotice(
          `NFT FULL criado na Solana Devnet! Asset: ${data.record.assetAddress} (item no jogo travado como NftLocked).`,
        );
        await refreshBridges();
      } else {
        setBridgeNotice(`Lock & Mint bloqueado: ${data.error ?? res.status}`);
      }
    } catch (err) {
      setBridgeNotice(`Erro no Lock & Mint: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBridgeBusy(false);
    }
  }

  async function handleReturnAndUnlock(assetAddress: string) {
    setBridgeBusy(true);
    setBridgeNotice(`Executando Return & Unlock (burn on-chain) para ${assetAddress}...`);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/nft/return-and-unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetAddress }),
      });
      const data = (await res.json()) as { record?: BridgeRecord; error?: string };
      if (res.ok && data.record) {
        const restoreTxt = data.record.inGameRestoredLocation
          ? ` Restaurado em ${data.record.inGameRestoredLocation} (slot ${data.record.inGameRestoredSlot}).`
          : "";
        setBridgeNotice(`NFT devolvido ao jogo com sucesso! Item destravado (Active).${restoreTxt}`);
        await refreshBridges();
        if (liveCharInfo) {
          await handleLoadCharacterFullItems();
        }
      } else {
        setBridgeNotice(`Return & Unlock recusado: ${data.error ?? res.status}`);
      }
    } catch (err) {
      setBridgeNotice(`Erro no Return & Unlock: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBridgeBusy(false);
    }
  }

  async function handleClaimTestVr() {
    if (!walletAddress) {
      setStatusMsg("Conecte uma carteira Phantom/Solflare primeiro para receber 100 $VR de teste.");
      return;
    }
    setBridgeBusy(true);
    try {
      const res = await fetch(`${BRIDGE_BASE}/api/solana/vr/devnet-faucet`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletPubkey: walletAddress }),
      });
      const data = (await res.json()) as { claimed?: boolean; claim?: { txSignature: string }; error?: string };
      if (res.ok && data.claimed) {
        setStatusMsg(`100 $VR de teste enviados na Devnet! TX: ${data.claim?.txSignature}`);
        const balRes = await fetch(`${BRIDGE_BASE}/api/solana/vr/balance/${encodeURIComponent(walletAddress)}`);
        if (balRes.ok) {
          setBalanceInfo((await balRes.json()) as { solBalance: number; vrBalance: number });
        }
      } else {
        setStatusMsg(`Faucet $VR Devnet: ${data.error ?? res.status}`);
      }
    } catch (err) {
      setStatusMsg(`Erro ao solicitar $VR de teste: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBridgeBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "1.25rem" }}>
      {/* Conexão de Carteira */}
      <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: "1.25rem" }}>
        <h2 style={{ marginTop: 0, fontSize: "1.2rem" }}>1. Conectar & Vincular Carteira Solana (Ed25519)</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center", marginBottom: "0.85rem" }}>
          <button
            type="button"
            onClick={handleConnect}
            style={{ background: "#7c3aed", color: "#fff", border: 0, borderRadius: 8, padding: "0.6rem 1.1rem", fontWeight: 700, cursor: "pointer" }}
          >
            {walletAddress ? `Conectado (${walletName})` : "Conectar Phantom / Solflare"}
          </button>
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="Conta no Future Mu (ex: test0)"
            style={{ background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 8, padding: "0.55rem 0.75rem" }}
          />
          <button
            type="button"
            onClick={handleLinkWallet}
            disabled={!walletAddress}
            style={{
              background: walletAddress ? "#059669" : "#334155",
              color: "#fff",
              border: 0,
              borderRadius: 8,
              padding: "0.6rem 1.1rem",
              fontWeight: 700,
              cursor: walletAddress ? "pointer" : "not-allowed",
            }}
          >
            Assinar e Vincular Conta (Grátis)
          </button>
          <button
            type="button"
            onClick={handleClaimTestVr}
            disabled={!walletAddress || bridgeBusy}
            style={{
              background: walletAddress && !bridgeBusy ? "#d97706" : "#334155",
              color: "#fff",
              border: 0,
              borderRadius: 8,
              padding: "0.6rem 1.1rem",
              fontWeight: 700,
              cursor: walletAddress && !bridgeBusy ? "pointer" : "not-allowed",
            }}
          >
            Receber 100 $VR Teste (Devnet)
          </button>
        </div>

        {balanceInfo && (
          <div style={{ display: "flex", gap: "1.5rem", fontSize: "0.9rem", color: "#cbd5e1", marginBottom: "0.5rem" }}>
            <span>SOL Devnet: <strong style={{ color: "#38bdf8" }}>{balanceInfo.solBalance.toFixed(4)} SOL</strong></span>
            <span>Saldo $VR: <strong style={{ color: "#f59e0b" }}>{balanceInfo.vrBalance.toLocaleString("pt-BR")} $VR</strong></span>
          </div>
        )}
        {statusMsg && (
          <div style={{ background: "#0b0f17", border: "1px solid #1e293b", borderRadius: 8, padding: "0.65rem 0.85rem", fontSize: "0.86rem", color: "#fde68a" }}>
            {statusMsg}
          </div>
        )}
      </div>

      {/* Status Devnet */}
      <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: "1.25rem" }}>
        <h2 style={{ marginTop: 0, fontSize: "1.2rem" }}>2. Contratos e Endereços Solana Devnet</h2>
        {deployment ? (
          <div style={{ display: "grid", gap: "0.45rem", fontSize: "0.88rem" }}>
            <div>Status: <strong style={{ color: deployment.status === "PROVISIONED" ? "#4ade80" : "#f59e0b" }}>{deployment.status}</strong></div>
            <div>
              Treasury:{" "}
              <a href={deployment.explorerUrls.treasury} target="_blank" rel="noreferrer" style={{ color: "#38bdf8", fontFamily: "monospace" }}>
                {deployment.treasuryPubkey}
              </a>
            </div>
            {deployment.vrTokenMint && deployment.explorerUrls.vrTokenMint && (
              <div>
                Token $VR Mint:{" "}
                <a href={deployment.explorerUrls.vrTokenMint} target="_blank" rel="noreferrer" style={{ color: "#4ade80", fontFamily: "monospace" }}>
                  {deployment.vrTokenMint}
                </a>
              </div>
            )}
            {deployment.nftCollectionAddress && deployment.explorerUrls.nftCollection && (
              <div>
                Coleção NFT Full Relics:{" "}
                <a href={deployment.explorerUrls.nftCollection} target="_blank" rel="noreferrer" style={{ color: "#c084fc", fontFamily: "monospace" }}>
                  {deployment.nftCollectionAddress}
                </a>
              </div>
            )}
            {deployment.faucetInstruction && (
              <div style={{ marginTop: "0.35rem", color: "#fbbf24" }}>{deployment.faucetInstruction}</div>
            )}
          </div>
        ) : (
          <div style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
            Execute <code>npm run provision:devnet</code> em <code>src/SolanaBridge</code> para gerar os endereços Devnet.
          </div>
        )}
      </div>

      {/* Meus Itens FULL Reais do OpenMU */}
      <div style={{ background: "#111827", border: "1px solid #4c1d95", borderRadius: 12, padding: "1.25rem" }}>
        <h2 style={{ marginTop: 0, fontSize: "1.2rem", color: "#e9d5ff" }}>
          2B. Meus Itens FULL no Jogo (OpenMU Ao Vivo → Mintar NFT Solana Devnet)
        </h2>
        <p style={{ color: "#94a3b8", fontSize: "0.86rem", marginTop: 0 }}>
          Carrega os itens <strong>FULL (6+ opts / Sovereign Void / Asas Lv3–Lv5)</strong> diretamente do seu personagem no servidor OpenMU e permite mintar como NFT real na coleção Metaplex Core.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.65rem", alignItems: "center", marginBottom: "0.75rem" }}>
          <input
            type="text"
            value={charSearchName}
            onChange={(e) => setCharSearchName(e.target.value)}
            placeholder="Personagem (ex: test0Dl ou VRANDUM)"
            style={{ background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 8, padding: "0.55rem 0.75rem", minWidth: 220 }}
          />
          <button
            type="button"
            onClick={handleLoadCharacterFullItems}
            style={{ background: "#7c3aed", color: "#fff", border: 0, borderRadius: 8, padding: "0.58rem 1.05rem", fontWeight: 700, cursor: "pointer" }}
          >
            Carregar Itens FULL do Personagem
          </button>
        </div>
        {liveCharMsg && (
          <div style={{ background: "#0b0f17", border: "1px solid #1e293b", borderRadius: 8, padding: "0.6rem 0.85rem", fontSize: "0.84rem", color: "#fde68a", marginBottom: "0.75rem" }}>
            {liveCharMsg}
          </div>
        )}
        {liveCharInfo && liveCharInfo.items.length > 0 && (
          <div style={{ display: "grid", gap: "0.6rem", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {liveCharInfo.items.slice(0, 18).map((it) => (
              <div key={it.itemUuid} style={{ background: "#0b0f17", border: "1px solid #312e81", borderRadius: 10, padding: "0.75rem", display: "grid", gap: "0.35rem" }}>
                <div style={{ fontWeight: 700, color: "#e9d5ff", fontSize: "0.92rem" }}>
                  {it.itemName} +{it.level}
                </div>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>
                  {it.location} (slot {it.slot}) · {it.excellentOptionCount} Exc opts · {it.hasLuck ? "Luck" : "Sem Luck"} · Life +{it.lifeOption}
                </div>
                <button
                  type="button"
                  disabled={bridgeBusy || !liveCharInfo.isAccountOffline}
                  onClick={() => handleMintLiveFullItem(it)}
                  style={{
                    marginTop: "0.25rem",
                    background: !bridgeBusy && liveCharInfo.isAccountOffline ? "#059669" : "#334155",
                    color: "#fff",
                    border: 0,
                    borderRadius: 6,
                    padding: "0.45rem 0.75rem",
                    fontWeight: 700,
                    fontSize: "0.8rem",
                    cursor: !bridgeBusy && liveCharInfo.isAccountOffline ? "pointer" : "not-allowed",
                  }}
                >
                  {liveCharInfo.isAccountOffline ? "Mintar NFT FULL na Solana Devnet" : "Deslogue do jogo p/ Mintar (Anti-Dupe)"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Validador de Elegibilidade FULL */}
      <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: "1.25rem" }}>
        <h2 style={{ marginTop: 0, fontSize: "1.2rem" }}>3. Testar Regra Anti-Dupe / Item FULL na Ponte</h2>
        <p style={{ color: "#94a3b8", fontSize: "0.86rem", marginTop: 0 }}>
          Teste um item contra a API real do <code>SolanaBridge</code> (ex.: <code>12:36</code> = Wing of Storm Lv3, <code>0:22</code> = Bone Blade 380, <code>0:0</code> = Kris comum bloqueado).
        </p>
        <div style={{ display: "grid", gap: "0.65rem", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", marginBottom: "0.85rem", fontSize: "0.85rem" }}>
          <label>Grupo <input type="number" value={itemGroup} onChange={(e) => setItemGroup(Number(e.target.value))} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
          <label>Número <input type="number" value={itemNumber} onChange={(e) => setItemNumber(Number(e.target.value))} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
          <label>Nível (+) <input type="number" value={level} onChange={(e) => setLevel(Number(e.target.value))} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
          <label>Adicional Life <input type="number" value={lifeOption} onChange={(e) => setLifeOption(Number(e.target.value))} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
          <label>Opções Exc <input type="number" value={excCount} onChange={(e) => setExcCount(Number(e.target.value))} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
          <label>Sockets <input type="number" value={socketCount} onChange={(e) => setSocketCount(Number(e.target.value))} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }} /></label>
          <label>Origem
            <select value={originSource} onChange={(e) => setOriginSource(e.target.value)} style={{ width: "100%", background: "#0b0f17", color: "#e6edf3", border: "1px solid #334155", borderRadius: 6, padding: "0.4rem" }}>
              <option value="ChaosMachine">ChaosMachine</option>
              <option value="BossDrop">BossDrop</option>
              <option value="EventReward">EventReward</option>
              <option value="WebShop">WebShop (bloqueado)</option>
            </select>
          </label>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", marginBottom: "0.85rem", fontSize: "0.86rem" }}>
          <label><input type="checkbox" checked={hasLuck} onChange={(e) => setHasLuck(e.target.checked)} /> Possui Luck</label>
          <label><input type="checkbox" checked={hasOption380} onChange={(e) => setHasOption380(e.target.checked)} /> Possui Opção 380 PvP</label>
          <label><input type="checkbox" checked={isOffline} onChange={(e) => setIsOffline(e.target.checked)} /> Conta Offline (anti-dupe)</label>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          <button
            type="button"
            onClick={handleCheckEligibility}
            disabled={bridgeBusy}
            style={{ background: "#2563eb", color: "#fff", border: 0, borderRadius: 8, padding: "0.55rem 1rem", fontWeight: 700, cursor: "pointer" }}
          >
            Validar Elegibilidade FULL na Ponte
          </button>
          <button
            type="button"
            onClick={handleLockAndMint}
            disabled={bridgeBusy}
            style={{ background: bridgeBusy ? "#334155" : "#059669", color: "#fff", border: 0, borderRadius: 8, padding: "0.55rem 1rem", fontWeight: 700, cursor: bridgeBusy ? "wait" : "pointer" }}
          >
            {bridgeBusy ? "Processando na Solana Devnet..." : "Executar Lock & Mint Real (Devnet)"}
          </button>
        </div>
        {bridgeNotice && (
          <div style={{ marginTop: "0.75rem", background: "#0b0f17", border: "1px solid #1e293b", borderRadius: 8, padding: "0.65rem 0.85rem", fontSize: "0.86rem", color: "#93c5fd" }}>
            {bridgeNotice}
          </div>
        )}
        {eligibilityResult && (
          <pre style={{ marginTop: "0.85rem", background: "#0b0f17", border: "1px solid #1e293b", borderRadius: 8, padding: "0.85rem", overflowX: "auto", fontSize: "0.82rem", color: "#e2e8f0" }}>
            {eligibilityResult}
          </pre>
        )}
      </div>

      {/* Histórico da Ponte NFT */}
      <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 12, padding: "1.25rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, fontSize: "1.2rem" }}>4. Ponte Anti-Dupe Ativa (Lock &amp; Mint ↔ Return &amp; Unlock)</h2>
          <button
            type="button"
            onClick={() => void refreshBridges()}
            style={{ background: "#1f2937", color: "#e2e8f0", border: "1px solid #334155", borderRadius: 8, padding: "0.4rem 0.8rem", fontSize: "0.82rem", cursor: "pointer" }}
          >
            Atualizar Ledger
          </button>
        </div>
        {bridgeSummary ? (
          <>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "1.25rem", margin: "0.85rem 0", fontSize: "0.86rem", color: "#cbd5e1" }}>
              <span>NFTs Ativos (NftLocked): <strong style={{ color: "#c084fc" }}>{bridgeSummary.stats.activeMintedCount}</strong></span>
              <span>Devolvidos ao Jogo: <strong style={{ color: "#4ade80" }}>{bridgeSummary.stats.returnedCount}</strong></span>
              <span>Taxa Queimada (50%): <strong style={{ color: "#f87171" }}>{bridgeSummary.stats.totalFeeBurnedVr} $VR</strong></span>
              <span>Taxa Treasury (50%): <strong style={{ color: "#fbbf24" }}>{bridgeSummary.stats.totalFeeTreasuryVr} $VR</strong></span>
            </div>
            {bridgeSummary.bridges.length === 0 ? (
              <p style={{ color: "#94a3b8", fontSize: "0.88rem", marginBottom: 0 }}>
                Nenhum item mintado pela ponte ainda. Clique em <strong>Executar Lock &amp; Mint Real (Devnet)</strong> acima para testar ponta a ponta.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {bridgeSummary.bridges.map((b) => (
                  <div key={b.bridgeId} style={{ background: "#0b0f17", border: "1px solid #1e293b", borderRadius: 10, padding: "0.85rem", display: "grid", gap: "0.35rem", fontSize: "0.84rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
                      <strong>{b.itemName} <span style={{ color: "#94a3b8" }}>({b.sku} · {b.tier})</span></strong>
                      <span style={{ color: b.status === "Minted" ? "#c084fc" : "#4ade80", fontWeight: 700 }}>
                        {b.status === "Minted" ? "Minted (NftLocked no Jogo)" : "ReturnedToGame (Active no Jogo)"}
                      </span>
                    </div>
                    <div style={{ color: "#94a3b8", fontFamily: "monospace", fontSize: "0.78rem" }}>
                      UUID: {b.itemUuid} · Conta: {b.accountName}{b.characterName ? ` (${b.characterName})` : ""}
                      {b.inGameLockSynced && (
                        <span style={{ color: "#38bdf8" }}>
                          {b.status === "Minted"
                            ? ` · DB Custody (${b.inGameLockLocation ?? "DB"} slot ${b.inGameLockSlot ?? "?"})`
                            : ` · Restaurado no DB (${b.inGameRestoredLocation ?? "Vault"} slot ${b.inGameRestoredSlot ?? "?"})`}
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "center" }}>
                      <a href={b.explorerAssetUrl} target="_blank" rel="noreferrer" style={{ color: "#38bdf8" }}>
                        Ver NFT no Explorer
                      </a>
                      <a href={b.explorerMintTxUrl} target="_blank" rel="noreferrer" style={{ color: "#a78bfa" }}>
                        TX Mint
                      </a>
                      {b.explorerReturnTxUrl && (
                        <a href={b.explorerReturnTxUrl} target="_blank" rel="noreferrer" style={{ color: "#4ade80" }}>
                          TX Return/Burn
                        </a>
                      )}
                      {b.status === "Minted" && (
                        <button
                          type="button"
                          onClick={() => void handleReturnAndUnlock(b.assetAddress)}
                          disabled={bridgeBusy}
                          style={{ marginLeft: "auto", background: "#b91c1c", color: "#fff", border: 0, borderRadius: 6, padding: "0.35rem 0.75rem", fontSize: "0.8rem", fontWeight: 700, cursor: "pointer" }}
                        >
                          Devolver ao Jogo (Return &amp; Unlock)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <p style={{ color: "#94a3b8", fontSize: "0.88rem", marginTop: "0.75rem", marginBottom: 0 }}>
            Aguardando conexão com <code>SolanaBridge</code> em <code>{BRIDGE_BASE}</code>.
          </p>
        )}
      </div>
    </div>
  );
}
