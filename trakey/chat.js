// My Chat, shown inside Trakey Web. It stays loaded while you move around the site.
import { GoogleAuthProvider, reauthenticateWithPopup, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, onSnapshot, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { openKeyBlob, readIndex, readFile, sealLine } from "./chat-crypto.js";

const API = "https://www.googleapis.com/drive/v3/files", TOKEN = "trakey_chat_token", CACHE = "msgs";
const $ = (id) => document.getElementById(id);
const say = (s) => { $("cStatus").textContent = s; };
const decode = (b) => new TextDecoder().decode(b);
let auth, token = null, files = [], key = null, messages = [], remembered = false, cacheTimer = 0;
// Google gives a one-hour Drive pass. It is kept on this computer, so Connect is asked once and not on every visit.
const readToken = () => {
  try { const o = JSON.parse(localStorage.getItem(TOKEN) || "null"); return o && o.exp > Date.now() && o.uid === auth.currentUser?.uid ? o.t : null; } catch { return null; }
};
const setToken = (t, exp) => {
  token = t;
  try { t ? localStorage.setItem(TOKEN, JSON.stringify({ t, exp, uid: auth.currentUser.uid })) : localStorage.removeItem(TOKEN); } catch { /* storage blocked: the pass lasts until the page closes */ }
};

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
  dismiss(); editor?.close();
  stopLive?.(); stopLive = null;
  key = null; messages = []; remembered = false; setToken(null);
  $("cList").replaceChildren();
  await remember(null);
  await store("readwrite", (s) => s.delete(CACHE)).catch(() => {});
}

export async function mount(root, firebaseAuth) {
  auth = firebaseAuth;
  root.innerHTML = `<h2>My Chat</h2><p class="sub" id="cStatus" role="status"></p>
    <div class="chatbox">
      <button class="btn" id="cConnect">Connect Google Drive</button>
      <div id="cUnlock" hidden><input id="cPw" type="password" placeholder="Backup password" autocomplete="off">
        <label class="m"><input id="cKeep" type="checkbox" checked> Keep unlocked on this computer</label><br><button class="btn" id="cOpen">Open chat</button></div>
      <div id="cChat" hidden><small>Right-click or hold a message for actions</small><input id="cQ" type="search" placeholder="Search messages"><div id="cList"></div>
        <div class="send"><textarea id="cText" rows="1" placeholder="Write a message"></textarea><button class="btn" id="cSend">Send</button></div></div>
    </div>
    <button class="mini" id="cMore" hidden>Refresh from Google Drive</button> <button class="mini" id="cForget" hidden>Lock and forget this computer</button>`;
  $("cConnect").onclick = () => run(connect);
  $("cMore").onclick = () => run(connect);
  $("cText").oninput = (e) => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px"; };
  $("cOpen").onclick = () => run(unlock);
  $("cPw").onkeydown = (e) => { if (e.key === "Enter") run(unlock); };
  $("cQ").oninput = () => show();
  $("cSend").onclick = () => run(send);
  $("cText").onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); run(send); } };
  $("cForget").onclick = async () => { await forget(); screen(); say("Locked."); };
  onAuthStateChanged(auth, (u) => { if (!u) forget(); });

  token = readToken();
  const saved = await store("readonly", (s) => s.get("me")).catch(() => null);
  if (saved?.uid === auth.currentUser?.uid) { key = saved.key; remembered = true; }
  screen();
  if (key && await loadCache()) { show(); toEnd(); say(`${messages.filter(m=>!m.d).length} messages · saved on this computer`); }
  listen();
  if (token && key) await run(load);
  else if (key) { if (!messages.length) say("Live messages are on. Tap Refresh from Google Drive to load older ones."); }
  else say(token ? "Enter your My Chat backup password." : "Connect Google Drive to open your chat.");
}

// the messages are also kept on this computer, sealed with the chat key, so later visits open at once
async function saveCache() {
  if (!remembered || !key) return;
  try {
    const lines = await Promise.all(messages.map(({ waiting, ...m }) => sealLine(key, m)));
    await store("readwrite", (s) => s.put({ uid: auth.currentUser.uid, lines }, CACHE));
  } catch { /* the cache is only a convenience */ }
}
const cacheSoon = () => { clearTimeout(cacheTimer); cacheTimer = setTimeout(saveCache, 3000); };
async function loadCache() {
  const c = await store("readonly", (s) => s.get(CACHE)).catch(() => null);
  if (!c || c.uid !== auth.currentUser?.uid || !key || !c.lines?.length) return false;
  messages = (await readIndex(key, new TextEncoder().encode(c.lines.join("\n")), true));
  return messages.length > 0;
}

