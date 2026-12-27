import crypto from "node:crypto";
import bs58 from "bs58";
import nacl from "tweetnacl";

export interface WalletChallenge {
  accountName: string;
  walletPubkey: string;
  nonce: string;
  message: string;
  expiresAtUtc: string;
}

export function createWalletLinkChallenge(accountName: string, walletPubkey: string): WalletChallenge {
  const nonce = crypto.randomBytes(16).toString("hex");
  const expiresAtUtc = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const message = [
    "Future Mu — Vinculação de Carteira Solana (Anti-P2W)",
    `Conta: ${accountName}`,
    `Carteira: ${walletPubkey}`,
    `Nonce: ${nonce}`,
    `Expira: ${expiresAtUtc}`,
    "Esta assinatura é gratuita e não movimenta fundos.",
  ].join("\n");

  return { accountName, walletPubkey, nonce, message, expiresAtUtc };
}

export function verifyEd25519WalletSignature(
  walletPubkeyBase58: string,
  message: string,
  signatureBase58: string,
): boolean {
  try {
    const pubkeyBytes = bs58.decode(walletPubkeyBase58);
    const sigBytes = bs58.decode(signatureBase58);
    if (pubkeyBytes.length !== 32 || sigBytes.length !== 64) {
      return false;
    }
    const msgBytes = new TextEncoder().encode(message);
    return nacl.sign.detached.verify(msgBytes, sigBytes, pubkeyBytes);
  } catch {
    return false;
  }
}
