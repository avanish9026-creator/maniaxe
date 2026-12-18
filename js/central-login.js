// The only sign-in screen on maniaxe.in.
import "./firebase-auth.js";
import { GoogleAuthProvider, signInWithPopup, signOut } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { saveHandoff, clearHandoff, connectApps, appsConnected, signOutEverywhere, ssoErrors } from "./sso.js";

const auth = window.maniaxeAuth;
const button = document.getElementById("go"), msg = document.getElementById("msg");
const params = new URLSearchParams(location.search);
const wanted = new URL(params.get("next") || "/index.html", location.origin);
const next = wanted.origin === location.origin ? wanted.href : "/index.html"; // never leave the site
const isGmail = (email) => /@(gmail|googlemail)\.com$/i.test(email || "");

await auth.authStateReady();
if (params.has("logout")) {
  clearHandoff();
  await signOutEverywhere();
  await signOut(auth);
  history.replaceState(null, "", "/login.html");
  msg.textContent = "You are signed out everywhere.";
} else if (isGmail(auth.currentUser?.email) && await appsConnected(auth.currentUser.email)) {
  location.replace(next);
}
button.disabled = false;

button.onclick = async () => {
  button.disabled = true;
  msg.textContent = "";
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    const result = await signInWithPopup(auth, provider);
    if (!isGmail(result.user.email)) {
      await signOut(auth);
      throw new Error("Please use a @gmail.com account.");
    }
    const credential = GoogleAuthProvider.credentialFromResult(result);
    saveHandoff(credential);
    msg.textContent = "Signing you in to all apps…";
    if (!(await connectApps(credential))) {
      const why = ssoErrors.map((e) => (e.project === "ledra-f8331" ? "Ledra" : "Trakey") + " (" + e.code + ")").join(", ");
      throw new Error("Signed in to Typing, but " + (why || "Trakey or Ledra") + " refused the sign-in. Check the Firebase setting in LOGIN_SETUP.md.");
    }
    location.replace(next);
  } catch (error) {
    msg.textContent = error.code === "auth/popup-closed-by-user" ? "Sign-in was cancelled." : error.message;
    button.disabled = false;
  }
};
