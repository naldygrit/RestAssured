/**
 * L2 (EVM / Base) anchoring — writes a Merkle root to the AuditAnchor contract.
 *
 * Session 21. Calls AuditAnchor.anchorBatch(bytes32 merkleRoot, uint32 batchSize)
 * on the chosen L2 (Base Sepolia in dev, Base mainnet later). The legal weight
 * derives from Ethereum L1 settlement, not the L2 brand — see docs/handoff.md
 * "L2 Chain Decision".
 *
 * Real mode  (L2_RPC_URL AND L2_CONTRACT_ADDRESS set): submits a transaction and
 *            returns the real tx hash + on-chain sequence number.
 * Mock mode  (either missing): returns MOCK-L2-{uuid}, sequence 0, no network.
 *
 * L2_PRIVATE_KEY is the deployer/authority key. It is never logged or returned.
 */
import crypto from "crypto";
import { ethers } from "ethers";

const ABI = [
  "function anchorBatch(bytes32 merkleRoot, uint32 batchSize) external returns (uint256)",
  "function sequenceNumber() external view returns (uint256)",
  "event AuditAnchored(uint256 indexed sequenceNumber, bytes32 indexed merkleRoot, uint32 batchSize, uint64 anchoredAt, address submittedBy)",
];

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

export interface L2AnchorResult {
  tx_hash: string;
  chain: string; // e.g. "base-sepolia" | "mock"
  contract_address: string;
  sequence_number: number;
  anchored_at: number; // unix seconds
}

export function l2Mode(): "real" | "mock" {
  return process.env.L2_RPC_URL && process.env.L2_CONTRACT_ADDRESS ? "real" : "mock";
}

export function l2ChainName(): string {
  if (process.env.L2_CHAIN) return process.env.L2_CHAIN;
  return l2Mode() === "real" ? "base-sepolia" : "mock";
}

export async function anchorOnL2(merkleRoot: string, batchSize: number): Promise<L2AnchorResult> {
  const rpc = process.env.L2_RPC_URL;
  const contractAddr = process.env.L2_CONTRACT_ADDRESS;
  const pk = process.env.L2_PRIVATE_KEY;
  const nowSec = Math.floor(Date.now() / 1000);

  if (!rpc || !contractAddr) {
    const tx_hash = `MOCK-L2-${crypto.randomUUID()}`;
    console.warn(`[chain-sidecar] L2 mock mode — no RPC URL or contract address set (root=${merkleRoot})`);
    return {
      tx_hash,
      chain: "mock",
      contract_address: ZERO_ADDRESS,
      sequence_number: 0,
      anchored_at: nowSec,
    };
  }

  if (!pk) {
    throw new Error("L2_PRIVATE_KEY is required for real L2 anchoring");
  }

  const root32 = "0x" + merkleRoot.replace(/^0x/, "");
  const provider = new ethers.JsonRpcProvider(rpc);
  const signer = new ethers.Wallet(pk, provider);
  const contract = new ethers.Contract(contractAddr, ABI, signer);

  const tx = await contract.anchorBatch(root32, batchSize);
  const receipt = await tx.wait(1);
  if (!receipt) {
    throw new Error(
      `L2 transaction dropped (reorg): ${tx.hash} — no receipt after 1 confirmation`
    );
  }

  const iface = new ethers.Interface(ABI);
  let seq = 0n;
  for (const log of receipt.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed && parsed.name === "AuditAnchored") {
        seq = parsed.args[0] as bigint;
        break;
      }
    } catch {
      // not our event, skip
    }
  }
  if (seq === 0n) {
    throw new Error(
      `AuditAnchored event not found in receipt for tx ${receipt.hash}`
    );
  }

  return {
    tx_hash: receipt.hash,
    chain: l2ChainName(),
    contract_address: contractAddr,
    sequence_number: Number(seq),
    anchored_at: nowSec,
  };
}
