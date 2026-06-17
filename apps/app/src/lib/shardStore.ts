/**
 * shardStore — IndexedDB persistence for Shard A (device shard).
 *
 * Shard A is stored AES-256-GCM encrypted in IndexedDB, keyed by vault ID.
 * The plaintext shard never leaves this module — only the encrypted blob is
 * persisted. Decryption key (DAK) is derived separately via WebAuthn PRF or
 * Argon2id.
 *
 * DB: "restassured-keys", store: "shards", key pattern: "shard-A-{vaultId}".
 * Value: { iv: string (base64), ciphertext: string (base64) }
 */

const DB_NAME = 'restassured-keys';
const STORE_NAME = 'shards';
const DB_VERSION = 1;

export interface ShardARecord {
  iv: string;         // base64-encoded 12-byte IV
  ciphertext: string; // base64-encoded AES-256-GCM ciphertext (includes 16-byte auth tag)
  salt?: string;      // base64-encoded 16-byte Argon2id salt — present only for argon2id DAK path
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result);
    req.onerror = () => reject(req.error);
  });
}

function idbKey(vaultId: string): string {
  return `shard-A-${vaultId}`;
}

export async function storeShardA(vaultId: string, record: ShardARecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req = tx.objectStore(STORE_NAME).put(record, idbKey(vaultId));
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => reject(tx.error);
  });
}

export async function retrieveShardA(vaultId: string): Promise<ShardARecord | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(idbKey(vaultId));
    req.onsuccess = () => resolve((req.result as ShardARecord) ?? null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function deleteShardA(vaultId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const req = tx.objectStore(STORE_NAME).delete(idbKey(vaultId));
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}
