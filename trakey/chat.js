// My Chat, shown inside Trakey Web. It stays loaded while you move around the site.
import { GoogleAuthProvider, reauthenticateWithPopup, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, onSnapshot, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { openKeyBlob, readIndex, readFile, sealLine } from "./chat-crypto.js";

const API = "https://www.googleapis.com/drive/v3/files", TOKEN = "trakey_chat_token";
const $ = (id) => document.getElementById(id);
const say = (s) => { $("cStatus").textContent = s; };
const decode = (b) => new TextDecoder().decode(b);
let auth, token = sessionStorage.getItem(TOKEN), files = [], key = null, messages = [];

// The unlocked key is kept as a non-exportable CryptoKey, so the password is typed once per computer.
function store(mode, work) {
  return new Promise((ok, fail) => {
    const open = indexedDB.open("trakey_chat", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("k");
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("k", mode), r = work(tx.objectStore("k"));
      tx.oncomplete = () => { open.result.close(); ok(r.result); };
      tx.onerror = () => fail(tx.error);
    };
  });
}
const remember = (v) => store("readwrite", (s) => v ? s.put(v, "me") : s.delete("me")).catch(() => {});

async function forget() {
  stopLive?.(); stopLive = null;
  key = null; messages = []; token = null;
  sessionStorage.removeItem(TOKEN);
  $("cList").replaceChildren();
  await remember(null);
}

export async function mount(root, firebaseAuth) {
  auth = firebaseAuth;
  root.innerHTML = `<h2>My Chat</h2><p class="sub" id="cStatus" role="status"></p>
    <div class="chatbox">
      <button class="btn" id="cConnect">Connect Google Drive</button>
      <div id="cUnlock" hidden><input id="cPw" type="password" placeholder="Backup password" autocomplete="off">
        <label class="m"><input id="cKeep" type="checkbox" checked> Keep unlocked on this computer</label><br><button class="btn" id="cOpen">Open chat</button></div>
      <div id="cChat" hidden><input id="cQ" type="search" placeholder="Search messages"><div id="cList"></div>
        <div class="send"><textarea id="cText" rows="1" placeholder="Write a message"></textarea><button class="btn" id="cSend">Send</button></div></div>
    </div>
    <button class="mini" id="cForget" hidden>Lock and forget this computer</button>`;
  $("cConnect").onclick = () => run(connect);
  $("cOpen").onclick = () => run(unlock);
  $("cPw").onkeydown = (e) => { if (e.key === "Enter") run(unlock); };
  $("cQ").oninput = () => show();
  $("cSend").onclick = () => run(send);
  $("cText").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); run(send); } };
  $("cForget").onclick = async () => { await forget(); screen(); say("Locked."); };
  onAuthStateChanged(auth, (u) => { if (!u) forget(); });

  const saved = await store("readonly", (s) => s.get("me")).catch(() => null);
  if (saved?.uid === auth.currentUser?.uid) key = saved.key;
  screen();
  listen();
  if (token && key) await run(load);
  else say(key ? "Live messages are on. Connect Google Drive to load older ones." : token ? "Enter your My Chat backup password." : "Connect Google Drive to open your chat.");
}

async function drive(url, init = {}) {
  const r = await fetch(url, { ...init, headers: { Authorization: "Bearer " + token } });
  if (r.status === 401) { token = null; sessionStorage.removeItem(TOKEN); screen(); }
  if (!r.ok) throw new Error("Google Drive error " + r.status + (r.status === 401 ? ". Connect Google Drive again." : ""));
  return new Uint8Array(await r.arrayBuffer());
}
const get = (f) => drive(`${API}/${f.id}?alt=media`);
const named = (name) => files.filter((f) => f.name === name); // newest first

const screen = () => {
  $("cConnect").hidden = !!token;
  $("cUnlock").hidden = !token || !!key;
  $("cChat").hidden = !key;
  $("cForget").hidden = !key;
};

async function listFiles() {
  files = []; let page = "";
  do {
    const o = JSON.parse(decode(await drive(`${API}?spaces=appDataFolder&pageSize=1000&orderBy=modifiedTime desc&fields=nextPageToken,files(id,name,modifiedTime)${page ? "&pageToken=" + page : ""}`)));
    files.push(...o.files); page = o.nextPageToken;
  } while (page);
}

// phone backup plus the messages written on the web that the phone has not collected yet
async function load() {
  say("Loading your chat…");
  await listFiles();
  const waiting = [];
  for (const f of files.filter((f) => f.name.startsWith("chat_web_"))) waiting.push(...await readIndex(key, await get(f)));
  for (const i of named("chat_index.bin")) {
    const list = await readIndex(key, await get(i));
    if (!list.length) continue;
    const have = new Set(list.map((m) => m.id));
    const live = messages;
    messages = [...list, ...waiting.filter((m) => !have.has(m.id)).map((m) => ({ ...m, waiting: true }))].sort((a, b) => a.ts - b.ts);
    merge(live); listen();
    say(`${messages.length} messages · phone backup ${new Date(i.modifiedTime).toLocaleString()}`);
    screen(); show(); toEnd();
    return;
  }
  key = null; await remember(null); screen();
  say(named("chat_index.bin").length ? "Your backup key changed. Enter the backup password again." : "No My Chat backup found. On your phone, tap Back up now.");
}
// live text: phone and web write sealed lines here, and both listen
const liveBox = () => collection(getFirestore(auth.app), "users", auth.currentUser.uid, "chat_live");
let stopLive = null;
function merge(list) {
  const map = new Map(messages.map((m) => [m.id, m]));
  for (const m of list) { const old = map.get(m.id); if (!old || (m.u ?? m.ts) >= (old.u ?? old.ts)) map.set(m.id, m); }
  messages = [...map.values()].filter((m) => !m.d).sort((a, b) => a.ts - b.ts);
}
function listen() {
  if (stopLive || !key) return;
  stopLive = onSnapshot(query(liveBox(), where("t", ">", Date.now() - 7 * 864e5)), async (snap) => {
    const changed = snap.docChanges().filter((c) => c.type !== "removed").map((c) => c.doc.data().d);
    if (!changed.length || !key) return;
    merge(await readIndex(key, new TextEncoder().encode(changed.join("\n")), true));
    show(); toEnd();
  }, (e) => { stopLive = null; say("Live messages are off: " + e.message); });
}
const toEnd = () => $("cList").lastElementChild?.scrollIntoView({ block: "end" });
const run = async (job) => { try { await job(); } catch (e) { say(e.message); } };

