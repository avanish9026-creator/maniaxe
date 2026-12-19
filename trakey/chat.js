import {packArchive,openArchive,asText} from "./archive.js";
// My Chat, shown inside Trakey Web. It stays loaded while you move around the site.
import { GoogleAuthProvider, reauthenticateWithPopup, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { writeBatch, getFirestore, collection, doc, setDoc, onSnapshot, query, where } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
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
  undoDelete();
  closePanel(); files=[];clearTimeout(cacheTimer);
  selected.clear(); dismiss(); editor?.close();
  stopLive?.(); stopLive = null;
  key = null; messages = []; remembered = false; setToken(null);
  $("cList").replaceChildren();
  $("cQ").value=$("cText").value="";$("cQ").hidden=true;paint();
  await remember(null);
  await store("readwrite", (s) => s.delete(CACHE)).catch(() => {});
}

export async function mount(root, firebaseAuth) {
  auth = firebaseAuth;
  root.innerHTML = `<header class="chatHead"><a href="#overview" aria-label="Back to Home">‹</a><div class="avatar">T</div><div class="chatWho"><b>My Chat</b><div id="cStatus" tabindex="0" role="status"></div></div>
    <button id="findChat" class="iconbtn" aria-label="Search messages" hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button>
    <details id="chatOptions" hidden><summary aria-label="Chat options">⋮</summary><div><button data-tool="backup">Backup</button><button data-tool="look">Settings</button><button data-tool="jump">Jump to date</button><button data-tool="export">Export chat</button><button data-tool="hidden">Hidden messages</button><button data-tool="clear" class="danger">Clear chat</button><button id="cMore">Refresh from Drive</button><button id="cForget">Lock &amp; forget device</button></div></details></header>
    <div class="chatbox">
      <button class="btn" id="cConnect">Connect Google Drive</button>
      <div id="cUnlock" hidden><input id="cPw" type="password" placeholder="Backup password" autocomplete="off">
        <label class="m"><input id="cKeep" type="checkbox" checked> Keep unlocked on this computer</label><br><button class="btn" id="cOpen">Open chat</button></div>
      <div id="cChat" hidden><input hidden id="cQ" type="search" placeholder="Search messages"><div hidden id="bulk"><b id="countPicked"></b><button id="copyMany" class="mini">Copy</button><button id="delMany" class="mini">Delete</button><button id="unpick" aria-label="Clear selection" class="mini">✕</button></div><div id="cList"></div>
        <div class="send"><textarea id="cText" rows="1" placeholder="Write a message"></textarea><button class="btn" id="cSend" aria-label="Send" title="Send"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V4M5 11l7-7 7 7"/></svg></button></div></div>
    </div>
    `;
  applyLook();
  for(const b of root.querySelectorAll("[data-tool]"))b.onclick=()=>tools[b.dataset.tool]();
  $("findChat").onclick=()=>{
    const q=$("cQ");q.hidden=!q.hidden;
    if(q.hidden){q.value="";show();toEnd()}else q.focus();
  };
  $("cQ").onkeydown=e=>{if(e.key==="Escape")$("findChat").click()};
  document.addEventListener("click",e=>{if(!e.target.closest("#chatOptions summary"))$("chatOptions").open=false});
  $("copyMany").onclick=()=>run(async()=>{
    await navigator.clipboard.writeText(picked().map(m=>m.x).join("\n"));
    clearPick();say("Messages copied");
  });
  $("delMany").onclick=()=>run(deletePicked);
  $("unpick").onclick=clearPick;
  window.addEventListener("hashchange",()=>{closePanel();clearPick();$("chatOptions").open=false});
  window.visualViewport?.addEventListener("resize",fit);
  window.visualViewport?.addEventListener("scroll",fit);
  fit();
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
  if (key && await loadCache()) { show(); toEnd(); say(`${messages.filter(m=>!m.d&&!m.sc).length} messages · saved on this computer`); }
  listen();
  if (token && key) await run(load);
  else if (key) { if (!messages.length) say("Live messages are on. Tap Refresh from Google Drive to load older ones."); }
  else say(token ? "Enter your My Chat backup password." : "Connect Google Drive to open your chat.");
}

