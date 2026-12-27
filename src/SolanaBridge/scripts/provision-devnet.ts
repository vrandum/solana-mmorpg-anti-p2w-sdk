import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Connection, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { createSignerFromKeypair, generateSigner, signerIdentity } from "@metaplex-foundation/umi";
import { create, createCollection, mplCore } from "@metaplex-foundation/mpl-core";
import bs58 from "bs58";
import { CONFIG_DIR, RPC_ENDPOINT, SECRETS_DIR, type DevnetDeployment } from "../src/config.js";

const TREASURY_KEY_PATH = path.join(SECRETS_DIR, "solana-devnet-treasury.json");
const DEPLOYMENT_PATH = path.join(CONFIG_DIR, "solana-devnet-deployment.json");

function explorerAddr(addr: string): string {
  return `https://explorer.solana.com/address/${addr}?cluster=devnet`;
}

function loadOrCreateTreasury(): Keypair {
  fs.mkdirSync(SECRETS_DIR, { recursive: true });
  if (fs.existsSync(TREASURY_KEY_PATH)) {
    const arr = JSON.parse(fs.readFileSync(TREASURY_KEY_PATH, "utf-8")) as number[];
    return Keypair.fromSecretKey(Uint8Array.from(arr));
  }
  const kp = Keypair.generate();
  fs.writeFileSync(TREASURY_KEY_PATH, JSON.stringify(Array.from(kp.secretKey)), "utf-8");
  return kp;
}

