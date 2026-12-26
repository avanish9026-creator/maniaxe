# DayBox Web and LB Admin

Publish the contents of maniaxe-main at the site root. The served admin assets are included. No Firebase project rename or data migration is required. Keep existing Firebase and worker access rules.

- DayBox Web at /trakey/ uses Google and the DayBoxWeb Firebase app.
- LB Admin at /trakey-admin/ uses Google or email and password with the LBAdmin Firebase app. Existing owner and editor checks remain.
- Releases opens directly at /trakey-admin/#/releases. On phones the history comes before the publishing form.
- Typing and Ledra retain their shared login. Only Ledra needs to allow the Typing Google client ID for that existing flow.

The first visit after this update may require signing in separately. Each area then restores its own saved browser session. These are separate sign-ins on a shared web origin. For stronger isolation, host the admin on its own origin.

## Check after deployment

1. In one browser, sign in to DayBox. Open LB Admin in another tab. Confirm it requests its own credentials.
2. Sign into LB Admin with an authorized account. Reload both and confirm the two accounts remain. Sign out of one and reload the other. Repeat in reverse. Sign out of Typing and check both again.
3. Open Releases on a phone. Check an existing entry, its PDF and Edit, then cancel. Check Update gate and return to Versions. No publishing is required.
4. If the previous admin shell persists, close old tabs and reopen after the service worker updates.

The original APK destination still points to the legacy GitHub release. Set the new download URL in js/config.js and app.html when an actual DayBox APK is published. The web site does not publish Android releases.