// the messages are also kept on this computer, sealed with the chat key, so later visits open at once
async function saveCache() {
  if (!remembered || !key) return;
  const session=key;
  try {
    const lines = await Promise.all(messages.map(({ waiting, ...m }) => sealLine(key, m)));
    if(session!==key||!remembered)return;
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
  $("findChat").hidden=$("chatOptions").hidden=!key;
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
  const loadingKey=key;
  say("Loading your chat…");
  await listFiles();
  const waiting = [];
  for (const f of files.filter((f) => f.name.startsWith("chat_web_"))) waiting.push(...await readIndex(key, await get(f)));
  for (const i of named("chat_index.bin")) {
    const list = await readIndex(key, await get(i), true);
    if (loadingKey!==key)return;
    if (!list.length) continue;
    const have = new Set(list.map((m) => m.id));
    const live = messages;
    messages = [...list, ...waiting.filter((m) => !have.has(m.id)).map((m) => ({ ...m, waiting: true }))].sort((a, b) => a.ts - b.ts);
    merge(live); listen();
    say(`${messages.filter(m=>!m.d&&!m.sc).length} messages · phone backup ${new Date(i.modifiedTime).toLocaleString()}`);
    screen(); show(); toEnd(); cacheSoon();
    return;
  }
  if(loadingKey!==key)return;
  closePanel();key = null; await remember(null); screen();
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
    const session=key, updates=await readIndex(session,new TextEncoder().encode(changed.join("\n")),true);
    if(key!==session)return;
    merge(updates);
    const l=$("cList"), bottom=l.scrollHeight-l.scrollTop-l.clientHeight<70;
    show(); if(bottom) toEnd(); cacheSoon();
  }, (e) => { stopLive = null; say("Live messages are off: " + e.message); });
}
// the list scrolls inside its own box, so the newest message always sits just above the text box
const toEnd = () => { const l = $("cList"); l.scrollTop = l.scrollHeight; };
const run = async (job) => { try { await job(); } catch (e) { say(e.message); } };

async function getToken() {
  if (token&&readToken()) return;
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
    if (m.d||m.sc||pending?.skip.has(m)) continue;
    if (q && (m.sc || !`${m.x} ${m.n}`.toLowerCase().includes(q))) continue;
    const when = new Date(m.ts), d = when.toDateString();
    if (d !== day) out.push(el("span", "day", (day = d)));
    const row = el("div", "msg");
    row.msgTime=m.ts;
    row.append(body(m));
    row.append(el("small", "", [m.waiting ? "Waiting for phone" : "", m.p ? "Pinned" : "", m.e ? "Edited" : "", when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · ")));
    bindMenu(row,m);
    if(eligible(m)){
      row.mid=m.id;
      row.addEventListener("click",e=>{
        if(!selected.size)return;
        e.stopPropagation();e.preventDefault();
        if(Date.now()>ignoreTap)toggle(m.id);
      },true);
      row.addEventListener("keydown",e=>{if(selected.size&&[" ","Enter"].includes(e.key)){e.preventDefault();toggle(m.id)}});
    }
    out.push(row);
  }
  for(const img of $("cList").querySelectorAll("img"))if(img.src.startsWith("blob:"))URL.revokeObjectURL(img.src);
  $("cList").replaceChildren(...out);
  if(!out.length)$("cList").append(el("span","day",q?"No matches":"Send yourself a message"));
  paint();
}

let menu,editor;
function dismiss(){menu?.remove();menu=null}
document.addEventListener("pointerdown",e=>{if(!menu?.contains(e.target)) dismiss()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(menu)dismiss();else clearPick()}});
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
      item(selected.has(m.id)?"Deselect":"Select",()=>toggle(m.id));
      item("Hide",()=>changeVisibility(m,true));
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
  row.onpointerdown=e=>{if(e.pointerType==="touch")timer=setTimeout(()=>{ignoreTap=Date.now()+450;open(e.clientX,e.clientY)},450)};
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
    if(del){dialog.close();queueDelete([m]);return}
    save.disabled=cancel.disabled=true;
    try{
      const u=Math.max(Date.now(),(m.u||m.ts)+1),ref=doc(liveBox(),String(m.id));
      const next={...m,u,x:input.value.trim(),e:1};
      delete next.waiting;
      const d=await sealLine(key,next);
      await setDoc(ref,{d,t:u});
      if(!key||!dialog.isConnected)return;
      merge([next]);show();cacheSoon();dialog.close();say("Changes saved");
    }catch(err){save.disabled=cancel.disabled=false;alert("Could not save. "+err.message)}
  };
  document.body.append(dialog);dialog.showModal();
}

