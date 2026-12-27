import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Future Mu — S6E3 Web3 Anti-P2W (Solana & Token $VR)",
  description:
    "Servidor Future Mu (Season 6 Episode 3) com economia 100% Anti-P2W, Supply Caps, Token $VR de oferta fixa e NFTs exclusivos para itens FULL na Solana.",
};

const navLinks = [
  { href: "/", label: "Início" },
  { href: "/tokenomics", label: "Tokenomics ($VR)" },
  { href: "/web3", label: "Web3 & Solana" },
  { href: "/registry", label: "Registro & Supply Caps" },
  { href: "/market", label: "Mural & Validadores" },
  { href: "/economy", label: "Economia" },
  { href: "/store", label: "Loja Cosmética" },
  { href: "/admin", label: "Admin" },
];

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, fontFamily: "system-ui, -apple-system, sans-serif", background: "#0b0f17", color: "#e6edf3" }}>
        <header style={{ borderBottom: "1px solid #1f2937", background: "#111827", padding: "0.9rem 1.5rem" }}>
          <div style={{ maxWidth: 1160, margin: "0 auto", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
            <Link href="/" style={{ color: "#f59e0b", fontWeight: 800, textDecoration: "none", fontSize: "1.12rem", letterSpacing: "0.02em" }}>
              FUTURE MU · S6E3 Web3
            </Link>
            <nav style={{ display: "flex", flexWrap: "wrap", gap: "0.95rem" }}>
              {navLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{
                    color: item.href === "/tokenomics" || item.href === "/web3" ? "#38bdf8" : "#cbd5e1",
                    textDecoration: "none",
                    fontSize: "0.9rem",
                    fontWeight: item.href === "/tokenomics" || item.href === "/web3" ? 700 : 500,
                  }}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main style={{ maxWidth: 1160, margin: "0 auto", padding: "1.5rem" }}>{children}</main>
      </body>
    </html>
  );
}
