import Link from "next/link";
import { loadPhase9Bundle } from "@/lib/phase9Data";
import { SolanaWeb3Panel } from "@/components/SolanaWeb3Panel";

export const metadata = {
  title: "Web3 & Ponte Solana — Future Mu",
  description:
    "Conecte sua carteira Solana (Phantom ou Solflare), vincule à sua conta do Future Mu e valide itens FULL para mint na coleção Full Relics.",
};

export default function Web3Page() {
  const { deployment } = loadPhase9Bundle();

  return (
    <section>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "1.75rem", margin: 0 }}>Painel Web3 & Ponte Solana (Devnet)</h1>
          <p style={{ color: "#94a3b8", margin: "0.35rem 0 0" }}>
            Vincule sua carteira Solana com assinatura gratuita Ed25519, consulte seu saldo de <strong>$VR</strong> e teste a elegibilidade de itens FULL.
          </p>
        </div>
        <Link href="/tokenomics" style={{ color: "#38bdf8", textDecoration: "none", fontWeight: 700, fontSize: "0.9rem" }}>
          Ler Tokenomics completo →
        </Link>
      </div>

      <SolanaWeb3Panel deployment={deployment} />
    </section>
  );
}
