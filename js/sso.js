// Clear old handoffs. Cross-project login now runs only within the sign-in page.
// Keep these exports compatible with previously cached callers.
export function clearHandoff() {
  try { localStorage.removeItem("maniaxeGoogleHandoff"); } catch (_) {}
}
clearHandoff();
export function saveHandoff() { clearHandoff(); }
export function hasHandoff() { return false; }
export async function ssoSignIn() { clearHandoff(); return false; }

/* One login for the Typing and Ledra: sign the same Google account into the Ledra projects too.
   Each app keeps its own saved session, so it then opens straight on its home page. */
const PROJECTS = [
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

/* ---------- one login page for the Typing and Ledra ---------- */
export const goLogin = (next) => location.replace("/login.html?next=" + encodeURIComponent(next));
export const goLogout = () => location.assign("/login.html?logout=1");

/** Signs the Google credential into Ledra; false if either refused it. */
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
