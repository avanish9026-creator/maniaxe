// Profile and app settings. Edits the same small cloud record the phone syncs (users/{uid}/backup/sync_settings).
import { avatarSvgUrl, AVATAR_COUNT } from "./avatars.js";
import { getFirestore, doc, runTransaction, getDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const ACCENTS = ["Sky blue", "Mint", "Violet", "Pink", "Orange", "Yellow", "Coral", "Teal", "White", "Red", "Gold", "Indigo"];
// [preference file, key, type, label, default, choices]
const FIELDS = [
  ["trakey_profile", "name", "s", "Name", ""],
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
    if (type === "b") return `<label class="switchRow"><input type="checkbox" name="${key}" ${shown[i] ? "checked" : ""}> ${label}</label>`;
    if (choices) return `<label>${label}</label><select name="${key}">${choices.map(([v, t]) => `<option value="${v}" ${String(v) === String(shown[i]) ? "selected" : ""}>${t}</option>`).join("")}</select>`;
    return `<label>${label}</label><input type="text" name="${key}" maxlength="120" value="${esc(shown[i])}">`;
  });
  const sections=[["Profile",0,2],["App appearance",2,5],["Notifications",5,8],["Alert defaults",8,12],["Text size",12,14]];
  const groups=sections.map(([title,a,b])=>`<section class="oBox"><h3>${title}</h3>${body.slice(a,b).join("")}</section>`).join("");

  openDialog("Profile and settings", groups, (form) => {
    // only what was changed is written, so other settings stay as they are
    const changes = [];
    FIELDS.forEach(([file, key, type], i) => {
      const v = type === "b" ? form.get(key) !== null : type === "i" ? Number(form.get(key)) : String(form.get(key)).trim();
      if (v !== shown[i] && !(key === "name" && !v)) changes.push([file, key, type, v]);
    });
    if (!changes.length) return toast("No changes to save");
    return runTransaction(db, async (tx) => {
      const old = (await tx.get(ref)).data() || {};
      const now = JSON.parse(old.data || "{}");
      for (const [file, key, t, v] of changes) (now[file] ||= {})[key] = { t, v };
      tx.set(ref, { data: JSON.stringify(now), updatedAt: Math.max(Date.now(), (old.updatedAt || 0) + 1), by: "web" });
    }).then(() => { FIELDS.forEach(([,k],i)=>{const c=changes.find(x=>x[1]===k);if(c)shown[i]=c[3]}); saved(Object.fromEntries(changes.map((c) => [c[1], c[3]]))); toast("Saved. Your phone will update."); })
      .catch((e) => { console.error(e); toast("Could not save settings"); });
  });
}

// Profile photo: set on the phone (kept at users/{uid}/backup/profile_photo). The website only shows it.
const photoRef = (app, uid) => doc(getFirestore(app), "users", uid, "backup", "profile_photo");
function paint(data) {
  document.documentElement.style.setProperty("--photo", data ? `url("${data}")` : "none");
  document.documentElement.classList.toggle("has-photo", !!data);
}
let stops = [];
// What the circle shows, in this order: the Trakey avatar chosen in the app, a photo picked from the phone's gallery,
// the Google account photo, and otherwise just the first letter of the name (the page draws that itself).
export async function showPhoto(app, uid, user) {
  stops.forEach((f) => f()); stops = [];
  if (!uid) return paint("");
  const db = getFirestore(app), now = { avatar: 0, photo: "", google: user?.photoURL || "" };
  const apply = () => paint(now.avatar >= 1 && now.avatar <= AVATAR_COUNT ? avatarSvgUrl(now.avatar) : now.photo || now.google);
  apply();
  stops.push(onSnapshot(photoRef(app, uid), (snap) => {
    const data = snap.data()?.data || "";
    now.photo = data.startsWith("data:image/jpeg;base64,") ? data : "";
    apply();
  }, (e) => console.warn(e)));
  stops.push(onSnapshot(doc(db, "users", uid, "backup", "sync_settings"), (snap) => {
    try { now.avatar = Number(JSON.parse(snap.data()?.data || "{}").trakey_profile?.avatar_id?.v) || 0; } catch { now.avatar = 0; }
    apply();
  }, (e) => console.warn(e)));
}
