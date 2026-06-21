/**
 * Merkle root over audit-log entries.
 *
 * CRITICAL: this MUST produce the same root as api/core/services/anchor.py
 * (compute_merkle_root) for the same input. Both POST /anchor and POST
 * /anchor-l2 use this module, so a batch anchored on Solana and on L2 carries
 * the identical root. Any change must be mirrored in anchor.py.
 *
 *   leaf   = SHA-256( 0x00 || utf8( id|action|timestamp|user_id|vault_id|stableJSON(metadata) ) )
 *            (missing user_id / vault_id render as the empty string)
 *   parent = SHA-256( 0x01 || bytes(left) || bytes(right) )   // 32-byte binary concat
 *   odd level: the last node is duplicated (paired with itself)
 *   root   = the single remaining node, lowercase hex
 *
 * Merkle v2: leaf 0x00 prefix, node 0x01 prefix
 * Roots computed before this change are v1 and
 * will not verify against v2. All new anchors
 * use v2.
 */
import crypto from "crypto";

/** Merkle construction version. Bumped to v2 for leaf/node domain separation. */
export const MERKLE_VERSION = "v2";

export interface AnchorEntry {
  id: string;
  action: string;
  timestamp: string;
  user_id: string | null;
  vault_id: string | null;
  metadata: Record<string, unknown>;
}

/** Sorted-key, no-whitespace JSON. Mirrors Python json.dumps(sort_keys, separators=(",",":")). */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map(stableStringify).join(",") + "]";
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(obj[k])).join(",") + "}";
}

function canonicalLeafString(e: AnchorEntry): string {
  return [
    e.id ?? "",
    e.action ?? "",
    e.timestamp ?? "",
    e.user_id ?? "",
    e.vault_id ?? "",
    stableStringify(e.metadata ?? {}),
  ].join("|");
}

/** Leaf hash with 0x00 domain-separation prefix (v2). */
function hashLeaf(leafBytes: Buffer): Buffer {
  return crypto
    .createHash("sha256")
    .update(Buffer.from([0x00]))
    .update(leafBytes)
    .digest();
}

/** Internal-node hash with 0x01 domain-separation prefix (v2). */
function hashNode(left: Buffer, right: Buffer): Buffer {
  return crypto
    .createHash("sha256")
    .update(Buffer.from([0x01]))
    .update(left)
    .update(right)
    .digest();
}

export function computeMerkleRoot(entries: AnchorEntry[]): string {
  if (entries.length === 0) {
    throw new Error("Cannot compute a Merkle root over zero entries.");
  }
  let level = entries.map((e) => hashLeaf(Buffer.from(canonicalLeafString(e), "utf-8")));
  while (level.length > 1) {
    if (level.length % 2 === 1) {
      level.push(level[level.length - 1]); // duplicate-last on odd level
    }
    const next: Buffer[] = [];
    for (let i = 0; i < level.length; i += 2) {
      next.push(hashNode(level[i], level[i + 1]));
    }
    level = next;
  }
  return level[0].toString("hex");
}
