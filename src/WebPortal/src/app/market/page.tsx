import { fetchPlatformJson } from "@/lib/platformApi";
import { MarketplaceVrPanel } from "@/components/MarketplaceVrPanel";

type Validator = {
  validatorId: string;
  accountName: string;
  type: number | string;
  stakeZen: number;
  reputationScore: number;
  status: number | string;
  completedTrades: number;
};

type Listing = {
  listingId: string;
  sellerAccount: string;
  itemUuid: string;
  itemTitle: string;
  askingPriceZen: number;
  status: string;
};

const fallbackValidators: Validator[] = [
  { validatorId: "VAL-OFFICIAL-01", accountName: "validator_official_1", type: "Official", stakeZen: 0, reputationScore: 100, status: "Active", completedTrades: 0 },
  { validatorId: "VAL-OFFICIAL-02", accountName: "validator_official_2", type: "Official", stakeZen: 0, reputationScore: 100, status: "Active", completedTrades: 0 },
];

export default async function MarketPage() {
  const { data: validators } = await fetchPlatformJson<Validator[]>("/api/v1/escrow/validators", fallbackValidators);
  const { data: listings } = await fetchPlatformJson<Listing[]>("/api/v1/economy/listings", []);

  return (
    <section>
      <h1 style={{ fontSize: "1.75rem", marginBottom: "0.5rem" }}>Mural de Ofertas &amp; Validadores em Custódia</h1>
      <p style={{ color: "#94a3b8", marginBottom: "1.5rem" }}>
        Trocas diretas (<code>0x36</code>) e lojas pessoais diretas (<code>0x3F</code>) são desativadas. Todas as negociações passam pelo Cofre de Custódia atômico com validação e taxa transparente (5% Zen: 50% burn, 30% validador, 20% tesouraria).
      </p>

      <h2 style={{ fontSize: "1.2rem", marginBottom: "0.75rem" }}>Validadores Ativos</h2>
      <div style={{ display: "grid", gap: "1rem", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", marginBottom: "2rem" }}>
        {validators.map((v) => (
          <div key={v.validatorId} style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem" }}>
            <div style={{ color: "#22c55e", fontWeight: 700 }}>{v.validatorId}</div>
            <div style={{ fontSize: "0.9rem", color: "#cbd5e1", marginTop: "0.3rem" }}>Conta: {v.accountName}</div>
            <div style={{ fontSize: "0.85rem", color: "#94a3b8", marginTop: "0.3rem" }}>
              Reputação: {v.reputationScore} · Trades liquidados: {v.completedTrades}
            </div>
          </div>
        ))}
      </div>

      <h2 style={{ fontSize: "1.2rem", marginBottom: "0.75rem" }}>Ofertas Abertas no Mural</h2>
      {listings.length === 0 ? (
        <div style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1.2rem", color: "#94a3b8" }}>
          Nenhuma oferta aberta no momento. Publique um item rastreado via API ou portal autenticado para iniciar um Escrow.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "0.8rem" }}>
          {listings.map((l) => (
            <div key={l.listingId} style={{ background: "#111827", border: "1px solid #1f2937", borderRadius: 10, padding: "1rem", display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
              <div>
                <strong>{l.itemTitle}</strong>
                <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>Vendedor: {l.sellerAccount} · UUID: {l.itemUuid}</div>
              </div>
              <div style={{ color: "#f59e0b", fontWeight: 700 }}>{l.askingPriceZen.toLocaleString("pt-BR")} Zen</div>
            </div>
          ))}
        </div>
      )}

      <MarketplaceVrPanel />
    </section>
  );
}