async function drive(url, init = {}) {
  if (!token) throw new Error("Connect Google Drive first.");
  const r = await fetch(url, { ...init, headers: { Authorization: "Bearer " + token } });
  if (r.status === 401) { setToken(null); screen(); }
  if (!r.ok) throw new Error("Google Drive error " + r.status + (r.status === 401 ? ". Connect Google Drive again." : ""));
  return new Uint8Array(await r.arrayBuffer());
}
const get = (f) => drive(`${API}/${f.id}?alt=media`);
const named = (name) => files.filter((f) => f.name === name); // newest first

const screen = () => {
  $("cConnect").hidden = !!token || !!key;
  $("cMore").hidden = !key;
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
    const list = await readIndex(key, await get(i), true);
    if (!list.length) continue;
    const have = new Set(list.map((m) => m.id));
    const live = messages;
    messages = [...list, ...waiting.filter((m) => !have.has(m.id)).map((m) => ({ ...m, waiting: true }))].sort((a, b) => a.ts - b.ts);
    merge(live); listen();
    say(`${messages.filter(m=>!m.d).length} messages · phone backup ${new Date(i.modifiedTime).toLocaleString()}`);
    screen(); show(); toEnd(); cacheSoon();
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
  messages = [...map.values()].sort((a, b) => a.ts - b.ts);
}
function listen() {
  if (stopLive || !key) return;
  stopLive = onSnapshot(query(liveBox(), where("t", ">", Date.now() - 7 * 864e5)), async (snap) => {
    const changed = snap.docChanges().filter((c) => c.type !== "removed" && !c.doc.metadata.hasPendingWrites).map((c) => c.doc.data().d);
    if (!changed.length || !key) return;
    merge(await readIndex(key, new TextEncoder().encode(changed.join("\n")), true));
    const l=$("cList"), bottom=l.scrollHeight-l.scrollTop-l.clientHeight<70;
    show(); if(bottom) toEnd(); cacheSoon();
  }, (e) => { stopLive = null; say("Live messages are off: " + e.message); });
}
// the list scrolls inside its own box, so the newest message always sits just above the text box
const toEnd = () => { const l = $("cList"); l.scrollTop = l.scrollHeight; };
const run = async (job) => { try { await job(); } catch (e) { say(e.message); } };

async function getToken() {
  if (token) return;
  const p = new GoogleAuthProvider();
  p.addScope("https://www.googleapis.com/auth/drive.appdata");
  p.setCustomParameters({ login_hint: auth.currentUser.email });
  const res = await reauthenticateWithPopup(auth.currentUser, p);
  setToken(GoogleAuthProvider.credentialFromResult(res).accessToken, Date.now() + ((Number(res._tokenResponse?.oauthExpireIn) || 3600) - 120) * 1000);
  screen();
}
async function connect() {
  await getToken();
  if (key) await load(); else say("Enter your My Chat backup password.");
}
const ensure = async () => { await getToken(); if (!files.length) await listFiles(); };

async function unlock() {
  say("Unlocking…");
  await listFiles();
  for (const k of named("chat_key.json")) {
    try { key = await openKeyBlob(decode(await get(k)), $("cPw").value); break; } catch { /* try an older key file */ }
  }
  if (!key) return say("Could not open the backup. Check the password.");
  $("cPw").value = "";
  remembered = $("cKeep").checked;
  if (remembered) await remember({ uid: auth.currentUser.uid, key });
  await load();
}

async function send() {
  const x = $("cText").value.trim();
  if (!x || $("cSend").disabled) return;
  $("cSend").disabled = true;
  try {
    const now = Date.now(), m = { id: now, ts: now, k: "text", x, u: now };
    const sessionKey=key, ref=doc(liveBox(), String(now));
    const d = await sealLine(key, m);
    if(key!==sessionKey)return;
    // Update after acknowledgement so rejected writes never enter the sealed cache.
    await setDoc(ref, { d, t: now });
    if(key!==sessionKey)return;
    merge([m]); if ($("cText").value.trim() !== x) {show(); cacheSoon(); return;}
    $("cText").value = ""; $("cText").style.height = "";
    show(); toEnd(); cacheSoon();
  } finally { $("cSend").disabled = false; }
}

const el = (tag, cls, txt) => { const n = document.createElement(tag); n.className = cls || ""; if (txt) n.textContent = txt; return n; };