async function connect() {
  const p = new GoogleAuthProvider();
  p.addScope("https://www.googleapis.com/auth/drive.appdata");
  p.setCustomParameters({ login_hint: auth.currentUser.email });
  token = GoogleAuthProvider.credentialFromResult(await reauthenticateWithPopup(auth.currentUser, p)).accessToken;
  sessionStorage.setItem(TOKEN, token);
  screen();
  if (key) await load(); else say("Enter your My Chat backup password.");
}

async function unlock() {
  say("Unlocking…");
  await listFiles();
  for (const k of named("chat_key.json")) {
    try { key = await openKeyBlob(decode(await get(k)), $("cPw").value); break; } catch { /* try an older key file */ }
  }
  if (!key) return say("Could not open the backup. Check the password.");
  $("cPw").value = "";
  if ($("cKeep").checked) await remember({ uid: auth.currentUser.uid, key });
  await load();
}

async function send() {
  const x = $("cText").value.trim();
  if (!x) return;
  $("cSend").disabled = true;
  try {
    const now = Date.now(), m = { id: now, ts: now, k: "text", x, u: now };
    const d = await sealLine(key, m);
    // not awaited: Firestore shows it at once and sends it when the network allows
    setDoc(doc(liveBox(), String(now)), { d, t: now }).catch((e) => say("Not sent: " + e.message));
    $("cText").value = "";
    show(); toEnd();
  } finally { $("cSend").disabled = false; }
}

const el = (tag, cls, txt) => { const n = document.createElement(tag); n.className = cls || ""; if (txt) n.textContent = txt; return n; };

async function blobOf(m, type) {
  const f = named("chat_f_" + m.f)[0];
  if (!f) throw new Error("This file is not in the backup.");
  return new Blob(await readFile(key, await get(f)), { type });
}

// photos load only when they scroll into view
const seen = new IntersectionObserver((list) => list.forEach(async ({ isIntersecting, target }) => {
  if (!isIntersecting) return;
  seen.unobserve(target);
  try { target.src = URL.createObjectURL(await blobOf(target.msg, target.msg.m)); } catch (e) { target.alt = e.message; }
}));

function body(m) {
  const box = el("div");
  if (m.k === "image") { const img = el("img"); img.alt = m.n || "Photo"; img.msg = m; img.style.minHeight = "120px"; img.onload = () => { img.style.minHeight = ""; }; box.append(img); seen.observe(img); }
  if (m.f) {
    const b = el("button", "mini", "Download " + (m.n || "file"));
    b.onclick = async () => {
      try {
        const a = el("a"); a.href = URL.createObjectURL(await blobOf(m, "application/octet-stream")); a.download = m.n || "file"; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      } catch (e) { say(e.message); }
    };
    box.append(b);
  }
  if (m.x) {
    const t = el("div");
    m.x.split(/(https?:\/\/[^\s<>"]+)/).forEach((part, i) => {
      if (i % 2 === 0) return t.append(part);
      const a = el("a", "", part); a.href = part; a.target = "_blank"; a.rel = "noopener noreferrer"; t.append(a);
    });
    const c = el("button", "copy", "Copy");
    c.onclick = () => navigator.clipboard.writeText(m.x).then(() => { c.textContent = "Copied"; setTimeout(() => { c.textContent = "Copy"; }, 1500); });
    box.append(t, c);
  }
  return box;
}

function show() {
  const q = $("cQ").value.trim().toLowerCase();
  seen.disconnect();
  let day = "";
  const out = [];
  for (const m of messages) {
    if (q && (m.sc || !`${m.x} ${m.n}`.toLowerCase().includes(q))) continue;
    const when = new Date(m.ts), d = when.toDateString();
    if (d !== day) out.push(el("span", "day", (day = d)));
    const row = el("div", "msg");
    if (m.sc) { // hidden message: shown for 20 seconds, as in the app
      const b = el("button", "mini", "🔒 Hidden message · tap to show");
      b.onclick = () => { const c = body(m); b.replaceWith(c); setTimeout(() => c.replaceWith(b), 20000); };
      row.append(b);
    } else row.append(body(m));
    row.append(el("small", "", [m.waiting ? "Waiting for phone" : "", m.p ? "Pinned" : "", m.e ? "Edited" : "", when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · ")));
    out.push(row);
  }
  $("cList").replaceChildren(...out);
}