const selected=new Set();
let ignoreTap=0;
const eligible=m=>!m.d&&!m.sc&&!m.f&&m.k==="text";
const picked=()=>messages.filter(m=>eligible(m)&&selected.has(m.id));
function fit(){
  const vp=window.visualViewport;
  if(!vp)return;
  $("chatview").style.setProperty("--chatH",vp.height+"px");
  $("chatview").style.setProperty("--chatY",vp.offsetTop+"px");
}
function clearPick(){selected.clear();paint()}
function toggle(id){
  if(selected.has(id))selected.delete(id);
  else if(selected.size<100)selected.add(id);
  else say("Select up to 100 messages");
  paint();
}
function paint(){
  if(selected.size){
    const valid=new Set(picked().map(m=>m.id));
    for(const id of selected)if(!valid.has(id))selected.delete(id);
  }
  const list=$("cList"),nearEnd=list.scrollHeight-list.clientHeight-list.scrollTop<10;
  $("bulk").hidden=!selected.size;
  if(nearEnd)toEnd();
  $("countPicked").textContent=selected.size+" selected";
  $("cList").classList.toggle("picking",!!selected.size);
  for(const row of $("cList").children)if(row.mid!=null){
    row.classList.toggle("pickable",!!selected.size);
    row.classList.toggle("chosen",selected.has(row.mid));
  }
}
let pending=null;
function undoDelete(){
  const job=pending;
  if(!job||job.started)return;
  clearInterval(job.tick);clearTimeout(job.timeout);
  pending=null;job.bar.remove();
  if(key===job.session){show();$("cList").scrollTop=job.scroll;say("Deletion cancelled")}
}
window.addEventListener("pagehide",undoDelete);
window.addEventListener("hashchange",undoDelete);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&pending&&!document.querySelector("dialog[open]"))undoDelete()});
function queueDelete(list){
  if(pending)return say("Finish or undo the current deletion first.");
  if(!key||!list.length||list.some(m=>!eligible(m)||!messages.includes(m)))return say("Chat changed. Check the messages and try again.");
  const bar=el("div","undoBar"),label=el("span"),button=el("button","mini","Undo");
  bar.setAttribute("role","status");button.type="button";button.onclick=undoDelete;
  bar.append(label,button);
  const job=pending={list,skip:new Set(list),session:key,scroll:$("cList").scrollTop,bar,label,button,started:false};
  selected.clear();show();
  $("cChat").insertBefore(bar,$("cList").nextSibling);
  const end=Date.now()+6000;
  const update=()=>label.textContent="Deleting "+list.length+(list.length===1?" message":" messages")+" in "+Math.max(1,Math.ceil((end-Date.now())/1000))+"s";
  update();job.tick=setInterval(update,250);
  job.timeout=setTimeout(()=>commitDelete(job),6000);
}
async function commitDelete(job){
  if(job!==pending||job.started)return;
  if(job.session!==key||$("chatview").hidden)return undoDelete();
  job.started=true;clearInterval(job.tick);job.button.hidden=true;
  const {session,list}=job;
  let count=0;
  try{
    for(let i=0;i<list.length;i+=100){
      if(session!==key)return;
      job.label.textContent="Deleting messages · "+count+" / "+list.length;
      const chunk=list.slice(i,i+100),batch=writeBatch(getFirestore(auth.app)),box=liveBox(),updates=[];
      for(const m of chunk){
        const u=Math.max(Date.now(),(m.u||m.ts)+1),next={...m,u,d:u,x:""};
        batch.set(doc(box,String(m.id)),{d:await sealLine(session,next),t:u});updates.push(next);
      }
      if(session!==key)return;
      if(chunk.some(m=>!messages.includes(m)))throw Error("Chat changed. Review the remaining messages.");
      await batch.commit();
      if(session!==key)return;
      count+=chunk.length;merge(updates);cacheSoon();
    }
    say(count+(count===1?" message deleted":" messages deleted"));
  }catch(e){if(session===key)say(count+" deleted. "+e.message)}
  finally{
    job.bar.remove();
    if(job===pending)pending=null;
    if(session===key)show();
  }
}
function deletePicked(){
  const list=picked();
  if(list.length&&confirm("Delete "+list.length+" selected messages from My Chat? You have 6 seconds to undo."))queueDelete(list);
}

