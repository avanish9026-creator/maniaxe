/* ==========================================================================
   MANIAXE — GOOGLE SIGN-IN HANDOFF
   Maniaxe, Trakey Web and Ledra Web live on the same address (maniaxe.in),
   but Trakey/Ledra use their own Firebase project (trakey-b6002) because that
   is where the phone-app data lives. So we pass the Google sign-in across:

     1. Maniaxe signs the user in with Google and saves the Google ID token here.
     2. Trakey Web / Ledra Web find it and call signInWithCredential on their
        own project, so the user is already signed in when the page opens.

   The token is short-lived (about an hour). If it is missing, expired or
   rejected, the apps simply show their normal "Sign in with Google" button.
   No Firebase imports here: each app passes in its own SDK functions.
   ========================================================================== */

const KEY = "maniaxeGoogleHandoff";
const MAX_AGE_MS = 50 * 60 * 1000;

export function saveHandoff(credential) {
  try {
    if (!credential || !credential.idToken) return;
    localStorage.setItem(KEY, JSON.stringify({ idToken: credential.idToken, at: Date.now() }));
  } catch (_) {}
}

export function clearHandoff() {
  try { localStorage.removeItem(KEY); } catch (_) {}
}

export function hasHandoff() {
  try {
    const h = JSON.parse(localStorage.getItem(KEY) || "null");
    return !!(h && h.idToken && Date.now() - h.at < MAX_AGE_MS);
  } catch (_) { return false; }
}

/** Returns true if the user was signed in with the Maniaxe Google account. */
export async function ssoSignIn(auth, GoogleAuthProvider, signInWithCredential) {
  if (!hasHandoff()) { clearHandoff(); return false; }
  try {
    const { idToken } = JSON.parse(localStorage.getItem(KEY));
    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
    return true;
  } catch (err) {
    console.warn("Maniaxe single sign-on was not accepted:", err && err.code);
    clearHandoff();
    return false;
  }
}

/* One login for the whole site: sign the same Google account into the Trakey and Ledra projects too.
   Each app keeps its own saved session, so it then opens straight on its home page. */
const PROJECTS = [
  { apiKey: "AIzaSyDjq71StPRBPhJ5Fplt1Bhe7D96An3V1lc", authDomain: "trakey-b6002.firebaseapp.com", projectId: "trakey-b6002", appId: "1:164803851209:web:9ecca1501b27e0afadee18" },
  { apiKey: "AIzaSyC-XXu2cbUlnJCMMeCFSuYAtpM0sL1V5eg", authDomain: "ledra-f8331.firebaseapp.com", projectId: "ledra-f8331", appId: "1:177556433624:web:b6197f0da2aa365b4ac5ad" },
];

export const ssoErrors = [];   // filled by eachProject: { project, code } for every project that refused

async function eachProject(work) {
  ssoErrors.length = 0;
  const base = "https://www.gstatic.com/firebasejs/10.14.1/";
  const [A, F] = await Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js")]);
  for (const config of PROJECTS) {
    let app;
    try {
      app = A.initializeApp(config); // default name, so the saved session is the one that site reads
      const auth = F.getAuth(app);
      await auth.authStateReady();
      await work(F, auth);
    } catch (err) {
      console.warn("Single sign-on failed for " + config.projectId, err && err.code);
      ssoErrors.push({ project: config.projectId, code: (err && err.code) || String(err && err.message || err) });
    } finally {
      if (app) await A.deleteApp(app);
    }
  }
}

export const signInEverywhere = (credential) => credential?.idToken
  ? eachProject((F, auth) => F.signInWithCredential(auth, F.GoogleAuthProvider.credential(credential.idToken))).catch(console.warn)
  : Promise.resolve();
export const signOutEverywhere = () => eachProject((F, auth) => F.signOut(auth)).catch(console.warn);

/* ---------- one login page for the whole site ---------- */
export const goLogin = (next) => location.replace("/login.html?next=" + encodeURIComponent(next));
export const goLogout = () => location.assign("/login.html?logout=1");

/** Signs the Google credential into Trakey and Ledra; false if either refused it. */
export async function connectApps(credential) {
  let ok = 0;
  await eachProject(async (F, auth) => { await F.signInWithCredential(auth, F.GoogleAuthProvider.credential(credential.idToken)); ok++; });
  return ok === PROJECTS.length;
}
export async function appsConnected(uidEmail) {
  let ok = 0;
  await eachProject(async (F, auth) => { if (auth.currentUser?.email === uidEmail) ok++; });
  return ok === PROJECTS.length;
}