async function ensureDevnetSol(connection: Connection, treasury: Keypair): Promise<number> {
  let lamports = await connection.getBalance(treasury.publicKey);
  if (lamports >= 0.4 * LAMPORTS_PER_SOL) {
    return lamports / LAMPORTS_PER_SOL;
  }

  for (const reqSol of [1, 0.5]) {
    try {
      console.log(`Solicitando airdrop Devnet de ${reqSol} SOL para ${treasury.publicKey.toBase58()}...`);
      const sig = await connection.requestAirdrop(treasury.publicKey, reqSol * LAMPORTS_PER_SOL);
      const latest = await connection.getLatestBlockhash("confirmed");
      await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
      lamports = await connection.getBalance(treasury.publicKey);
      if (lamports >= 0.4 * LAMPORTS_PER_SOL) {
        return lamports / LAMPORTS_PER_SOL;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Airdrop Devnet (${reqSol} SOL) indisponível/rate-limited: ${msg}`);
    }
  }
  return lamports / LAMPORTS_PER_SOL;
}

async function main(): Promise<void> {
  const connection = new Connection(RPC_ENDPOINT, "confirmed");
  const treasury = loadOrCreateTreasury();
  const pubkey = treasury.publicKey.toBase58();

  const solBalance = await ensureDevnetSol(connection, treasury);
  if (solBalance < 0.2) {
    const pending: DevnetDeployment = {
      status: "AWAITING_DEVNET_FAUCET",
      network: "solana-devnet",
      rpcEndpoint: RPC_ENDPOINT,
      updatedAtUtc: new Date().toISOString(),
      treasuryPubkey: pubkey,
      treasurySolBalance: solBalance,
      explorerUrls: {
        treasury: explorerAddr(pubkey),
      },
      faucetInstruction: `Envie 1-2 SOL Devnet grátis em https://faucet.solana.com/ para ${pubkey} e execute novamente: npm run provision:devnet`,
    };
    fs.writeFileSync(DEPLOYMENT_PATH, JSON.stringify(pending, null, 2), "utf-8");
    console.log(`PROVISION_STATUS=AWAITING_DEVNET_FAUCET TREASURY=${pubkey} SOL=${solBalance}`);
    return;
  }

  console.log(`Treasury Devnet financiada (${solBalance.toFixed(4)} SOL). Criando Token $VR (6 decimais)...`);

  // 1. Criar SPL Token $VR (6 decimais)
  const vrMint = await createMint(
    connection,
    treasury,
    treasury.publicKey,
    null, // freezeAuthority = null (transparente)
    6,
  );
  const vrTreasuryAta = await getOrCreateAssociatedTokenAccount(
    connection,
    treasury,
    vrMint,
    treasury.publicKey,
  );

  // Supply fixo inicial: 100.000.000 $VR (100_000_000 * 10^6 micro-VR)
  const fixedSupplyRaw = BigInt(100_000_000) * BigInt(1_000_000);
  await mintTo(connection, treasury, vrMint, vrTreasuryAta.address, treasury, fixedSupplyRaw);
  console.log(`VR_MINT_CREATED=${vrMint.toBase58()}`);

  // 2. Criar coleção Metaplex Core "Future Mu — Full Relics"
  const umi = createUmi(RPC_ENDPOINT).use(mplCore());
  const umiKeypair = umi.eddsa.createKeypairFromSecretKey(treasury.secretKey);
  const umiSigner = createSignerFromKeypair(umi, umiKeypair);
  umi.use(signerIdentity(umiSigner));

  const collectionSigner = generateSigner(umi);
  await createCollection(umi, {
    collection: collectionSigner,
    name: "Future Mu — Full Relics",
    uri: "https://futuremu.local/metadata/collection-full-relics.json",
  }).sendAndConfirm(umi);
  console.log(`NFT_COLLECTION_CREATED=${collectionSigner.publicKey}`);

  // 3. Mintar 1 NFT FULL de teste (Wing of Storm +15 FULL) vinculado a um UUID real
  const sampleItemUuid = crypto.randomUUID();
  const assetSigner = generateSigner(umi);
  const mintResult = await create(umi, {
    asset: assetSigner,
    collection: collectionSigner,
    name: "Wing of Storm +15 FULL #S1-0001",
    uri: `https://futuremu.local/metadata/items/${sampleItemUuid}.json`,
    plugins: [
      {
        type: "Attributes",
        attributeList: [
          { key: "project", value: "Future Mu" },
          { key: "season", value: "S1-LAUNCH" },
          { key: "item_uuid", value: sampleItemUuid },
          { key: "sku", value: "12:36" },
          { key: "profile", value: "WINGS_LV3_FULL" },
          { key: "tier", value: "MYTHIC" },
          { key: "origin", value: "ChaosMachine" },
          { key: "anti_p2w", value: "true" },
        ],
      },
    ],
  }).sendAndConfirm(umi);

  const txSig = bs58.encode(mintResult.signature);
  const finalSol = (await connection.getBalance(treasury.publicKey)) / LAMPORTS_PER_SOL;

  const deployment: DevnetDeployment = {
    status: "PROVISIONED",
    network: "solana-devnet",
    rpcEndpoint: RPC_ENDPOINT,
    updatedAtUtc: new Date().toISOString(),
    treasuryPubkey: pubkey,
    treasurySolBalance: Number(finalSol.toFixed(6)),
    vrTokenMint: vrMint.toBase58(),
    vrTreasuryAta: vrTreasuryAta.address.toBase58(),
    vrInitialMintedAmount: 100_000_000,
    nftCollectionAddress: collectionSigner.publicKey.toString(),
    sampleFullNftAddress: assetSigner.publicKey.toString(),
    sampleFullNftName: "Wing of Storm +15 FULL #S1-0001",
    sampleFullNftTxSignature: txSig,
    explorerUrls: {
      treasury: explorerAddr(pubkey),
      vrTokenMint: explorerAddr(vrMint.toBase58()),
      nftCollection: explorerAddr(collectionSigner.publicKey.toString()),
      sampleFullNft: explorerAddr(assetSigner.publicKey.toString()),
    },
  };

  fs.writeFileSync(DEPLOYMENT_PATH, JSON.stringify(deployment, null, 2), "utf-8");
  console.log(
    `PROVISION_STATUS=PROVISIONED VR_MINT=${deployment.vrTokenMint} COLLECTION=${deployment.nftCollectionAddress} SAMPLE_NFT=${deployment.sampleFullNftAddress}`,
  );
}

main().catch((err) => {
  console.error("PROVISION_ERROR:", err);
  process.exit(1);
});
