import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, reauthenticateWithPopup, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { openKeyBlob, readIndex, readFile, unseal } from "./chat-crypto.js";

const auth = getAuth(initializeApp({ apiKey: "AIzaSyDjq71StPRBPhJ5Fplt1Bhe7D96An3V1lc", authDomain: "trakey-b6002.firebaseapp.com", projectId: "trakey-b6002", appId: "1:164803851209:web:9ecca1501b27e0afadee18" }));
const $ = (id) => document.getElementById(id);
const say = (s) => { $("status").textContent = s; };
const API = "https://www.googleapis.com/drive/v3/files";
let token, files = [], key, messages = [];

onAuthStateChanged(auth, (u) => {
  if (!u) { key = null; messages = []; $("list").replaceChildren(); $("chat").hidden = $("unlock").hidden = $("connect").hidden = true; return say("Sign in on the Trakey page first, then come back."); }
  $("connect").hidden = false;
  say("Read-only view of your last My Chat backup.");
});

async function drive(url) {
  const r = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  if (!r.ok) throw new Error("Google Drive error " + r.status + (r.status === 401 ? ". Reload and connect again." : ""));
  return new Uint8Array(await r.arrayBuffer());
}
const get = (f) => drive(`${API}/${f.id}?alt=media`);
const named = (name) => files.filter((f) => f.name === name); // newest first

$("connect").onclick = async () => {
  try {
    const p = new GoogleAuthProvider();
    p.addScope("https://www.googleapis.com/auth/drive.appdata");
    p.setCustomParameters({ login_hint: auth.currentUser.email });
    token = GoogleAuthProvider.credentialFromResult(await reauthenticateWithPopup(auth.currentUser, p)).accessToken;
    say("Looking for your backup…");
    files = []; let page = "";
    do {
      const o = JSON.parse(new TextDecoder().decode(await drive(`${API}?spaces=appDataFolder&pageSize=1000&orderBy=modifiedTime desc&fields=nextPageToken,files(id,name,modifiedTime)${page ? "&pageToken=" + page : ""}`)));
      files.push(...o.files); page = o.nextPageToken;
    } while (page);
    if (!named("chat_key.json").length || !named("chat_index.bin").length) return say("No My Chat backup found. On your phone, open My Chat > Backup and tap Back up now.");
    $("connect").hidden = true; $("unlock").hidden = false;
    say("Enter your My Chat backup password.");
  } catch (e) { say(e.message); }
};

$("open").onclick = async () => {
  say("Unlocking…");
  try {
    let found = null;
    for (const k of named("chat_key.json")) {
      try { key = await openKeyBlob(new TextDecoder().decode(await get(k)), $("pw").value); } catch { continue; }
      for (const i of named("chat_index.bin")) {
        const list = await readIndex(key, await get(i));
        if (list.length) { found = i; messages = list; break; }
      }
      if (found) break;
    }
    if (!found) return say("Could not open the backup. Check the password.");
    $("pw").value = ""; $("unlock").hidden = true; $("chat").hidden = false;
    say(`${messages.length} messages · backed up ${new Date(found.modifiedTime).toLocaleString()}`);
    show();
    scrollTo(0, document.body.scrollHeight);
  } catch (e) { say(e.message); }
};
$("pw").onkeydown = (e) => { if (e.key === "Enter") $("open").click(); };
$("q").oninput = () => show();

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
  if (m.x) box.append(el("div", "", m.x));
  return box;
}

function show() {
  const q = $("q").value.trim().toLowerCase();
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
    row.append(el("small", "", [m.p ? "Pinned" : "", m.e ? "Edited" : "", when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · ")));
    out.push(row);
  }
  $("list").replaceChildren(...out);
}
