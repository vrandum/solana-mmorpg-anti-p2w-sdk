import Link from "next/link";
import { loadPhase9Bundle } from "@/lib/phase9Data";
import { NftCatalogTable } from "@/components/NftCatalogTable";

export const metadata = {
  title: "Tokenomics ($VR) & NFTs FULL — Future Mu",
  description:
    "Entenda a economia sustentável e 100% Anti-P2W do Future Mu: oferta fixa de 100 milhões de $VR, zero drop de token por monstros, Supply Caps e catálogo oficial de itens FULL NFT na Solana.",
};

const cardStyle = {
  background: "#111827",
  border: "1px solid #1f2937",
  borderRadius: 12,
  padding: "1.2rem",
} as const;

export default function TokenomicsPage() {
  const { tokenomics, supplyCaps, skus, profiles, categories, deployment } = loadPhase9Bundle();
  const mp = tokenomics.fees.marketplaceSplit;
  const mint = tokenomics.fees.nftBridgeMintSplit;

  return (
    <section style={{ display: "grid", gap: "1.75rem" }}>
      {/* Hero */}
      <div style={{ ...cardStyle, background: "linear-gradient(135deg, #111827 0%, #0f172a 60%, #1e1b4b 100%)", padding: "1.75rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "0.9rem" }}>
          <span style={{ background: "#052e16", border: "1px solid #16a34a", color: "#4ade80", padding: "0.3rem 0.75rem", borderRadius: 999, fontSize: "0.78rem", fontWeight: 700 }}>
            100% ANTI-P2W VERIFICADO
          </span>
          <span style={{ background: "#172554", border: "1px solid #38bdf8", color: "#7dd3fc", padding: "0.3rem 0.75rem", borderRadius: 999, fontSize: "0.78rem", fontWeight: 700 }}>
            REDE SOLANA · TOKEN ${tokenomics.token.symbol}
          </span>
          <span style={{ background: "#451a03", border: "1px solid #f59e0b", color: "#fde68a", padding: "0.3rem 0.75rem", borderRadius: 999, fontSize: "0.78rem", fontWeight: 700 }}>
            OFERTA FIXA: {tokenomics.token.fixedMaxSupply.toLocaleString("pt-BR")} ${tokenomics.token.symbol}
          </span>
        </div>

        <h1 style={{ fontSize: "2rem", margin: "0 0 0.65rem" }}>
          Tokenomics do Future Mu — Como a Economia Gira Sem Inflação
        </h1>
        <p style={{ color: "#cbd5e1", lineHeight: 1.6, maxWidth: 880, margin: 0 }}>
          Diferente de jogos cripto que quebram por imprimir tokens infinitos em monstros, o <strong>Future Mu</strong> segue o modelo de economia real:
          <strong> monstros NUNCA dropam ${tokenomics.token.symbol}</strong>. Jogadores conquistam itens raros no jogo sob tetos rígidos (<em>Supply Caps</em>),
          convertem apenas <strong>itens FULL</strong> em NFTs na Solana e negociam livremente com outros jogadores usando <strong>${tokenomics.token.symbol}</strong>.
        </p>

        <div style={{ marginTop: "1.2rem", display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          <Link href="/web3" style={{ background: "#2563eb", color: "#fff", textDecoration: "none", padding: "0.6rem 1.1rem", borderRadius: 8, fontWeight: 700, fontSize: "0.9rem" }}>
            Conectar Carteira Solana (/web3)
          </Link>
          <a href="#catalogo-full" style={{ background: "#1f2937", color: "#e6edf3", textDecoration: "none", padding: "0.6rem 1.1rem", borderRadius: 8, fontWeight: 600, fontSize: "0.9rem", border: "1px solid #334155" }}>
            Ver os {skus.length} Itens FULL Elegíveis
          </a>
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        <div style={cardStyle}>
          <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>Oferta Máxima Fixa</div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#f59e0b", marginTop: "0.25rem" }}>
            {tokenomics.token.fixedMaxSupply.toLocaleString("pt-BR")} ${tokenomics.token.symbol}
          </div>
          <div style={{ fontSize: "0.8rem", color: "#4ade80", marginTop: "0.3rem" }}>
            Emissão por monstros: {tokenomics.token.monsterDropEmission} (Zero inflação)
          </div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>Taxa do Marketplace P2P</div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#38bdf8", marginTop: "0.25rem" }}>
            {tokenomics.fees.marketplaceP2PPercent}% por venda
          </div>
          <div style={{ fontSize: "0.8rem", color: "#cbd5e1", marginTop: "0.3rem" }}>
            {mp.treasuryPct}% Tesouro · {mp.validatorsPct}% Validadores · {mp.eventsPrizePoolPct}% Eventos · {mp.burnPct}% Burn
          </div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>Taxa de Ponte (Item FULL → NFT)</div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#a855f7", marginTop: "0.25rem" }}>
            {tokenomics.fees.nftBridgeMintFlatVr} ${tokenomics.token.symbol}
          </div>
          <div style={{ fontSize: "0.8rem", color: "#cbd5e1", marginTop: "0.3rem" }}>
            {mint.burnPct}% Queima permanente · {mint.treasuryPct}% Tesouro
          </div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>Loja Cosmética em ${tokenomics.token.symbol}</div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#4ade80", marginTop: "0.25rem" }}>
            {tokenomics.fees.cosmeticsStoreVrDiscountPct}% de desconto
          </div>
          <div style={{ fontSize: "0.8rem", color: "#cbd5e1", marginTop: "0.3rem" }}>
            0% impacto em combate · Pix ou ${tokenomics.token.symbol}
          </div>
        </div>
      </div>

      {/* 5 Pilares */}
      <div>
        <h2 style={{ fontSize: "1.35rem", marginBottom: "0.85rem" }}>Por que a Economia do Future Mu Não Morre nem Fali</h2>
        <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))" }}>
          {[
            {
              title: "1. Zero Impressora de Token",
              body: "Monstros dropam Zen, Joias e equipamentos no servidor. O $VR só circula via negociações reais entre jogadores, prêmios de eventos financiados por taxas e recompensas de validadores.",
            },
            {
              title: "2. Escassez Real (Supply Caps)",
              body: "Asas Lv3, Armas Archangel, Fenrir Dourado e Sets 380 possuem limite fechado por temporada. Quando o teto bate, o item não inunda o mercado e preserva valor real.",
            },
            {
              title: "3. Sumidouros (Sinks) Constantes",
              body: "15% das taxas do Marketplace e 50% das taxas de Mint são queimados permanentemente. Chaos Machine (+10 a +15) e Loja Cosmética mantêm demanda real contínua.",
            },
            {
              title: "4. Receita Real Anti-P2W",
              body: "O servidor se sustenta com Loja 100% Cosmética (Pix/$VR) e taxa de 5% no Marketplace P2P oficial seguro — sem jamais vender itens editados, XP ou poder de combate.",
            },
            {
              title: "5. Proteção Anti-Dupe 1:1",
              body: "O item nunca existe ativo nos dois mundos ao mesmo tempo: conta offline obrigatória, UUID único travado no banco (NftLocked) e liberação só após confirmação final na Solana.",
            },
          ].map((p) => (
            <div key={p.title} style={cardStyle}>
              <h3 style={{ margin: "0 0 0.45rem", fontSize: "1rem", color: "#f8fafc" }}>{p.title}</h3>
              <p style={{ margin: 0, fontSize: "0.88rem", color: "#94a3b8", lineHeight: 1.55 }}>{p.body}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Alocação de 100M $VR */}
      <div style={cardStyle}>
        <h2 style={{ fontSize: "1.3rem", marginTop: 0, marginBottom: "0.9rem" }}>
          Distribuição da Oferta Fixa ({tokenomics.token.fixedMaxSupply.toLocaleString("pt-BR")} ${tokenomics.token.symbol})
        </h2>
        <div style={{ display: "grid", gap: "0.85rem" }}>
          {tokenomics.allocation.map((bucket) => (
            <div key={bucket.key}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem", marginBottom: "0.25rem" }}>
                <strong>{bucket.label}</strong>
                <span style={{ color: "#f59e0b", fontWeight: 700 }}>
                  {bucket.percent}% ({bucket.amountVr.toLocaleString("pt-BR")} ${tokenomics.token.symbol})
                </span>
              </div>
              <div style={{ background: "#0b0f17", height: 10, borderRadius: 999, overflow: "hidden", border: "1px solid #1e293b" }}>
                <div style={{ width: `${bucket.percent}%`, height: "100%", background: "linear-gradient(90deg, #2563eb, #38bdf8)" }} />
              </div>
              <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "0.25rem" }}>{bucket.vestingRule}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Fluxo Anti-Dupe + Supply Caps */}
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))" }}>
        <div style={cardStyle}>
          <h2 style={{ fontSize: "1.2rem", marginTop: 0 }}>Fluxo Anti-Dupe: Jogo ↔ Solana</h2>
          <ol style={{ color: "#cbd5e1", lineHeight: 1.7, paddingLeft: "1.2rem", margin: 0, fontSize: "0.9rem" }}>
            <li><strong>Conquista in-game:</strong> o jogador dropa ou forja um item FULL (com UUID único no registro global).</li>
            <li><strong>Conta offline obrigatória:</strong> jogador desconecta do GameServer e solicita o Lock no Portal Web.</li>
            <li><strong>Validação estrita:</strong> servidor valida perfil FULL (+15, +28, Luck, 6 Exc ou 5 Sockets) e trava o item (<code>NftLocked</code>).</li>
            <li><strong>Mint na Solana:</strong> <code>SolanaBridge</code> cria o NFT na carteira do jogador com o <code>item_uuid</code> gravado on-chain.</li>
            <li><strong>Retorno ao jogo:</strong> o dono devolve o NFT para a ponte → após confirmação na Solana, o servidor destrava o mesmo UUID no baú.</li>
          </ol>
        </div>

        <div style={cardStyle}>
          <h2 style={{ fontSize: "1.2rem", marginTop: 0 }}>Supply Caps — Temporada {supplyCaps.seasonCode}</h2>
          <p style={{ color: "#94a3b8", fontSize: "0.85rem", marginTop: 0 }}>
            Ao atingir o teto, novos itens entram apenas via eventos especiais (<code>{supplyCaps.capReachedBehavior}</code>).
          </p>
          <div style={{ display: "grid", gap: "0.55rem" }}>
            {supplyCaps.caps.map((cap) => (
              <div key={cap.capKey} style={{ display: "flex", justifyContent: "space-between", padding: "0.5rem 0.65rem", background: "#0b0f17", borderRadius: 8, border: "1px solid #1e293b", fontSize: "0.85rem" }}>
                <span>{cap.displayName}</span>
                <strong style={{ color: "#f59e0b", whiteSpace: "nowrap", marginLeft: "0.5rem" }}>Máx. {cap.maxActiveSupply}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Perfis FULL */}
      <div style={cardStyle}>
        <h2 style={{ fontSize: "1.25rem", marginTop: 0, marginBottom: "0.8rem" }}>Regras de Qualificação: O que é um Item FULL?</h2>
        <div style={{ display: "grid", gap: "0.75rem", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
          {Object.entries(profiles).map(([key, prof]) => (
            <div key={key} style={{ background: "#0b0f17", border: "1px solid #1e293b", borderRadius: 8, padding: "0.85rem" }}>
              <div style={{ fontFamily: "monospace", color: "#38bdf8", fontSize: "0.82rem", fontWeight: 700 }}>{key}</div>
              <p style={{ margin: "0.4rem 0 0", fontSize: "0.83rem", color: "#cbd5e1", lineHeight: 1.45 }}>{prof.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Transparência On-Chain */}
      {deployment && (
        <div style={cardStyle}>
          <h2 style={{ fontSize: "1.25rem", marginTop: 0, marginBottom: "0.5rem" }}>Transparência On-Chain (Solana Devnet)</h2>
          <div style={{ fontSize: "0.86rem", color: "#94a3b8", marginBottom: "0.75rem" }}>
            Status atual do ambiente de testes:{" "}
            <strong style={{ color: deployment.status === "PROVISIONED" ? "#4ade80" : "#f59e0b" }}>
              {deployment.status}
            </strong>
          </div>
          <div style={{ display: "grid", gap: "0.45rem", fontSize: "0.85rem" }}>
            <div>
              Carteira Treasury:{" "}
              <a href={deployment.explorerUrls.treasury} target="_blank" rel="noreferrer" style={{ color: "#38bdf8", fontFamily: "monospace" }}>
                {deployment.treasuryPubkey}
              </a>
            </div>
            {deployment.vrTokenMint && deployment.explorerUrls.vrTokenMint && (
              <div>
                Mint do Token $VR:{" "}
                <a href={deployment.explorerUrls.vrTokenMint} target="_blank" rel="noreferrer" style={{ color: "#4ade80", fontFamily: "monospace" }}>
                  {deployment.vrTokenMint}
                </a>
              </div>
            )}
            {deployment.nftCollectionAddress && deployment.explorerUrls.nftCollection && (
              <div>
                Coleção NFT (Full Relics):{" "}
                <a href={deployment.explorerUrls.nftCollection} target="_blank" rel="noreferrer" style={{ color: "#c084fc", fontFamily: "monospace" }}>
                  {deployment.nftCollectionAddress}
                </a>
              </div>
            )}
            {deployment.faucetInstruction && (
              <div style={{ color: "#fbbf24", marginTop: "0.35rem" }}>{deployment.faucetInstruction}</div>
            )}
          </div>
        </div>
      )}

      {/* Catálogo Completo Pesquisável */}
      <div id="catalogo-full">
        <h2 style={{ fontSize: "1.35rem", marginBottom: "0.5rem" }}>
          Catálogo Oficial de Itens FULL Elegíveis a NFT ({skus.length} SKUs)
        </h2>
        <p style={{ color: "#94a3b8", fontSize: "0.9rem", marginTop: 0, marginBottom: "0.9rem" }}>
          Somente itens desta lista com qualificação 100% FULL podem ser convertidos em NFT. Novos itens poderão ser adicionados nas próximas temporadas sem alterar os itens existentes.
        </p>
        <NftCatalogTable skus={skus} categories={categories} />
      </div>
    </section>
  );
}
