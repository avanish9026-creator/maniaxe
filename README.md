# Maniaxe Typing

> Latest changes (DayBox page, Ledra page, DayBox Web, Ledra Web, separate DayBox and LB Admin sign-ins): see **UPDATE_NOTES.md**.

A clean, fast typing website for Maniaxe with typing tests, practice drills,
learning material, keyboard shortcuts, account support and a dedicated DayBox
app showcase.

## What changed in this version

- Replaced the old DayBox-style Maniaxe site logo with the supplied Maniaxe
  Typing typewriter logo across the site branding, favicon assets and app
  chrome.
- Reworked `app.html` into a Play-Store-inspired DayBox page while keeping
  Maniaxe Typing's existing dark/light visual system.
- Made the DayBox APK download control full width.
- Added a compact share popover on the DayBox page with two choices: share the
  Maniaxe DayBox app page or share the direct GitHub release APK link.
- Added keyboard shortcut content directly to the home page.
- Moved the FAQ accordion directly above the footer on the home page.
- Removed the standalone FAQ page from the main navigation and sitemap.
- Kept the existing Firebase authentication, Firestore ratings/feedback/download
  counter and EmailJS configuration intact.
## Important files

```
index.html          Home typing test + shortcuts + inline FAQ
practice.html       Typing drills
learn.html          Learning material
shortcuts.html      Full shortcut reference
shot.html           Result image generator
app.html            DayBox Play-Store-style app page
contact.html        Contact page
login.html          Sign in
signup.html         Sign up
profile.html        Account/progress page
css/style.css       Shared Maniaxe design system and responsive layouts
js/                 Typing engine, auth, history and shared site chrome
assets/              Maniaxe branding + DayBox logo
```

## Assets

The Maniaxe Typing logo is supplied as `assets/maniaxe-typing-logo.png` and is
also used to generate the standard `logo-192.png`, `logo-512.png`,
`apple-touch-icon.png` and favicon files.

## DayBox downloads

The direct button and sharing use GitHub v7.2.12. GitHub supplies the release download count and APK size. Ratings and feedback still use the existing Maniaxe Firebase account and collections.
