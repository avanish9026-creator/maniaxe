// Reads Trakey My Chat backups. Same formats as TrakeyChatStore.kt. Everything stays in the browser.
const C = globalThis.crypto.subtle, text = new TextDecoder();
const unb64 = (s) => Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0));
const aes = (raw) => C.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
// sealed = 12-byte IV + ciphertext
export const unseal = async (key, data) => new Uint8Array(await C.decrypt({ name: "AES-GCM", iv: data.subarray(0, 12) }, key, data.subarray(12)));

export async function openKeyBlob(blob, password) {
  const o = JSON.parse(blob);
  const base = await C.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const pk = await C.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: unb64(o.s), iterations: o.i }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return aes(await unseal(pk, unb64(o.k))); // throws on a wrong password
}

export async function sealLine(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await C.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
  return btoa(String.fromCharCode(...iv, ...ct));
}

// chat_index.bin = one base64 sealed JSON message per line; the newest "u" of an id wins
export async function readIndex(key, bytes, withDeleted = false) {
  const map = new Map();
  for (const line of text.decode(bytes).split("\n")) {
    if (!line.trim()) continue;
    try {
      const m = JSON.parse(text.decode(await unseal(key, unb64(line))));
      const old = map.get(m.id);
      if (!old || (m.u ?? m.ts) >= (old.u ?? old.ts)) map.set(m.id, m);
    } catch { /* skip unreadable line, like the app */ }
  }
  return [...map.values()].filter((m) => withDeleted || !m.d).sort((a, b) => a.ts - b.ts);
}

// attachment = 8-byte IV prefix, then [int length][chunk]..., ended by length 0
export async function readFile(key, bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts = [];
  for (let at = 8, n = 0; ; n++) {
    const len = view.getInt32(at); at += 4;
    if (len === 0) return parts;
    if (len < 16 || at + len > bytes.length) throw new Error("Damaged file");
    const iv = new Uint8Array(12);
    iv.set(bytes.subarray(0, 8)); new DataView(iv.buffer).setInt32(8, n);
    parts.push(await C.decrypt({ name: "AES-GCM", iv }, key, bytes.subarray(at, at + len)));
    at += len;
  }
}
