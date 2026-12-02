# Version 1 UI prototype

The clickable prototype Gab chose for version 1 on 1 December 2026. Live copy: https://claude.ai/artifact/PKswQkX2CPJ9SNcK3W3D5o

| File | What it is |
| --- | --- |
| `smartmock-v1-play.html` | The whole prototype in one file. Open it in Chrome or Edge. It needs an internet connection for React and the fonts. |
| `app.jsx` | Its React source: every screen, the draft Tagalog table (`TL`) and the sample data |
| `style.css` | Its styles: the color tokens, components, motion and phone layout |

**This is a reference for how the app looks and behaves, not code to copy.** It keeps everything in the browser (`localStorage`), grades answers in the browser, fakes web page and PDF downloads, and accepts any log in. The real app follows:

- `docs/05-v1-screens-and-design.md` for the screens, wording, colors and motion
- `docs/06-v1-api-and-data.md` for the API, the tables and the grading rules
- `CLAUDE.md` for the project rules

Where they disagree with the prototype, they win.

Things to try in it:

- Log in with the demo login that is filled in, or type the demo share code `K7QX-4M2P` in the share-code box. In a window narrower than 720px, press Log in or sign up first: the form slides up from the bottom.
- Open Banks > Philippine History > Shared to see the share code, when sharing ends by itself, and Keep sharing.
- Switch the language to Tagalog from the avatar menu > Preferences.
- Make the window narrower than 720px to see the phone tab bar.
