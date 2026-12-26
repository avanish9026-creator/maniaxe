# Maniaxe — Update 3: DayBox + Ledra join the site

## What is new
- **Apps launcher** (☰ Apps) in the header: Maniaxe Typing, DayBox and Ledra, each with a *Web app* and a *Get the app* link. On phones the same links sit in the ☰ menu under "Apps". The main nav stays short (the old "App" item moved into the launcher).
- **DayBox page** (`app.html`, title "DayBox | Maniaxe"): two download buttons (Uptodown + direct GitHub APK), share menu (Uptodown / page / GitHub APK), and an "Open DayBox Web" button.
- **Ledra page** (`ledra.html`, title "Ledra | Maniaxe"): one GitHub APK download button, share menu (page / GitHub APK), and an "Open Ledra Web" button.
- **DayBox Web** at `/trakey/` and **Ledra Web** at `/ledra/` (title "DayBox Web | Maniaxe" / "Ledra Web | Maniaxe"), each with a link back to its app page.
- **Footer**: the hidden "also work" admin link is gone from the sentence. Under *Connect* you now have DayBox APK, a separate Admin pill beside DayBox APK and Ledra APK, both APK links direct downloads.
- DayBox Web and LB Admin have independent sessions. See LOGIN_SETUP.md for checks.
- LB Admin has a mobile Releases shortcut and stacks history above the editor.
- The original paths remain valid for bookmarks and app links.

## Change links in ONE place
`js/config.js` → `MANIAXE_LINKS`. Current APK links:
- DayBox: `.../releases/download/v2.1.1/DayBox.apk`
- Ledra: `.../releases/download/v1.0.3/Ledra.apk`

For a new version, change the link there (and the footer, both app pages and share menus update). The DayBox download counter reads the **latest GitHub release** and looks for an asset called `DayBox.apk` (not case sensitive).

## Ledra Web
`ledra/firebase-config.js` uses project `ledra-f8331`. Ledra Web syncs `ledra_backups/{uid}/records`, so the Firestore rules of `ledra-f8331` must let a signed-in user read/write their own `ledra_backups/{uid}/...` (same idea as the DayBox backup rule).

## Folder layout
```
trakey/        DayBox Web   (index.html, core.js, exam.js)
ledra/         Ledra Web
docs/          Firebase files + README from the two web projects (not used by the site)
assets/ledra-logo.svg   Ledra icon
js/sso.js      Typing and Ledra only
```
