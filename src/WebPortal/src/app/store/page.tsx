import { CosmeticsStorePanel } from "@/components/CosmeticsStorePanel";

export default function StorePage() {
  return (
    <section>
      <div style={{ display: "inline-block", background: "#052e16", border: "1px solid #16a34a", color: "#4ade80", padding: "0.35rem 0.75rem", borderRadius: 999, fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.8rem" }}>
        SELO ZERO PAY-TO-WIN VERIFICADO POR TESTES INVARIANTES
      </div>
      <h1 style={{ fontSize: "1.75rem", marginBottom: "0.5rem" }}>Loja Oficial 100% Cosmética (Pix &amp; $VR com -10%)</h1>
      <p style={{ color: "#94a3b8", marginBottom: "1.5rem" }}>
        Nenhum item desta loja altera dano, defesa, HP, SD, velocidade de ataque, taxa de drop ou experiência. Pagamento instantâneo via Pix ou em <strong>$VR</strong> com <strong>10% de desconto</strong>.
      </p>

      <CosmeticsStorePanel />
    </section>
  );
}