// Chat menu. Dialogs belong to the current unlocked session only.
let panel=null,hideTimer;
function closePanel(){
  clearTimeout(hideTimer);
  if(panel){panel.close();panel.remove();panel=null}
}
function sheet(title,markup,action,submit){
  closePanel();
  const d=panel=el("dialog","chatSheet"),session=key;
  d.innerHTML='<form><h3></h3>'+markup+'<p class="m" role="status"></p><div class="btnrow"><button type="button" class="mini">Close</button>'+(action?'<button class="btn" type="submit"></button>':'')+'</div></form>';
  const f=d.querySelector("form"),status=f.querySelector("[role=status]"),ok=f.querySelector("[type=submit]");
  d.querySelector("h3").textContent=title;
  f.querySelector("button[type=button]").onclick=closePanel;
  const valid=()=>d===panel&&d.open&&key===session;
  if(ok)ok.textContent=action;
  d.onclose=()=>{if(panel===d)closePanel()};
  f.onsubmit=async e=>{
    e.preventDefault();
    if(!ok||ok.disabled||!valid())return;
    ok.disabled=true;status.textContent="Working…";
    try{
      await submit(new FormData(f),valid,status);
      if(valid())closePanel();
    }catch(err){if(valid()){status.textContent=err.message;ok.disabled=false}}
  };
  document.body.append(d);d.showModal();return d;
}
const visibleTexts=()=>messages.filter(eligible);
const dayKey=ts=>{
  const d=new Date(ts);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
};
function downloadFile(blob,name){
  const a=el("a");a.href=URL.createObjectURL(blob);a.download=name;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const lookKey=()=>"trakey:chatLook:"+auth.currentUser.uid;
function applyLook(prefs){
  if(!prefs){try{prefs=JSON.parse(localStorage.getItem(lookKey()))}catch{}}
  const root=$("chatview");
  root.dataset.wall=prefs?.wall||"dots";
  root.dataset.bubble=prefs?.bubble||"sky";
  root.style.setProperty("--chatSize",Math.max(13,Math.min(24,Number(prefs?.size)||15))+"px");
}
async function verifyHidden(password){
  const session=key;
  await getToken();
  await listFiles();
  if(!named("chat_key.json").length)throw Error("No backup key found in Drive.");
  const proof=await sealLine(session,{id:1,ts:1,x:"verify"});
  for(const file of named("chat_key.json")){
    const data=await get(file);
    try{
      const candidate=await openKeyBlob(decode(data),password);
      if((await readIndex(candidate,new TextEncoder().encode(proof))).length)return;
    }catch{}
  }
  throw Error("Check your My Chat backup password.");
}
async function changeVisibility(m,hidden){
  if(!key||m.d||m.k!=="text"||m.f||!messages.includes(m))throw Error("Message changed. Reopen it.");
  const session=key,ref=doc(liveBox(),String(m.id));
  const next={...m,sc:hidden?1:0,u:Math.max(Date.now(),(m.u||m.ts)+1)};
  delete next.waiting;
  const d=await sealLine(session,next);
  if(session!==key||!messages.includes(m))return;
  await setDoc(ref,{d,t:next.u});
  if(session!==key)return;
  merge([next]);show();cacheSoon();say(hidden?"Moved to Hidden messages":"Message restored");
}
function hiddenList(){
  const d=sheet("Hidden messages",'<p class="m">Closes automatically in one minute.</p><section></section>');
  const list=d.querySelector("section");
  for(const m of messages.filter(x=>x.sc&&!x.d).reverse()){
    const entry=el("article","oBox");
    entry.append(el("small","",new Date(m.ts).toLocaleString()),el("p","",m.x||m.n||"Attachment"));
    if(m.k==="text"&&!m.f){
      const b=el("button","mini","Unhide");
      b.type="button";
      b.onclick=async()=>{
        b.disabled=true;
        try{await changeVisibility(m,false);if(panel===d)hiddenList()}
        catch(e){b.disabled=false;d.querySelector("[role=status]").textContent=e.message}
      };
      entry.append(b);
    }else entry.append(el("small","","Manage attachments on your phone."));
    list.append(entry);
  }
  if(!list.childElementCount)list.textContent="No hidden messages.";
  d.dataset.private="true";hideTimer=setTimeout(closePanel,60000);
}
document.addEventListener("visibilitychange",()=>{if(document.hidden&&panel?.dataset.private)closePanel()});
const scopeNote="Only loaded, visible text messages are included. Hidden messages, attachments and files are excluded.";
const tools={
  look(){
    const root=$("chatview");
    const d=sheet("Chat settings",`<label>Text size</label><input type="range" name="size" min="13" max="24"><output></output>
      <label>Background</label><select name="wall"><option value="dots">Dots</option><option value="plain">Plain</option><option value="night">Mountain night</option><option value="grid">Grid</option></select>
      <label>Message colour</label><select name="bubble"><option value="sky">Sky</option><option value="mint">Mint</option><option value="violet">Violet</option><option value="slate">Slate</option></select>
      <div class="lookSample">Your messages will look like this.</div><small>Saved on this browser.</small>`,"Save",fd=>{
      const prefs=Object.fromEntries(fd);localStorage.setItem(lookKey(),JSON.stringify(prefs));applyLook(prefs);
    });
    const f=d.querySelector("form"),fields=f.elements;
    fields.wall.value=root.dataset.wall;fields.bubble.value=root.dataset.bubble;fields.size.value=parseInt(root.style.getPropertyValue("--chatSize"));
    f.oninput=()=>{const s=f.querySelector(".lookSample");s.style.fontSize=fields.size.value+"px";s.dataset.bubble=fields.bubble.value;f.querySelector("output").textContent=fields.size.value+" px"};
    f.oninput();
  },
  jump(){
    const rows=messages.filter(m=>!m.d&&!m.sc);
    if(!rows.length)return say("No messages to jump to.");
    sheet("Jump to date",'<label>Choose a day</label><input type="date" name="day" required><p class="m">Opens the first message on or after this date.</p>',"Jump",fd=>{
      const target=messages.find(m=>!m.d&&!m.sc&&dayKey(m.ts)>=fd.get("day"));
      if(!target)throw Error("There are no loaded messages on or after that date.");
      $("cQ").value="";$("cQ").hidden=true;show();
      const row=[...$("cList").children].find(r=>r.msgTime===target.ts);
      row?.scrollIntoView({block:"center"});row?.classList.add("jumpMark");setTimeout(()=>row?.classList.remove("jumpMark"),2200);
    });
  },
  export(){
    sheet("Export chat",'<p>'+scopeNote+'</p><p>This creates a readable, unencrypted text file. Anyone with the file can read it.</p>',"Download TXT",()=>{
      const rows=visibleTexts();if(!rows.length)throw Error("No visible text messages.");
      downloadFile(new Blob([asText(rows)],{type:"text/plain;charset=utf-8"}),"Trakey-chat-"+dayKey(Date.now())+".txt");
    });
  },
  backup(){
    const d=sheet("Backup",'<p>Download an encrypted copy to this device. Your Android Drive backup stays unchanged.</p><p class="m">'+scopeNote+'</p><label>New archive password</label><input type="password" name="pw" required minlength="12" autocomplete="new-password"><label>Repeat password</label><input type="password" name="again" required autocomplete="new-password"><p class="m">Use 12 or more characters. Lost archive passwords cannot be recovered.</p>',"Download backup",async(fd,valid)=>{
      const rows=visibleTexts();if(!rows.length)throw Error("No visible text messages.");
      if(fd.get("pw")!==fd.get("again"))throw Error("Passwords do not match.");
      const blob=await packArchive(rows,fd.get("pw"));
      if(valid())downloadFile(blob,"Trakey-"+dayKey(Date.now())+".trk");
    });
    const b=el("button","mini","Open a backup");b.type="button";b.onclick=tools.open;d.querySelector(".btnrow").append(b);
  },
  open(){
    sheet("Open a backup",'<p>Read a saved web archive without changing your live chat.</p><input type="file" name="file" required accept=".trk"><label>Archive password</label><input type="password" name="pw" required autocomplete="off">',"Open",async(fd,valid)=>{
      const rows=await openArchive(fd.get("file"),fd.get("pw"));
      if(!valid())return;
      const d=sheet("Backup · read only","<pre></pre>");
      d.dataset.private="true";d.querySelector("pre").textContent=asText(rows);
    });
  },
  hidden(){
    sheet("Hidden messages",'<p>Verify your My Chat backup password with the key from Google Drive.</p><input type="password" name="pw" required autocomplete="off" aria-label="Backup password">',"Unlock",async(fd,valid)=>{
      await verifyHidden(fd.get("pw"));if(valid())hiddenList();
    });
  },
  clear(){
    const list=visibleTexts();
    if(!list.length)return say("No visible text messages to clear.");
    sheet("Clear chat",'<p class="clearWarning"></p><p>'+scopeNote+' This includes messages outside your search. Deletes sync to your phone. Older Drive backups remain unchanged. You have 6 seconds to undo before deletion starts.</p><label>Type CLEAR to confirm</label><input type="text" name="confirm" required autocomplete="off">',"Delete messages",async(fd,valid,status)=>{
      if(fd.get("confirm")!=="CLEAR")throw Error("Type CLEAR exactly to confirm.");
      queueDelete(list);
    }).querySelector(".clearWarning").textContent="Delete "+list.length+" text messages from My Chat?";
  }
};
