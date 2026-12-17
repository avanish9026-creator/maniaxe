// Profile and app settings. Edits the same small cloud record the phone syncs (users/{uid}/backup/sync_settings).
import { getFirestore, doc, runTransaction, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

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

  openDialog("Profile and settings", body, (form) => {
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
}
