import fs from "node:fs";
import path from "node:path";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { AuthorityType, setAuthority } from "@solana/spl-token";
import { RPC_ENDPOINT, SECRETS_DIR, loadDevnetDeployment } from "../src/config.js";

const TREASURY_KEY_PATH = path.join(SECRETS_DIR, "solana-devnet-treasury.json");

async function main(): Promise<void> {
  const confirmed = process.argv.includes("--confirm-seal");
  const deployment = loadDevnetDeployment();
  if (!deployment?.vrTokenMint) {
    throw new Error("vrTokenMint não encontrado em config/solana-devnet-deployment.json.");
  }

  if (!confirmed) {
    console.log(
      `[DRY-RUN] Este comando revoga permanentemente a mintAuthority do token $VR (${deployment.vrTokenMint}) para NULL, selando o supply fixo de 100.000.000 $VR de forma irreversível.`,
    );
    console.log("Para executar de verdade, rode: npm run seal:supply -- --confirm-seal");
    return;
  }

  const arr = JSON.parse(fs.readFileSync(TREASURY_KEY_PATH, "utf-8")) as number[];
  const treasury = Keypair.fromSecretKey(Uint8Array.from(arr));
  const connection = new Connection(RPC_ENDPOINT, "confirmed");
  const mintPubkey = new PublicKey(deployment.vrTokenMint);

  const txSig = await setAuthority(
    connection,
    treasury,
    mintPubkey,
    treasury.publicKey,
    AuthorityType.MintTokens,
    null,
  );

  console.log(`SUPPLY_SEALED=true MINT=${deployment.vrTokenMint} MINT_AUTHORITY=null TX=${txSig}`);
  console.log(`EXPLORER=https://explorer.solana.com/tx/${txSig}?cluster=devnet`);
}

main().catch((err) => {
  console.error("SEAL_ERROR:", err);
  process.exit(1);
});
