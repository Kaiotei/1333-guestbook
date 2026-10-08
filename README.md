# Guestbook

A retro web guestbook on Firebase Realtime Database, with live updates.

**Live demo:** https://kaiotei.github.io/1333-guestbook/

Built by [Kaiotei](https://github.com/Kaiotei) for [13 <33 Covenant](https://1333covenant.com) and released as one of its open-source apps.

## Features

- Name, website and message, a character counter and a symbol picker.
- Entries update live from Firebase.
- Runs in localStorage demo mode until you add your Firebase config, and says so.

## Run it

Open `index.html` through any static server (or GitHub Pages).

## Make it yours

1. Create a Firebase project and a Realtime Database.
2. Add a web app and paste its config into `GUESTBOOK_FIREBASE_CONFIG` at the top of `guestbook.js`.
3. Set database rules. A safe starting point is in the comment at the top of `guestbook.js`.

The script creates its own named Firebase app, so it can share a page with other Firebase code.

**Stack:** Vanilla JS, Firebase Realtime Database (compat SDK, loaded on demand).

## License

[AGPL-3.0](LICENSE). You can use, change and build on this. If you run a modified version for others over a network, you must share its source under the same license. Keep the credit to 13 <33 Covenant.

## More from 13 <33 Covenant

[1333-island-world](https://github.com/Kaiotei/1333-island-world) · [1333-changing-room](https://github.com/Kaiotei/1333-changing-room) · [1333-whole-armor](https://github.com/Kaiotei/1333-whole-armor) · [1333-globe](https://github.com/Kaiotei/1333-globe) · [1333-jacobs-ladder](https://github.com/Kaiotei/1333-jacobs-ladder) · [1333-angelhub](https://github.com/Kaiotei/1333-angelhub) · [1333-bible-study](https://github.com/Kaiotei/1333-bible-study) · [1333-moon-calendar](https://github.com/Kaiotei/1333-moon-calendar) · [1333-chat-widget](https://github.com/Kaiotei/1333-chat-widget) · [1333-contrast-check](https://github.com/Kaiotei/1333-contrast-check)
