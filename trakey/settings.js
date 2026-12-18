// Profile and app settings. Edits the same small cloud record the phone syncs (users/{uid}/backup/sync_settings).
import { getFirestore, doc, runTransaction, getDoc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const ACCENTS = ["Sky blue", "Mint", "Violet", "Pink", "Orange", "Yellow", "Coral", "Teal", "White", "Red", "Gold", "Indigo"];
// [preference file, key, type, label, default, choices]
const FIELDS = [
  ["trakey_profile", "name", "s", "Name", ""],
  ["trakey_profile", "bio", "s", "Bio", ""],
  ["trakey_profile", "location", "s", "Location", ""],
  ["trakey_appearance", "theme", "s", "App theme", "Dark", ["Dark", "Light", "System"].map((v) => [v, v])],
  ["trakey_appearance", "accent", "i", "Accent colour", 0, ACCENTS.map((n, i) => [i, n])],
  ["trakey_appearance", "amoled", "b", "Pure black (dark theme)", false],
  ["trakey_app_preferences", "notifications_enabled", "b", "App notifications", true],
  ["trakey_app_preferences", "goal_notifications", "b", "Goal notifications", true],
  ["trakey_app_preferences", "task_notifications", "b", "Task notifications", true],
  ["trakey_alert_defaults", "enabled", "b", "New alerts start switched on", true],
  ["trakey_alert_defaults", "mode", "s", "New alert type", "alert", [["alert", "Alarm"], ["notify", "Notification"]]],
  ["trakey_alert_defaults", "repeat", "s", "New alert repeat", "Once", ["Once", "Daily", "Monthly", "Custom"].map((v) => [v, v])],
  ["trakey_alert_defaults", "minutes", "i", "New alert default time", -1, [[-1, "None (next minute)"], ...Array.from({ length: 24 }, (_, h) => [h * 60, `${String(h).padStart(2, "0")}:00`])]],
  ["trakey_text_size", "run_pct", "i", "Practice and exam text size", 100, [70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170].map((n) => [n, n + "%"])],
  ["trakey_text_size", "learn_pct", "i", "Learn text size", 100, [70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170].map((n) => [n, n + "%"])],
];

export async function openSettings({ app, uid, fallback, openDialog, esc, toast, saved }) {
  const db = getFirestore(app), ref = doc(db, "users", uid, "backup", "sync_settings");
  let prefs;
  try { prefs = JSON.parse((await getDoc(ref)).data()?.data || "{}"); } catch (e) { console.error(e); return toast("Could not load your settings"); }
  const shown = FIELDS.map(([file, key, , , def]) => prefs[file]?.[key]?.v ?? fallback[key] ?? def);
  const body = FIELDS.map(([, key, type, label, , choices], i) => {
    if (type === "b") return `<label><input type="checkbox" name="${key}" ${shown[i] ? "checked" : ""}> ${label}</label>`;
    if (choices) return `<label>${label}</label><select name="${key}">${choices.map(([v, t]) => `<option value="${v}" ${String(v) === String(shown[i]) ? "selected" : ""}>${t}</option>`).join("")}</select>`;
    return `<label>${label}</label><input type="text" name="${key}" maxlength="120" value="${esc(shown[i])}">`;
  }).join("");

  openDialog("Profile and settings", `<label>Profile photo (camera or gallery)</label><div class="avatar" id="ppreview" style="width:72px;height:72px;margin:6px 0;font-size:28px">${esc((shown[0] || "T").trim().charAt(0).toUpperCase() || "T")}</div><input type="file" id="pfile" accept="image/*"><button type="button" class="mini" id="pcam">Take photo with camera</button><div id="pbox"></div>` + body, (form) => {
    // only what was changed is written, so other settings stay as they are
    const changes = [];
    FIELDS.forEach(([file, key, type], i) => {
      const v = type === "b" ? form.get(key) !== null : type === "i" ? Number(form.get(key)) : String(form.get(key)).trim();
      if (v !== shown[i] && !(key === "name" && !v)) changes.push([file, key, type, v]);
    });
    if (!changes.length) return;
    runTransaction(db, async (tx) => {
      const old = (await tx.get(ref)).data() || {};
      const now = JSON.parse(old.data || "{}");
      for (const [file, key, t, v] of changes) (now[file] ||= {})[key] = { t, v };
      tx.set(ref, { data: JSON.stringify(now), updatedAt: Math.max(Date.now(), (old.updatedAt || 0) + 1), by: "web" });
    }).then(() => { saved(Object.fromEntries(changes.map((c) => [c[1], c[3]]))); toast("Saved. Your phone will update."); })
      .catch((e) => { console.error(e); toast("Could not save settings"); });
  });
  document.getElementById("pcam").onclick = () => camera(app, uid, toast);
  document.getElementById("pfile").onchange = (e) => e.target.files[0] && savePhoto(app, uid, e.target.files[0])
    .then(() => toast("Photo saved")).catch((err) => { console.error(err); toast("Could not save the photo"); });
}

// Profile photo: a small picture kept at users/{uid}/backup/profile_photo, shared with the app.
const photoRef = (app, uid) => doc(getFirestore(app), "users", uid, "backup", "profile_photo");
function paint(data) {
  document.documentElement.style.setProperty("--photo", data ? `url("${data}")` : "none");
  document.documentElement.classList.toggle("has-photo", !!data);
}
let stopPhoto = null;
// Live: a photo picked on the phone appears here without reloading, and the other way round.
export async function showPhoto(app, uid) {
  if (stopPhoto) { stopPhoto(); stopPhoto = null; }
  if (!uid) return paint("");
  stopPhoto = onSnapshot(photoRef(app, uid), (snap) => {
    const data = snap.data()?.data || "";
    paint(data.startsWith("data:image/jpeg;base64,") ? data : "");
  }, (e) => console.warn(e));
}
export async function savePhoto(app, uid, file) {
  const img = await createImageBitmap(file), side = Math.min(img.width, img.height);
  const canvas = Object.assign(document.createElement("canvas"), { width: 320, height: 320 });
  canvas.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320);
  const data = canvas.toDataURL("image/jpeg", 0.82);
  await setDoc(photoRef(app, uid), { data, updatedAt: Date.now() });
  paint(data);
}

async function camera(app, uid, toast) {
  const box = document.getElementById("pbox"), dlg = document.getElementById("dlg");
  if (box.firstChild) return;
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } }); }
  catch (e) { console.warn(e); return toast("Camera is blocked or not available"); }
  const video = Object.assign(document.createElement("video"), { srcObject: stream, autoplay: true, muted: true, playsInline: true });
  video.style.cssText = "width:100%;border-radius:12px;margin:8px 0";
  const snap = Object.assign(document.createElement("button"), { type: "button", className: "btn", textContent: "Use this picture" });
  const stop = () => { stream.getTracks().forEach((t) => t.stop()); box.replaceChildren(); };
  dlg.addEventListener("close", stop, { once: true });
  snap.onclick = () => savePhoto(app, uid, video).then(() => { toast("Photo saved"); stop(); })
    .catch((e) => { console.error(e); toast("Could not save the photo"); });
  box.append(video, snap);
}