async function blobOf(m, type) {
  if (!files.length) await listFiles();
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
  if (m.k === "image") {
    const img = el("img"); img.alt = m.n || "Photo"; img.msg = m; img.style.minHeight = "120px"; img.onload = () => { img.style.minHeight = ""; };
    if (token) { box.append(img); seen.observe(img); }
    else {
      const b = el("button", "mini", "Show photo");
      b.onclick = () => run(async () => { await ensure(); b.replaceWith(img); seen.observe(img); });
      box.append(b);
    }
  }
  if (m.f) {
    const b = el("button", "mini", "Download " + (m.n || "file"));
    b.onclick = async () => {
      try {
        await ensure();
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
    box.append(t);
  }
  return box;
}

function show() {
  const q = $("cQ").value.trim().toLowerCase();
  seen.disconnect();
  let day = "";
  const out = [];
  for (const m of messages) {
    if (m.d) continue;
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
    if (!m.sc) bindMenu(row,m);
    out.push(row);
  }
  $("cList").replaceChildren(...out);
}

let menu,editor;
function dismiss(){menu?.remove();menu=null}
document.addEventListener("pointerdown",e=>{if(!menu?.contains(e.target)) dismiss()});
document.addEventListener("keydown",e=>{if(e.key==="Escape") dismiss()});
window.addEventListener("hashchange",()=>{dismiss();editor?.close()});
window.addEventListener("scroll",dismiss,true);
function bindMenu(row,m){
  row.tabIndex=0;
  let timer;
  const open=(x,y)=>{
    clearTimeout(timer);
    dismiss();
    if(!row.isConnected || !key)return;
    menu=el("div","msgActions");
    const item=(label,fn)=>{
      const b=el("button","",label);
      b.onclick=()=>{dismiss();run(fn)};
      menu.append(b);
    };
    if(m.x||m.n)item(m.x?"Copy":"Copy filename",async()=>{
      await navigator.clipboard.writeText(m.x||m.n);say("Copied");
    });
    if(m.k==="text"&&!m.f){
      item("Edit",()=>changeMessage(m,false));
      item("Delete",()=>changeMessage(m,true));
    }
    if(!menu.childElementCount)return dismiss();
    document.body.append(menu);
    menu.style.left=Math.max(6,Math.min(x,innerWidth-menu.offsetWidth-8))+"px";
    menu.style.top=Math.max(6,Math.min(y,innerHeight-menu.offsetHeight-8))+"px";
    menu.firstChild.focus({preventScroll:true});
  };
  row.oncontextmenu=e=>{e.preventDefault();open(e.clientX,e.clientY)};
  row.onkeydown=e=>{if(e.key==="ContextMenu"||e.shiftKey&&e.key==="F10"){
    e.preventDefault();const r=row.getBoundingClientRect();open(r.left,r.top);
  }};
  row.onpointerdown=e=>{if(e.pointerType==="touch")timer=setTimeout(()=>open(e.clientX,e.clientY),500)};
  row.onpointermove=row.onpointerup=row.onpointercancel=()=>clearTimeout(timer);
}
function changeMessage(m,del){
  const dialog=editor=el("dialog");
  dialog.innerHTML='<form><h3></h3><textarea required></textarea><div class="oLine"><button type="button" class="mini">Cancel</button><button class="btn"></button></div></form>';
  const [title,input,cancel,save]=dialog.querySelectorAll("h3,textarea,button");
  title.textContent=del?"Delete this message from My Chat?":"Edit message";
  input.value=m.x||"";input.hidden=input.disabled=del;
  save.textContent=del?"Delete":"Save";
  cancel.onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  dialog.onsubmit=async e=>{
    e.preventDefault();
    if(!del&&!input.value.trim())return input.focus();
    if(!messages.includes(m)){dialog.close();return say("Message changed. Open it again.")}
    save.disabled=cancel.disabled=true;
    try{
      const u=Math.max(Date.now(),(m.u||m.ts)+1),ref=doc(liveBox(),String(m.id));
      const next={...m,u,...(del?{d:u,x:""}:{x:input.value.trim(),e:1})};
      delete next.waiting;
      const d=await sealLine(key,next);
      await setDoc(ref,{d,t:u});
      if(!key||!dialog.isConnected)return;
      merge([next]);show();cacheSoon();dialog.close();say(del?"Message deleted":"Changes saved");
    }catch(err){save.disabled=cancel.disabled=false;alert("Could not save. "+err.message)}
  };
  document.body.append(dialog);dialog.showModal();
}
