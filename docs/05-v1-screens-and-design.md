# SmartMock version 1: screens and design

This doc describes every version 1 screen, how people move between them, and the look and motion of the app. It follows the prototype Gab chose on 1 December 2026:

- **Live prototype:** https://claude.ai/artifact/PKswQkX2CPJ9SNcK3W3D5o
- **Local copy:** `docs/prototypes/v1-ui/smartmock-v1-play.html` (open it in a browser). Its source is `app.jsx` and `style.css` in the same folder.

**How to use the prototype.** Treat it as the reference for layout, wording, colors and motion. Don't copy its code: it is one big file, keeps everything in the browser, grades on the client and fakes downloads. The real app splits it into React components, gets data from the API (`docs/06-v1-api-and-data.md`) and grades on the server.

**Which wins.** `CLAUDE.md` wins over this doc, and this doc wins over the prototype. The section "Prototype-only things to leave out" lists what the real app drops.

## 1. The design idea

SmartMock looks like a study desk. Each bank is an index card with its own highlighter color (yellow, pink, green, blue or orange). The color follows the bank everywhere: its card on Home and Banks, the band on its page, the test sheet's shadow, and the results page. Headings are big and rounded, buttons are chunky with a small shadow underneath, and correct answers get a quick, happy reaction.

Three rules keep it calm:

- One wide column, at most 1040px, centered. Forms such as test setup and Preferences use a narrow column of 680px.
- One main action per screen, in the accent color (for example "Start a test" on Home, "Check answer" in a test).
- Motion is short (under half a second, except the confetti and the generator's sentence scan) and turns off completely when the device asks for reduced motion.

## 2. Design tokens

Put these in `src/SmartMock.Web/src/styles/tokens.css` as CSS variables, exactly as in the prototype's `style.css`, and map them into Tailwind so classes such as `bg-surface`, `text-ink` and `border-line` work. With Tailwind v4, map them with `@theme inline { --color-surface: var(--surface); ... }`. With v3, extend `theme.colors` with `var(--surface)` and so on. Components never use raw hex values.

### Colors

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--bg` | #EEF1F8 | #0C0E22 | Page background |
| `--surface` | #FFFFFF | #161937 | Cards, inputs, header |
| `--sunk` | #E4E8F3 | #1F2349 | Segmented controls, quiet pills, nav track |
| `--ink` | #14173A | #EEF0FF | Text, the active nav pill, test sheet border |
| `--muted` | #5D6285 | #A3A8D0 | Secondary text, hints |
| `--line` | #D5DAEA | #2C3163 | Borders |
| `--accent` | #3347FF | #8A97FF | Primary buttons, focus ring, selected option |
| `--accent-soft` | #E3E6FF | #262C68 | Selected option background, focus glow, guest note |
| `--on-accent` | #FFFFFF | #0C0E22 | Text on accent |
| `--good` / `--good-soft` | #0E9F55 / #DCF5E7 | #3DDC8A / #123222 | Right answers, Ready pill |
| `--warn` / `--warn-soft` | #A86400 / #FFF0D6 | #F5B041 / #352810 | Drafts, partly right, warnings |
| `--bad` / `--bad-soft` | #DB333A / #FDE4E5 | #FF6B70 / #3C1A22 | Wrong answers, delete, inline confirm |

**Highlighters.** Each bank stores a `hue` from 0 to 4. A wrapper class `hue-N` sets `--hl` to that highlighter, and anything inside uses `var(--hl)`.

| Hue | Name | Light | Dark |
| --- | --- | --- | --- |
| 0 | Yellow | #FFD93D | #F7CF33 |
| 1 | Pink | #FF9BCB | #F28CBF |
| 2 | Green | #7BE8B0 | #5FD99C |
| 3 | Blue | #8CCBFF | #74BAF5 |
| 4 | Orange | #FFB366 | #F5A45A |

Text on a highlighter is always `--on-hl` (#14173A) in both themes, and white text on an ink button is `--on-ink`.

**Theme.** The app follows the device's light or dark setting (`prefers-color-scheme`). There is no theme switch in version 1. Keep the prototype's `[data-theme]` selectors so a switch can be added later.

### Shadows, corners and type

- **Shadows:** `--shadow-sm` for raised buttons and cards on hover, `--shadow` for menus and toasts (values in the prototype).
- **Corners:** `--r` is 14px for cards. Inputs are 10px. Buttons, pills and segmented controls are fully rounded. The test sheet is 22px.
- **Easing:** `--ease` is `cubic-bezier(.2,.8,.2,1)`.
- **Body text:** 15px, line height 1.55.
- **Headings:** h1 2rem (1.6rem on phones), h2 1.3rem, h3 0.95rem, all in the display font, weight 700, slightly tight letter spacing.
- **Small labels** (`.lbl`, `.eyebrow`): about 0.7rem, uppercase, wide letter spacing, bold.
- **Numbers** (scores, counts, timers, share codes): the mono font with tabular figures, so they don't jump while counting.

### Fonts

| Role | Font | Weights |
| --- | --- | --- |
| Display (headings, question text, big numbers) | Unbounded | 600, 700, 800 |
| Body | Plus Jakarta Sans | 400, 500, 600, 700, 800 |
| Numbers | JetBrains Mono | 500, 700 |

All three are free under the SIL Open Font License. **Self-host them:** download the `.woff2` files once into `src/SmartMock.Web/public/fonts/` with their `OFL.txt`, and load them with `@font-face` and `font-display: swap`. Don't load Google Fonts from its CDN, because that sends every visitor's IP address to Google, and don't add an npm font package. Fallbacks: `system-ui, -apple-system, "Segoe UI", sans-serif` for text and `ui-monospace, Consolas, monospace` for numbers.

### Icons and pictures

All icons are small inline SVG React components copied from the prototype, so no icon package is needed:

- Navigation: home, banks (stacked layers), results (bar chart), play (Start a test)
- Logo: a rounded ink square with four dots, two of them in highlighter yellow and pink
- Flame (streak and "in a row"), check (drawn in with a stroke animation), cross, speaker (Read aloud), microphone (Speak answer), share

Charts are plain elements, not a chart library: the 7-day bars are `div`s, the score rings are one SVG circle with `stroke-dasharray`, and the result breakdown bars are `div`s. The confetti is a small canvas component (about 25 lines in the prototype). Don't add chart, confetti, animation or icon packages.

## 3. Shared components

| Component | Look and behavior |
| --- | --- |
| Button | Rounded pill, bold text. Variants: default (surface with border), `primary` (accent with a darker 3px shadow under it), `ink` (dark, used on highlighter bands), `ghost-ink` (outline on bands), `ghost` (no border, muted), `danger-text`. Sizes `sm`, normal and `big`. Hover lifts 1px; press pushes down. Disabled is 42% opacity. |
| Segmented control | Rounded track in `--sunk`; the chosen segment is a white pill with a small shadow. Used for the bank filter, generator source, editor format, true or false, and delivery. |
| Choice cards | Two side-by-side cards with a bold title and one line of help, used in test setup (answer style, mode). One column on phones. |
| Pill | Small rounded label. Tones: neutral, `good` (Ready), `warn` (Draft), `bad` (Check this explanation), `quiet` (outlined; origin and "Copy of" labels), `accent` (Shared by code, Guest). |
| Field | Bold label above, input, then a muted hint. Inputs have a 1.5px border; on focus the border turns accent with a 4px soft glow. |
| Inline confirm | A small red-tinted bar that replaces the action buttons: question text, a confirm button and Cancel. Used for every delete, Leave, Submit exam and Turn off sharing. **Never use `window.confirm` or `alert`.** |
| Bottom panel | Only for log in and sign up on phones in v1 (see 5.1). A native `<dialog>` opened with `showModal()` that slides up from the bottom. Confirmations still use the inline confirm, not a dialog. |
| Toast | Dark pill at the bottom center for about 2.6 seconds, announced with `role="status"`. On phones it sits above the tab bar. |
| Empty state | Centered muted text in a dashed box. |
| Ring | SVG progress ring with the percent in the middle; a dash when there's no score yet. |
| Excerpt | The source sentence: small italic muted text with a 3px yellow highlighter line on the left. |
| Highlighter mark | `mark.hl`: a hand-drawn-looking highlighter stroke behind text, used in the hero title and the generator scan. |
| Crumb | A small back link at the top left, such as "← All banks". |

## 4. App shell and navigation

### Routes

| Route | Screen | Who can open it |
| --- | --- | --- |
| `/login`, `/signup` | Log in and sign up (5.1): on desktop the page with the form on that tab; on phones the start page with the panel open on that tab. `?next=<path>` comes back to that page after logging in. | Signed out. Signed-in users go to `/` (or `next`). |
| `/` | Home | Signed in. Signed out goes to `/login`; on phones a plain visit like this, and Log out, show the start page with the panel closed (Gab, 2 December 2026). |
| `/banks` | Question banks | Signed in |
| `/banks/:bankId` | Bank page. `?tab=generate` opens Generate drafts and `?tab=import` opens Import a test; `?filter=draft` or `ready` sets the filter. | Owner only (others get the not-found page) |
| `/test/new?bankId=` | Test setup | Signed in |
| `/test/:attemptId` | Taking a test | The attempt's owner, while it's unfinished |
| `/results` | Results (history) | Signed in |
| `/results/:attemptId` | Results page | The attempt's owner |
| `/preferences` | Preferences | Signed in |
| `/s/:code` | Shared bank preview | Anyone, including guests |
| `/s/:code/test/new` | Test setup for a shared bank | Anyone |
| `/s/:code/test` | A guest's test (kept in React state) | Guests |
| `/s/:code/result` | A guest's result (kept in React state) | Guests |
| `*` | Not found | Anyone |

A signed-in user who starts a test from `/s/:code/test/new` gets a normal attempt and goes to `/test/:attemptId`, then `/results/:attemptId`. A guest who refreshes `/s/:code/test` or `/s/:code/result` goes back to the preview, since nothing is saved. Their test and result are otherwise kept while the page stays loaded, so going to log in and back with the browser's Back button shows the result again. Signing in forgets both (Gab, 3 December 2026).

### Desktop header (wider than 720px)

A sticky header with a slightly see-through background and a blur:

- **Left:** the logo and the word "SmartMock" (the word hides between 721 and 880px). It goes to Home.
- **Main navigation:** Home, Banks and Results, each with its icon, on a rounded track. The current one is a solid ink pill. Banks shows a badge with the number of drafts waiting in all banks, hidden at 0, with screen-reader text "N drafts to review".
- **Right:** a round avatar with the first letter of the user's name. It opens the account menu.

There is no "Start a test" button in the header (Gab, 1 December 2026) or in the phone tab bar (Gab, 2 December 2026). Home has the big one, the Results page has one, and every bank has Take a test.

**Which nav item is active:** Home on `/`; Banks on `/banks`, `/banks/:id` and `/s/:code`; Results on `/results` and `/results/:id`.

### Phone (720px and narrower)

- The header shows only the logo and the word "SmartMock".
- A **bottom tab bar** with four equal slots: Home, Banks (with the drafts badge), Results, and Account (the avatar letter). The active tab's icon sits in a dark pill. Each tab is at least 56px tall. The bar respects the safe-area insets.
- Account opens the same account menu, above the tab bar.
- Pages get extra bottom padding so nothing hides behind the bar.

### Account menu

The user's name, email and "Age N", then **Preferences** (with the current language, English or Tagalog, on the right) and **Log out**. It closes on a choice, a click outside or Escape.

### Where "Start a test" goes

From the Home button and the Results page button:

1. On a bank page whose bank has Ready questions: setup for that bank.
2. Otherwise: setup for the bank of the latest finished test, if it still has Ready questions.
3. Otherwise: setup with the first bank that has Ready questions picked in its Bank list.

If no bank has Ready questions, Home's button says "First add a few Ready questions to a bank" and goes to Banks, and setup shows "No bank has Ready questions yet. Mark some questions Ready first."

### During a test (focus mode)

While taking a test, the main navigation and the tab bar are hidden, and the logo doesn't navigate. The only way out is the test's own Leave button (or finishing). On desktop the avatar menu stays.

### Guest shell

A guest sees a header with the logo, a "Guest" pill and a "Log in or sign up" button (it opens `/login`), and nothing else. No navigation, no tab bar, no account menu.

- The header also has the language switch (5.1). The logo isn't a link, and the word "SmartMock" beside it hides on phones, as in the prototype (Gab, 3 December 2026).
- On phones the logo, pill and button are on one line, and the language switch is on a second (Gab, 3 December 2026).
- During a guest's test, "Log in or sign up" is hidden, so the test's own Leave button is the way out. On phones the language switch then moves up to the first line (Gab, 3 December 2026).

## 5. Screens

Each screen lists what it shows, its states and actions, and the API calls it makes. Wording is the English text from the prototype; every string also needs Tagalog (see section 8).

### 5.1 Log in and sign up (`/login`, `/signup`)

Desktop and phones differ here (Gab, 2 December 2026). Desktop keeps the form on the page. Phones get a start page with one Log in or sign up button stuck to the bottom of the screen, and the form slides up from the bottom in a panel. Switch at 720px, the same breakpoint as the tab bar.

**Desktop (wider than 720px): two columns**

- **Left (hero):** the logo, the title "Turn your notes into a **mock exam**." with "mock exam" highlighted, a short lede ("Write questions or let SmartMock draft them from your notes, a web page or a file. Then test yourself by typing or by voice, and see exactly what to review."), and a stack of three tilted index cards. The front card shows a sample Philippine History question whose right answer lights up green with "Tama! +1" every few seconds (static under reduced motion). It is decoration (`aria-hidden`).
- **Right:** the form card titled "Welcome back" or "Make your account", then the share-code box under it.

**Phones (720px and narrower): start page**

The whole start page fits on one screen, so nothing is cut off on shorter phones (Gab, 2 December 2026).

- **Top bar:** the logo and "SmartMock" only, with no buttons (Gab, 2 December 2026: the bottom button is enough). 8px padding above and below. It scrolls away with the page.
- **Layout:** the page is at least one screen tall (`min-height: 100svh`) and is a flex column. 14px gaps (12px on screens under 700px tall), 16px top and bottom padding (the bottom bar takes the safe area).
- **In this order:**
  1. The title (1.65rem).
  2. The lede (0.95rem).
  3. The demo cards. They take whatever height is left (`flex: 1`, at least 130px) and are scaled down to fit, centered in that space. The stack is drawn at 400 × 300px and scaled by min(1, space height ÷ 320, space width ÷ 430); the extra room is for the tilted back cards. Measure the space with a `ResizeObserver`.
  4. The share-code box, just above the bottom bar, so both ways in sit together within thumb reach (Gab, 2 December 2026). It's compact: 12px × 14px padding, a 34px icon, and the sub line at 0.82rem. The long "Guests answer by typing or tapping…" line is hidden on phones; the shared preview already tells guests their score isn't saved and voice needs an account.
- **Bottom bar:** one full-width primary big button, **Log in or sign up** (Gab, 2 December 2026), in a bar stuck to the bottom of the screen (`position: sticky; bottom: 0` as the page's last child). The bar has 12px padding plus the bottom safe area, the page background at 88% with a 10px blur, and a 1px top border. The button opens the panel on the Log in tab, and the form's tabs switch to Sign up. Because it's sticky rather than fixed, nothing is left hidden behind it once you scroll to the end. Hide the bar while anything in the share-code box has focus or the field has text in it (`.landing:has(.guest-box :focus, .guest-box input:not(:placeholder-shown))`). Hide it with `visibility: hidden`, so it keeps its space and the field doesn't move as it's tapped (Gab, 3 December 2026; the prototype removes the bar, and the field jumps down). Otherwise it sits on top of the field above the on-screen keyboard, and it can pop back over **Open test** at the moment it's tapped (Safari doesn't focus a tapped button, so focus alone isn't enough).
- **Check:** on 360 × 640, 375 × 667 and 390 × 664 screens everything shows without scrolling, including all four demo answers and the bottom button. On a shorter screen the cards stop shrinking at 130px and the page scrolls a little.

**Phones: the bottom panel**

- Full width and attached to the bottom, with 22px top corners and a small grab bar at the top (decoration only; no swipe to close in v1). At most 92% of the screen height, with its own scroll, and bottom padding for the safe area. The page behind is dimmed (`rgba(12,14,34,.5)`) and blurred 4px. It slides up with `sheet-in`.
- **Head:** the title "Welcome back" or "Make your account" and a round × button labelled "Close" on the right. Then the same form as desktop (below).
- **Closing:** the × button, Escape, or a tap on the dimmed page above. A press that starts inside the panel and ends outside (such as selecting text in a field) doesn't close it. Closing leaves the user on the start page.
- On a 390 × 664 screen the Sign up tab scrolls a little, but the Create account button still shows.
- **How to build it:** a native `<dialog>` opened with `showModal()`, so focus stays inside, Escape works and the page behind can't be used. Label it with its title (`aria-labelledby`). Focus goes to the title, not a field, so the on-screen keyboard doesn't pop up and cover the panel as it opens. When it closes, focus goes back to the button that opened it. The page behind doesn't scroll while it's open. If the window widens past 720px while it's open, close it and show the desktop page on the same tab.
- **On-screen keyboard:** add `interactive-widget=resizes-content` to the viewport meta tag in `index.html`, so on Android the panel sits above the keyboard. iPhone Safari scrolls the focused field into view by itself.

**The form (both)**

- Log in and Sign up tabs. Switching tabs clears the fields and the error.
- **Log in:** Email and Password. (The prototype fills in a demo login; the real app starts empty.) Under them a checkbox, **Keep me logged in**, unticked by default (Gab, 2 December 2026; not in the prototype). Ticked, the login survives closing the browser and lasts 14 days, renewing with use. Unticked, and after sign-up, it's a session cookie.
- **Sign up:** Name, Email, Password (hint "At least 8 characters."), Birthdate (a date input, hint "You must be 13 or older. Students under 18 are welcome.").
- **Errors** show one at a time under the fields, checked in the order of the fields: "Enter your name.", "Enter a valid email address.", "Use a password with at least 8 characters.", "Enter your birthdate.", "Enter a real birthdate.", "You need to be at least 13 years old to use SmartMock.", and for a failed log in "That email and password don't match." The fields keep what the user typed.
- **Submit:** "Log in" or "Create account". Success goes to Home, or to `next` when there is one. Sign-up also logs the user in.

**Share-code box (both)**

Made to stand out: an accent-soft background with a dashed accent border and a round accent icon (a # sign). It says "**Got a share code?**" and "Take a classmate's test without an account.", then the code field (labelled "Share code" for screen readers) with an outlined accent **Open test** button. Under it is a muted line: "Guests answer by typing or tapping, and results aren't saved. Making banks, saving results and voice answers need an account." A good code goes to `/s/:code` as a guest.

**The code field** (here and on Question banks, Gab, 2 December 2026):

- Placeholder `XXXX-XXXX`, in the mono font with a little letter spacing.
- `autocapitalize="characters"`, `autocomplete="off"`, `autocorrect="off"`, `spellcheck="false"`, `enterkeyhint="go"`.
- While typing it shows capitals, drops spaces and other symbols, adds the dash after the 4th character and stops at 8 characters. If what's pasted looks like a link (it has a `/` or `.`), leave it as typed; the code at its end is used, and anything from `?` or `#` on is ignored, because chat apps add it to links (Gab, 3 December 2026).
- On submit, normalize (capitals, no spaces or dash, or the 8 characters after `/s/` in a link) and check it's 8 characters from the code alphabet. If not: "Enter the 8-character code, like K7QX-4M2P." A well-formed code that doesn't exist opens the "This code doesn't work" page (5.8).

**Other ways in**

- Guest header "Log in or sign up": the Log in tab.
- Guest results "Sign up or log in": the Sign up tab.
- Shared preview "Log in to save a copy": the Log in tab, with `next=/s/:code`.
- A signed-out visitor opening a signed-in page, or any 401: `/login?next=<that path>`.

On phones each of these opens the start page with the panel already open on that tab. A plain visit to `/` while signed out, and Log out, leave the panel closed (Gab, 2 December 2026).

**Language switch** (not in the prototype): a small "English | Tagalog" switch at the top right of the signed-out pages (on phones, at the right of the top bar). It starts from the browser language and is kept in `localStorage` only.

API: `POST /api/auth/register`, `POST /api/auth/login`.

### 5.2 Home (`/`)

From top to bottom. The page appears once the progress and the banks are in; if either won't load, it shows the message with **Try again**.

1. **Hello row.**
   - Eyebrow: today's date in full, such as "Tuesday, December 1", in the app language. It's the progress's `today`, so it follows Philippine time (Gab, 3 December 2026).
   - Heading: a Filipino greeting by the time of day, plus the first name: "Magandang umaga, Ana." before 12:00, "Magandang hapon" before 18:00, "Magandang gabi" after, by the time in the Philippines (Gab, 3 December 2026). It stays in Filipino in both app languages.
   - One line about the streak: "You've studied today. Keep the streak alive tomorrow." / "Take one test today to make it a {n}-day streak." / "Take a quick test to start a streak."
   - **The big "Start a test" button** on the right (full width on phones): an accent card with a round play icon, "Start a test" in the display font, and "Pick a bank, Practice or Exam, and how many questions". When the user hasn't studied today, the play icon pulses gently to nudge them.
2. **Four tiles** (four across, two across at 820px and narrower). A count of 1 gets singular wording: "question answered in the last 7 days", "average of your last test", "draft waiting for review →" (Gab, 3 December 2026):
   - Day streak, with a flame that is lit when they've studied today
   - Questions answered in the last 7 days
   - Average of the last 5 tests (a dash with no tests)
   - Drafts waiting for review. A button that opens the first bank with drafts, filtered to Drafts. Disabled at 0, where it reads "drafts to review".
3. **Two cards side by side** (stacked at 820px and narrower):
   - **Pick up where you left off.** A card in the hue of the last tested bank, with eyebrow "Pick up where you left off", the bank name, and "Last test {ago}: {p}%. Best so far: {b}%.". Buttons: **Quick practice · up to 10** (starts right away with multiple choice, Practice, shuffle on, no timer, text, and up to 10 questions) and **Choose settings** (opens setup for that bank). With no tests yet, or when that bank is gone or has no Ready questions (Gab, 3 December 2026), it shows the newest bank with Ready questions under the eyebrow "Start here", with "{n} questions ready." ("1 question ready."). With no Ready questions anywhere, the card is "Make your first bank" with "Write a few questions or paste your notes, and SmartMock drafts them for you." and a "Go to banks" button.
   - **Last 7 days.** A bar chart with one column per day, oldest on the left. The last column is labelled "Today" and highlighted. Other columns show the short weekday name in the app language. The count shows above a bar, and nothing shows for 0. Bar height is the day's count divided by the larger of 10 and the busiest day. The header shows "{n} answered". Screen readers hear each day as "{day}: {n} answered", also when it's 0.
4. **Your banks.** Small cards in each bank's hue with the name, "{n} ready" and a 44px best-score ring. Show up to 6, newest first, with a "Manage banks" button that goes to Banks. With no banks, the heading and the button stay, with no cards (Gab, 3 December 2026).

API: `GET /api/me/progress` and `GET /api/banks`.

### 5.3 Question banks (`/banks`)

- Heading "Question banks" and "One bank per subject or exam. Only questions marked Ready go into tests."
- **Tools row** (stacked at 820px and narrower):
  - **New bank:** a name field (placeholder "e.g. Earth Science quarter 2") and Create, disabled while the name is empty. Creating shows "Bank created" and opens the new bank.
  - **"Got a code from a classmate?":** the code field (5.1) and Open, which goes to `/s/:code`. A malformed code shows "Enter the 8-character code, like K7QX-4M2P."
- **Bank cards** in a grid, newest first, appearing one after another:
  - **Top strip in the bank's hue:** the name (click to open) and a 52px best-score ring.
  - **Body:** "{n} ready", "{n} drafts" (in the warning color when above 0), and the pills "Shared by code" and "Copy of {owner}'s bank" when they apply.
  - **Actions:** Take a test (disabled with no Ready questions), Open, then on the right Rename and Delete.
  - Rename turns the name into a field with Save and Cancel, and shows "Bank renamed".
  - Delete shows an inline confirm, "Delete “{name}” and its {n} questions?", then "Bank deleted".
- **Empty:** "No banks yet. Name one above to start."

API: `GET /api/banks`, `POST /api/banks`, `PATCH /api/banks/{id}`, `DELETE /api/banks/{id}`.

### 5.4 Bank page (`/banks/:bankId`)

- Crumb "← All banks".
- **Band in the bank's hue:** eyebrow "Question bank", the name, and "{n} ready · {n} drafts". On the right:
  - **Share** (reads "Shared" when sharing is on, outlined in accent while the panel is open) toggles the Share panel (5.7) under the band.
  - **Take a test** (ink) opens setup for this bank. It is disabled with no Ready questions.
- **Tabs:** Questions, Generate drafts and Import a test. On phones the three tabs share the row equally, with the labels "Questions", "Generate" and "Import" below 400px.

**Questions tab:**

- **Toolbar:**
  - A filter: All, Drafts and Ready, each with its count.
  - **Mark all drafts ready**, shown only when there are drafts. It shows "{n} drafts marked Ready". Drafts with no answer (from an import) stay drafts, and the toast adds "{n} still need an answer."
  - **Select**, with a small checklist icon, shown when the bank has questions. It is disabled while an editor is open ("Save or cancel the question you're editing first"). It starts select mode (below).
  - **Write a question** (primary), which opens the editor (5.5) at the top of the list. Saving the new question while the Drafts filter is on switches to All, because a hand-written question is Ready (Gab, 2 December 2026).
- **Select mode** (mark ready or delete several questions at once; Gab, 7 December 2026):
  - Mark all drafts ready, Select and Write a question hide, and the filter stays. A **select bar** appears under the toolbar and sticks under the header while the list scrolls (`role="toolbar"`, label "Selected questions"). It has a 2px border that turns accent with a soft glow once anything is picked, and pops in like the editor.
  - Left of the bar: a **Select all** tick box and "{n} selected" (the number in mono, accent once above 0, with a small `tick` bump when it changes; `aria-live="polite"`). Select all is half-ticked (`indeterminate`) when some cards are picked and unticks everything when all are. Right of the bar: **Mark ready** (primary, with a check icon and a small count of the drafts it will change), **Delete** (red text, trash icon, disabled with nothing picked) and **Done** (ghost). On phones the three buttons share a full-width row under the count; below 400px the check and trash icons are left out so the row still fits in Tagalog (Gab's check, 7 December 2026).
  - Every card gets a 20px tick box before its pills and loses its action buttons; a click anywhere on the card picks it (the card is a `<label>` for its tick box, which is named "Select: {question}"). A picked card turns solid accent with a light accent fill and a 3px accent shadow under it, lifted 1px. Drafts keep their dashed warning edge until picked.
  - **Select all** picks only the cards the current filter shows, so with Drafts on it picks the drafts. Changing the filter clears the picks, so nothing hidden is ever changed or deleted.
  - **Mark ready** changes only the picked drafts that have an answer. It is disabled when none of the picks can change, and the count then says why: "· These are already Ready" or "· Add the answers first". Toast: "{n} questions marked Ready" ("1 question marked Ready" for one), adding ". {n} still need an answer." when picked drafts without an answer were skipped. The picks are then cleared.
  - **Delete** swaps the bar's buttons for the inline confirm "Delete {n} questions?" with a **Delete {n}** button ("Delete this question?" and **Delete** for one). Picking or unpicking a card cancels it. Toast: "{n} questions deleted" ("Question deleted" for one). The picks are cleared and select mode stays on, unless the bank is now empty.
  - **Done** or Escape leaves select mode and puts the focus back on Select. Escape first closes the delete confirm if it's open. Switching to Generate drafts or Import a test also leaves it.
- **Question cards**, newest first. Drafts have a warning-colored edge.
  - Pills: status (Draft or Ready), format ("Objective · MC or ID", "Objective · ID only", "Enumeration", "True or false"), origin ("Generated · {rule} · {score}", "Imported · {source label}" or "Written by hand") and, when flagged, "Check this explanation" in red. Imported questions also show their import flags as warning pills (`docs/07` section 3.5, such as "Add the answer") until the question is saved in the editor.
  - The question, "Answer {answer}" with "· also accepts {alternates}", "Wrong options {a} · {b} · {c}" for objective questions, and the source excerpt.
  - Actions: **Mark ready** (drafts; disabled with the hint "Add the answer first" when the answer is empty) or **Back to draft** (ready ones), **Edit** (the card turns into the editor in place), and **Delete** with the inline confirm "Delete this question?".
- **Empty:** "No questions yet. Write one, open Generate drafts to make them from your notes, or Import a test you already have." With a filter that matches nothing: "Nothing in this filter."
- **Toasts:** "Question added", "Question saved", "Question deleted", and in select mode "{n} questions marked Ready" and "{n} questions deleted".

Rule labels for the origin pill: Definition, Key term, "Called", Also known as, List, Date, Who, Year, Number, True or false, Acronym, Name, Person, Title. Show the score with 2 decimals.

API: `GET /api/banks/{id}`, `GET /api/banks/{id}/questions`, `POST /api/banks/{id}/questions`, `PUT /api/questions/{id}`, `PATCH /api/questions/{id}/status`, `POST /api/banks/{id}/questions/mark-all-ready`, `DELETE /api/questions/{id}`, and for select mode `POST /api/banks/{id}/questions/mark-ready` and `POST /api/banks/{id}/questions/delete`.

### 5.5 Question editor (inline card)

- **Heading:** "New question" or "Edit question". For generated questions it adds "· generated, every field is editable", and for imported ones "· imported, every field is editable".
- **Format:** Objective, Enumeration or True or false.
- **Question** (or **Statement** for true or false). For objective questions the hint is "Use _____ for a fill-in-the-blank."
- **Objective:**
  - **Correct answer**.
  - **Also accept (comma separated)**, with the hint "For identification. Small typos are already forgiven." A comma inside a number doesn't separate, so "20,000,000" stays one answer (Gab, 2 December 2026).
  - **Wrong options:** three fields. The hint reads "Has 3 wrong options, so it can run as multiple choice or identification." or "Needs {n} more to run as multiple choice. Until then it runs as identification."
- **Enumeration:** "Items (any order)", one field per item, starting with 3. Remove shows when there are more than 2; there's also Add item.
- **True or false:** a True or False choice.
- **Explanation (optional)**, with the hint "Shown after the question in Practice mode and on the results page."
- **Warning box:** "The answer changed. Check this explanation still fits; editing it clears the warning." It shows when the answer or items changed and the explanation hasn't been edited, or when the question is already flagged.
- **Import flags:** for an imported question with flags, a warning box lists them in words (for example "No answer was found. Add the correct answer." or "Had 5 choices. Kept 3 wrong options; the others were {x} · {y}."). Saving the question clears them.
- **Source:** the excerpt, read-only, for generated and imported questions. For imported ones it's the original item as it appeared in the paper.
- **Errors**, checked on the client and again on the server: "Write the question.", "Keep the question under 1,000 characters.", "Write the correct answer.", "Add at least 2 items.", "Pick True or False.", "A wrong option matches the answer."
  - A wrong option matches the answer when the two are the same apart from capitals, accents and extra spaces. Symbols count, so "-5" is a fine wrong option for "5", and "C++" for "C" (Gab, 2026-12-02).
- **Save question** and **Cancel**.

A new hand-written question is Ready. Editing keeps the question's status: a draft stays a draft until the user marks it Ready.

### 5.6 Generate drafts (tab on the bank page)

**Input:**

- A source choice: **Paste text**, **Web page** or **Upload a file**.
  - **Paste text:** a large text area with the placeholder "Paste a lesson, a reviewer or your notes".
  - **Web page:** "Address of a public web page", with the hint "SmartMock downloads the page (up to 5 MB) and keeps only the article text."
  - **Upload a file:** a file input that accepts .txt, .md, .pdf and .docx, with the hint ".txt, .md, .pdf, .docx up to 10 MB." The client checks the type and size first, and so does the server.
- **Generate drafts** (primary, big). While it works, the button reads "Working…" and a line beside it says what's happening:
  - "Downloading the page and pulling out the article text…"
  - "Reading {file name}…"
  - "Making questions…"

  The page polls the source until it's done.
- **Note under the button:** "Basic mode uses fixed rules, not AI. It reads each sentence, turns definitions, names, dates and lists into questions, and finds wrong options from the same text. Everything it makes is a draft you can edit."
- **Errors:**
  - "Paste at least a few sentences." (under 10 words)
  - "Enter a full web address that starts with http:// or https://."
  - "Only http and https addresses work."
  - "That address is on a private network. Use a public web page."
  - "Choose a file first."
  - "SmartMock reads .txt, .md, .pdf, .docx files. {ext} isn't one of them."
  - "That file is {n} MB. The limit is 10 MB."
  - Server failures, shown by their error code (see doc 06), such as no text found in a scanned PDF, a page that couldn't be downloaded, or a page that's too big.

**Sentence scan.** When the job is done, the page replays what basic mode did. It shows every sentence of the text in order:

- A sentence that became a question gets the yellow highlighter.
- A skipped sentence fades.
- The sentence being "read" is underlined.

A counter shows "{n} became questions · {n} skipped", and a legend explains the two styles. The scan is a short replay of a finished result, not live progress:

- About 260ms per sentence, with the whole replay capped at 4 seconds.
- Under reduced motion, the final state shows at once.
- Above 200 sentences, skip the sentence list and show only the counter.
- The page scrolls the scan into view when it starts.

**Result:**

- A summary, "{n} questions from {n} sentences · {Pasted text, the page's host name or the file name}", and **Save {n} as drafts** (disabled at 0).
- One card per generated question, each with a checkbox that starts ticked. A card shows:
  - its format pill ("Objective · MC or ID", "Objective · ID only", "Enumeration", "True or false")
  - "{Rule} · score {0.00}"
  - the question
  - "Answer {answer} · wrong: {options}"
  - the source sentence (the rewritten one, if basic mode replaced a pronoun)
- **Skipped sentences:** the count, and each skipped sentence with its reason. The reason labels:

  | Code | Label |
  | --- | --- |
  | `tooShort` | Too short to make a question |
  | `tooLong` | Too long (over 40 words) |
  | `isQuestion` | Already a question |
  | `pointsBack` | Points back to an earlier sentence |
  | `lowScore` | Scored too low |
  | `noFact` | No fact to ask about |
  | `duplicateAnswer` | Same answer as another question |
  | `overLimit` | Over the question limit |

- Saving switches to the Questions tab with the Drafts filter and shows "{n} drafts added. Review them, then mark them Ready."

**Not in the prototype, kept from the plan:** for a web page or file, a "See the text SmartMock read" toggle shows the extracted text, with "Edit and generate again", which copies it into Paste text. This is how a user fixes a page that came out messy.

API: `POST /api/banks/{id}/sources`, `GET /api/sources/{id}`, `POST /api/sources/{id}/drafts`.

### 5.6a Import a test (tab on the bank page)

Added by Gab on 4 December 2026. How the parser works is in `docs/07-import-a-test.md`; the endpoints are in `docs/06` section 5.3a.

**In the prototype** (artifact version 25 and the local copy in `docs/prototypes/v1-ui/`, 4 December 2026: open a bank, then **Import a test**). Everything for this tab is in `app.jsx` and `style.css` there. Search for these names; line numbers move.

| Part | In `app.jsx` | In `style.css` |
| --- | --- | --- |
| The tab: intro, box header with the upload button, the box and its drop overlay, the answer hint, the fill note with **Undo**, **Find questions**, and the result (key line, part groups, question cards, skipped items) | `function Importer` | `.box-head`, `.fill-label`, `.box-wrap`, `.box-drop`, `.box-help`, `.fill-note`, `.keyline`, `.part-head`, `.inum`, `.warn-strong`, and the shared `.gen-input`, `.gen-result`, `.gen-summary`, `.qcard`, `.skipped` |
| The upload popup: drop zone, file row and preview, page strip, photo grid, scan warning, reading progress, buttons | `function UploadDialog`, with `UploadIco`, `DOC_KIND`, `fmtSize`, `isDocName` and `isPhotoFile` above it | `.up-dialog`, `.up-card`, `.drop-zone`, `.drop-ico`, `.drop-hint`, `.file-row`, `.file-badge`, `.file-meta`, `.file-name`, `.page-strip`, `.doc-page`, `.photo-grid`, `.photo-card`, `.photo-frame`, `.photo-num`, `.photo-actions`, `.privacy-note`, `.ocr-progress`, `.up-actions`, then the `@media (max-width:720px)` block after them for the phone sheet. The grab handle, title and close button reuse `.dlg-grab`, `.dlg-head`, `.dlg-title` and `.dlg-x` from the login sheet. |
| Wording of the flags, skip reasons and answer sources | `IMPORT_FLAG_PILL`, `IMPORT_FLAG_TEXT`, `IMPORT_SKIP`, `ANSWER_FROM` | |
| Limits | `IMPORT_LIMITS`, `CONFIG.uploadTypes`, `CONFIG.maxUploadMb` | |
| The rules, in JavaScript | `IMPORT_RULES`, `parseTestPaper`, `splitChoices`, `readKey`, `entriesOf`, `TF_VALUE`, `partTypeOf` | |
| Bank page and editor | In `function BankView`: the Import tab and its New badge, `hasAnswer`, the import flag pills, Mark ready disabled with "Add the answer first", Mark all drafts ready skipping drafts without an answer, and select mode (`selecting`, `picked`, `bulkReady`, `bulkDelete`, `SelectIcon`, `CheckIcon`, `TrashIcon`). In `function QuestionEditor`: the "imported" heading, the flags warning box, and saving clearing `importFlags` and `droppedOptions`. | `.tab-short`, `.new-dot`, `.bulk-bar`, `.bulk-all`, `.bulk-count`, `.bulk-hint`, `.bulk-n`, `.qcard.selectable`, `.qcheck` |

Take the layout, wording, states and styles from these, split into real components (for example `ImportTab`, `UploadDialog`, `FilePreview`, `PhotoGrid`, `ImportResultList`). Don't take:

- the rules: the real parser runs on the server in C# (`docs/07`), and the tab only sends the text
- the limits as constants: they come from `importLimits` in `GET /api/me`
- what the prototype fakes (section 10)

**The idea (Gab, 4 December 2026):** the tab is one big text box. The user types or pastes the test into it, or fills it from a file or photos. Whatever the source, the text lands in the box, the user checks and fixes it there, and then presses **Find questions**.

**Input, top to bottom:**

- **Intro line:** "Already have a test paper? Put its questions in the box, with the answers marked if you have them. SmartMock copies the numbered questions, the choices and the answers into this bank as drafts."
- **Fill note** (only after the box was filled from a file or photos), just above the box:
  - From a file: "Copied from {file name}. Check the text, then find the questions." For a .docx or PDF with marked answers, the middle sentence is "Answers that were bold, underlined or highlighted start with *."
  - From photos or a scanned PDF, in the warning color: "Read from {n} photos. Photos can be misread: check the question numbers, the letters of the choices, the answer key and any math signs, such as ÷, √ and fractions."
  - **Undo**, when the new text replaced text the user had in the box. It puts the old text back, once.
- **Box header:** the label "Test questions" on the left and, on the right, a small button with an upload icon, **Upload a file or photos**, which opens the upload popup (below).
- **The box:** a monospace text area about 12 rows tall. Its placeholder shows a tiny example:
  "Type or paste the test here, or drop a file or photos on this box. For example: / 1. What is the largest planet? / a. Earth / *b. Jupiter / c. Mars / True 2. The Sun is a star. / cell 3. The basic unit of life is the _____." (one line each, with a blank line before "True 2.").
  - **Under the box**, a hint (Gab, 4 December 2026), with the examples in code style: "**Marking the answers:** put `*` before the right choice, like `*b.` For true or false and identification, write the answer before the number, like `True 2.` or `cell 3.` An answer key at the bottom works too." Answers written next to their questions are easier to check than a key at the bottom of a long test.
  - **Dropping files on the box:** while files are dragged over it, the box gets an accent outline and a dashed overlay reading "Drop to upload" with the upload icon. Dropping opens the upload popup with those files already added. Dragged text (not files) is left to the browser as usual.
  - When it's filled, the cursor goes to the top of the box and the page scrolls to it.
  - Typing into a box filled from a file or photos keeps that source's label. Emptying the box resets it to typed text.
  - The box holds at most `Generation:MaxTextChars` characters. When a file's text was cut, the fill note adds "The file was long, so only the first part is in the box."
- "Only import tests you're allowed to use."
- **Find questions** (primary, big). After a result, editing the box changes it to **Find questions again**.

**Upload popup** (Gab, 4 December 2026):

- **The popup:** a native `<dialog>` opened with `showModal()`. On desktop it's a centered card up to 600px wide; on phones (720px and below) it's a bottom sheet with a grab handle, like the login sheet in 5.1. Title "Upload a file or photos" with a round close button. Escape, the close button, **Cancel** and a tap outside close it without changing the box, except while photos or pages are being read. Focus goes to the title when it opens and back to the button when it closes.
- **Empty:** a large drop zone with a dashed border, the upload icon in a circle, "Drag a file or photos here", "or", and **Choose files**. The whole zone is a button that opens the file picker. Under it: "One .txt, .md, .pdf or .docx file up to 10 MB, or up to 10 photos of printed pages (JPG, PNG, WebP)." Then the **better source line** (Gab, 6 December 2026): "Have the test as a Word file or a PDF with selectable text? Add that instead: it reads far more accurately than a photo." It also shows under the photo tips and under the scan warning.
  - The file input has `multiple` and `accept=".txt,.md,.pdf,.docx,image/jpeg,image/png,image/webp"`, so phones offer the camera, the gallery and files.
  - Files can be dropped anywhere on the popup. While dragging, the zone turns the accent color and reads "Drop to add".
- **What can be added:** one document, or up to 10 photos. Adding a document replaces photos, and adding photos replaces a document. Errors, under the preview:
  - "Add one file, or photos, not both at once."
  - "Add one file at a time."
  - "SmartMock reads .txt, .md, .pdf, .docx files and JPG, PNG or WebP photos. {file name} isn't one of them."
  - "{file name} is {size}. The limit is 10 MB." and "… The limit is 10 MB per photo."
  - "Use up to 10 photos at a time."
- **Preview of a document:** a file row with a colored type badge (PDF red, DOCX blue, TXT and MD grey), the file name (cut with "…" when long), "{type} · {size}" (plus "· {n} pages" for a PDF), and **Change** and **Remove**. Under it:
  - **.txt and .md:** read in the browser, and their text shown in a white, page-like box (the first 40 lines; it scrolls).
  - **.docx:** sent to `POST /api/imports/file-text` as soon as it's added, with "Reading {file name}…" under the file row. The text that comes back is shown the same way, so the user sees exactly what will go in the box, `*` marks included.
  - **PDF:** pdf.js (already loaded for scans) renders thumbnails of the first 10 pages in a row that scrolls sideways, each with its page number. It also checks whether any page has text:
    - **Text PDF:** sent to `file-text` at once, like a .docx. Under the pages: "The text of these pages goes into the box, where you can check it."
    - **Scanned PDF** (no page has text): nothing is uploaded. A warning box reads "This PDF is a scan, so it has no text to copy. SmartMock can read its pages on this device instead (up to 10 pages)." The better source line follows it.
- **Preview of photos:** numbered thumbnails, each with **Rotate**, **Move up**, **Move down** and **Remove**, plus **+ Add more**. Under them: "One page per photo, in order. Flat, bright and straight works best, with the page filling the photo. A copy sent through a chat app is often too small. Handwriting can't be read." Then the better source line.
- **Privacy line**, with photos or a scan, in the success color: "Photos and scanned pages are read on this device and never uploaded."
- **Buttons**, at the bottom right (full width side by side on phones): **Cancel** and the primary button:
  - **Add to the box** for a document, disabled while it's empty or being read
  - **Read {n} photos** for photos, or **Read {n} pages** for a scanned PDF
- **Reading photos or pages** happens in the popup: the first time the reader downloads (a few MB, cached after that), with "Getting the reader ready…", then "Reading photo {n} of {total}…" (or "page") with a progress bar and **Cancel**, which stops reading and keeps the photos.
- **When it's added**, the popup closes, the text goes into the box, and the fill note shows above it. If `file-text` still answers `no_text_found` for a PDF, the popup shows the scan warning and **Read {n} pages**.

**While finding questions:** the button reads "Working…" and the line beside it "Finding questions…". It's one request, with no polling and no sentence scan.

**Errors:**

- Under Find questions: "Type or paste the test questions first, or upload a file or photos." (under 10 words), and server failures by code, such as `no_questions_found`.
- In the popup: the messages listed under "What can be added", server failures such as `file_unreadable`, and:
  - "The photo reader couldn't start. Check your connection and try again."
  - "We couldn't read any text in these photos. Try brighter, straighter photos."

**Result:**

- **Stale note:** when the box changed after the questions were found, a warning line above the result reads "The text changed since these were found. Press Find questions again to update them."
- **Summary:** "{n} questions found · {n} with answers · {source label}", and **Save {n} as drafts** (disabled at 0). The label is "Typed or pasted text", the file name, "{n} photos" or "{file name} (scanned)".
- **Answer key line:** "Answer key found: {n} answers matched." or "No answer key found. Questions without an answer are saved as drafts marked Add the answer." When some key entries matched nothing: "{n} answers in the key didn't match a question: {numbers}."
- **Missing numbers:** when the paper seems to skip a number, most likely a misread one, a warning line under the answer key line reads "Number {n} wasn't found. Look in your text just before number {n+1}." or "Numbers {a}, {b} weren't found. Look in your text just before numbers {a+1}, {b+1}." (Gab, 5 December 2026).
- **Loose choices:** when another set of choices starts under a question and no missing number explains it, a warning line below that one reads "Some choices after number {n} aren't linked to a question. A question number there may have been misread. Check your text." or "Some choices after numbers {a}, {b} aren't linked to a question. Question numbers there may have been misread. Check your text." (Gab, 5 December 2026).
- **One card per question**, each with a checkbox that starts ticked, grouped under its part name when the paper has parts. A card shows:
  - "#{number}", the format pill, and the import flags as warning pills (`docs/07` section 3.5)
  - the question
  - "Answer {answer} · from the answer key" (or "· marked with * in the text", "· written with the question"), or "No answer yet" in the warning color
  - "Wrong options {a} · {b} · {c}" for objective questions, "Items {a} · {b}" for enumeration
- **Skipped items:** the count, and each with its number and reason, using the labels in `docs/07` section 3.6.
- **Fix the text and find again** (ghost button) scrolls back up to the box.
- Saving switches to the Questions tab with the Drafts filter and shows "{n} drafts added. Review them, then mark them Ready."


### 5.7 Share panel (on the bank page)

A card under the band, titled "Share this bank", with Close.

Banks are shared by a short code (Gab, 2 December 2026). Codes are 8 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no I, O, 0 or 1, so they're easy to read aloud and type), always shown as `XXXX-XXXX`.

**Sharing off:**

- "Turn on sharing to get a short code for this bank, and give it to classmates. Anyone with the code can **take a test** from this bank, even without an account. People who are signed in can also **save their own copy**. Nobody else can change your bank, and you won't see their answers."
- Three facts:
  - "Only your {n} Ready questions are shared. Drafts stay private."
  - "People see your first name and the bank name, nothing else about you."
  - "Sharing turns off by itself after 30 days unless you keep it on, and you can turn it off anytime. Copies people already saved stay theirs."
- **Turn on sharing** (primary). It's disabled with no Ready questions, with "Mark some questions Ready first." Turning it on shows "Sharing turned on".

**Sharing on:**

- **The code box** in accent-soft: a small uppercase label "Share code", then the code large (2rem, mono, bold, 0.1em letter spacing, `user-select: all`), labelled for screen readers as "Share code" plus the code. Under it: "Classmates type it in the share box on the SmartMock start page, or under Banks if they're signed in."
- **Copy code** (primary) copies `XXXX-XXXX` and shows "Code copied".
- **Copy link** (default button) copies `https://{site host}/s/{code}` and shows "Link copied", with the muted line "The link has the same code in it and opens the bank straight away, handy in a group chat." The link is a shortcut; the code is the main way to share.
- Copying uses the Clipboard API. If that fails, select the code text and show "Couldn't copy. The code is selected, so copy it yourself."
- "Sharing on since {Dec 1} · saved as a copy {n} times · shares {n} Ready questions".
- **When it ends** (Gab, 2 December 2026): "Sharing turns off by itself on **{Dec 31}**." In the last 3 days it reads "Sharing turns off by itself in {n} days, on **{Dec 31}**." ("tomorrow" for 1 day, "today" on the last day), in the warning color. Dates are in Manila time.
- **Keep sharing until {Jan 1}** (default button), where the date is 30 days from today. It keeps the same code and shows "Sharing now stays on until {Jan 1}." Hide it when it wouldn't change the date (sharing was turned on, or kept on, today).
- **Make a new code** shows "New code made. The old one no longer works." The new code also works for 30 days.
- **Turn off sharing** asks first with "Turn off sharing? The code stops working right away. Copies already saved are not affected.", then shows "Sharing turned off".

Once the time is up, the panel shows the Sharing off state again, and turning it on makes a new code.

API: `POST /api/banks/{id}/share`, `POST /api/banks/{id}/share/renew`, `POST /api/banks/{id}/share/extend` (Keep sharing), `DELETE /api/banks/{id}/share`.

### 5.8 Shared bank preview (`/s/:code`)

- Crumb "← All banks" for signed-in users. Guests have no crumb.
- **Hero in the bank's hue:**
  - Eyebrow "Shared bank · code {XXXX-XXXX}".
  - The bank name.
  - "Shared by {first name} · {n} questions · {n} objective · {n} enumeration · {n} true or false". Leave out a format with 0.
- **Buttons:**
  - **Take a test** goes to `/s/:code/test/new`.
  - Signed-in users also get **Save a copy to my banks**. It reads **Save another copy** if they already have one, and then **Open my copy** also shows. Saving shows "Saved {n} questions to your banks" and opens the copy.
  - Guests get **Log in to save a copy** instead. With no Ready questions it's disabled too (Gab, 3 December 2026).
- **A note under the buttons:**
  - Guests: "You're a guest, so you can take this test without an account. Your score won't be saved, and voice answers need an account."
  - Signed-in users: "A saved copy is yours to edit. {first name} won't see your answers or scores."
- **The owner opening their own code** sees "This is your own bank. This is what people with the code see." and no save button.
- **A shared bank with no Ready questions** (the owner put them all back to draft): Take a test and Save a copy are disabled, with "This bank has no Ready questions yet." (Gab, 3 December 2026).
- **The questions:** a numbered list of prompts with their format pill, each with "Answers stay hidden until you take the test."
- **A code that doesn't work** (unknown, turned off, replaced or ended): "**This code doesn't work.** Sharing may be off or may have ended, or the owner made a new code. Ask them for the current one." Guests also get "Back to the start page".
  - A typed address such as `/s/k7qx-4m2p` is rewritten to the plain 8 characters. One that can't be a code shows this page without asking the server (Gab, 3 December 2026).
  - A start or a save that finds the code dead or blocked changes the page to the matching one, with no toast (Gab, 3 December 2026).
- **A count of 1** gets singular wording: on the preview, in the "Saved …" toast and in "Wait 1 minute" (Gab, 3 December 2026).
- **Too many wrong codes** (429 `share_tries_used`, Gab, 2 December 2026): "**Too many codes didn't work.** Wait {n} minutes before trying another code. Check the code with the person who shared it." {n} comes from the `Retry-After` header, rounded up. Same layout and buttons as the code that doesn't work.

API: `GET /api/shared/{code}`, `POST /api/shared/{code}/copy`.

### 5.9 Test setup (`/test/new`, `/s/:code/test/new`)

Narrow column.

- **Crumb "← Back"**, to the bank page, the shared preview, or Banks.
- **Head band in the bank's hue:** eyebrow "Set up a test", the bank name, and "{n} ready questions · your best is {n}%" (or "· no tests yet"). For a shared bank, only "{n} ready questions", since the preview has no scores (Gab, 3 December 2026).
- **Bank:** a select of the user's banks that have Ready questions, as "{name} ({n} ready)". It's hidden for a shared bank.
- **Answer style:** two choice cards.
  - **Multiple choice**, "Pick from four options".
  - **Identification**, "Type or say the answer".
  - Hint: "{n} questions without 3 wrong options will run as identification." (multiple choice only, when there are some), then "Enumeration and true-or-false keep their own format."
- **Mode:** two choice cards.
  - **Practice**, "See right or wrong after each question".
  - **Exam**, "See your score only after you submit".
- **Number of questions (max {n}):** a number from 1 to the Ready count. It starts at 10, or the Ready count if that's lower.
- **Timer:** No timer, or 5, 10, 15, 30 or 60 minutes.
- **Shuffle questions:** a checkbox, on by default.
- **Delivery:** Text or Voice.
  - Voice shows only for signed-in users whose browser has `speechSynthesis`.
  - When Voice is picked, the hint is "Questions are read aloud. Press the mic, say your answer, then confirm the words before they count."
  - If the browser has no `SpeechRecognition`, the hint is instead "This browser can read questions aloud but can't take spoken answers here, so you'll type them. Voice answers work in Chrome and Edge."
  - Guests see only Text, with "Voice answers need an account. As a guest you answer by typing or tapping."
- **Start:** "Start practice · {n} questions" or "Start exam · {n} questions" (primary, big, full width on phones).

- **A shared bank with no Ready questions,** when setup is opened directly: the band and "This bank has no Ready questions yet." (Gab, 3 December 2026).
- **If the session changed somewhere else:** a signed-in page whose start finds nobody signed in goes to log in and comes back. A guest page whose start finds someone signed in opens their ordinary test (Gab, 3 December 2026).

API: `POST /api/attempts`, or `POST /api/shared/{code}/tests`.

### 5.10 Taking a test (`/test/:attemptId`, `/s/:code/test`)

The page uses the bank's hue.

- **Head row:**
  - The bank name as a hue tag, and "Practice" or "Exam" (plus "· Voice").
  - In Practice, once 2 or more in a row are fully right: a flame and "{n} in a row". It pops each time it grows.
  - The timer, if any, as mm:ss. Under a minute it turns red and pulses.
  - **Leave**, with the confirm "Leave this test? Your answers won't be saved." Leaving deletes the unfinished attempt and goes back to the bank page, or to the shared preview for a test from a shared bank (Gab, 3 December 2026).
- **Question navigator:** one small segment per question. Click one to jump to that question.
  - The current question has an accent ring.
  - In Practice, a checked question turns green (right), amber (partly right) or red (wrong).
  - In Exam, an answered question turns ink.
- **Question sheet:** a card with a 2px ink border and a hard 7px shadow in the bank's highlighter color. It slides in from the right for each question.
  - The number as "01 / 10".
  - A type tag in the highlighter color: "Multiple choice", "Identification", "Enumeration · {n} items, any order" or "True or false".
  - The question in the display font.
  - **Voice bar** (voice delivery, until checked):
    - **Read aloud**. Each question is also read as it appears, and the button says it again. After a page refresh the browser may stay silent until it's pressed (Gab, 4 December 2026).
    - What's read: the question, with a blank said as "blank", then the options as A to D for multiple choice, "True or false?" or "Give {n} answers." It's read in the question's language; a question with no language, such as a hand-written one, is read as English.
    - **Speak answer**, which turns red and pulses as "Listening… tap to stop".
    - A "Heard" line with the transcript, and grey text for words still being recognized.
    - Then **Use this answer** and **Discard**.
    - Errors: "Microphone access is off. Type your answer instead." and "Couldn't start listening. Try again or type your answer."
  - **Answer area:**
    - **Multiple choice:** four options with round A to D bubbles. The chosen one turns accent.
    - **True or false:** two options side by side, True and False. In Tagalog they're Tama and Mali, with bubbles T and M.
    - **Identification:** one big input, "Type your answer", focused automatically.
    - **Enumeration:** one numbered input per item.
- **After Check answer in Practice:**
  - The answer locks.
  - The right option turns green, and a wrong pick turns red.
  - The sheet pulses green when fully right, shakes when wrong, and gets an amber border when partly right.
  - A feedback box appears:
    - A drawn check with a cheer, "½" with "Partly right · {hit} of {total} items", or a cross with "Not quite".
    - "Correct answer {answer}" when not fully right.
    - "Counted as correct. Saved answer: {answer}" when an identification answer matched an alternate or a small typo.
    - The explanation, then the source excerpt.
  - Cheers rotate through "Tama!", "Nice!", "Got it!", "Correct!", "Ayos!" and "Spot on!" in English, and "Tama!", "Galing!", "Ayos!", "Tumpak!", "Husay!" and "Sakto!" in Tagalog.
- **Footer:**
  - **Previous**.
  - A keyboard hint on desktop: "Keys: A–D to pick, Enter to check" and similar.
  - **Practice:**
    - **Skip**. On the last question, **See results** takes its place (Gab, 2 December 2026).
    - **Check answer** (primary, big), disabled until there's an answer.
    - After checking, **Next question**, or **See results** on the last one.
    - **See results** submits the test. Answers typed but not checked are graded too. While any question is blank, it first asks "{n} unanswered. See results anyway?".
  - **Exam:**
    - **Next**.
    - **Submit exam** (primary on the last question), which asks first: "{n} unanswered. Submit anyway?" or "Submit your exam?".
  - Under the footer: "{a} of {b} checked" (Practice) or "{a} of {b} answered" (Exam).
- **Timer:** when it reaches 0, the test submits by itself and the result says "time ran out".
- **Keyboard:**
  - A to D (or 1 to 4) picks a multiple-choice option.
  - T, or F or M, (or 1 and 2) picks true or false.
  - Enter checks in Practice, or goes on.
  - Letter keys are ignored while typing in a field.
- **Voice answers:**
  - For multiple choice, "B", "letter B" or the option's text picks it. When an option is itself a letter, saying it picks that option, and "letter B" picks bubble B (Gab, 4 December 2026).
  - For true or false, "true", "tama" or "totoo" means True, and "false" or "mali" means False. Words with both, or with "not" or "hindi", pick nothing (Gab, 4 December 2026).
  - For enumeration, the transcript splits on commas, semicolons, "and" and pauses, and also "at" for a Filipino question. The items go into the empty fields first; if they don't fit, they fill from the first one (Gab, 4 December 2026).
  - Words that match no option, or aren't true or false, show "That didn't match a choice. Try again, or tap one." (Gab, 4 December 2026).
  - If nothing is heard, the microphone just switches off (Gab, 4 December 2026).

**A guest's test** (Gab, 3 December 2026):

- **Leave** calls nothing: the browser forgets the test and goes to the shared preview.
- A check or submit that finds the code no longer working changes the page to "**This test has ended.** Sharing may be off or may have ended, or the owner made a new code. Ask them for the current one." with **Back to the start page**.
- When only the test is gone, such as after its 2 hours: "**This test has ended.** Start it again with the share code." with **Back to shared bank**.
- If it's gone and too many wrong codes have been tried, the "Too many codes didn't work" page (5.8) shows.
- Any other failure shows a toast, and the test stays.

API (signed in): `GET /api/attempts/{id}/test`, `POST /api/attempts/{id}/check`, `POST /api/attempts/{id}/submit`, `DELETE /api/attempts/{id}`. Guests use the matching `/api/shared/{code}/guest-tests/{id}/...` calls.

### 5.11 Results page (`/results/:attemptId`, `/s/:code/result`)

- **Confetti** in the five highlighter colors falls for about 2.6 seconds when the student has just finished and scored at or above the pass mark. It doesn't play when the page is reopened, or under reduced motion.
- **Crumb:** "← {bank name}", to the bank page or the shared preview. If the bank was deleted, it goes to Results.
- **Score head in the bank's hue:**
  - A 148px ring that counts up to the percent.
  - Eyebrow "Practice results" or "Exam results" · "today", "yesterday" or "{n} days ago".
  - The verdict as the heading:

    | Score | Verdict |
    | --- | --- |
    | 90% and up | **Excellent!** |
    | From the pass mark (75%) | **Passed!** |
    | 50% and up | **Almost there** |
    | Below 50% | **Keep reviewing** |

  - "{score} out of {n} · passing mark is 75%", plus "· time ran out" when it applies. Show a whole score as a whole number, otherwise 2 decimals.
  - **Chips:**
    - "New best for this bank", which pops in late.
    - "{n} fully correct".
    - "{mm:ss} taken". With a timer it never reads more than the timer, even when a test left closed is only sent when it's opened again (Gab, 3 December 2026).
    - "best run {n} in a row" with a flame, when 2 or more. Tests finished before the counter was added have no best run (Gab, 3 December 2026).
  - **Buttons:** **Take another test** (setup for the same bank or shared bank) and **Back to bank** or **Back to shared bank**. If the bank was deleted, one **Results** button, which goes to Results, takes the place of both (Gab, 3 December 2026).
- **Guest note**, for guests only, in an accent-soft box: "**You took this test as a guest, so this result isn't saved.** Make a free account to keep your scores, build your own banks and answer by voice." with **Sign up or log in**.
- **Breakdown by type:** a bar per type that ran (Multiple choice, Identification, Enumeration, True or false) with "{got}/{of}".
- **Your answers,** with a "Show only mistakes" checkbox. Each row has:
  - a drawn check, "½" or a cross, colored to match
  - "{n}." and the type, plus "{hit} of {total} items" when partly right
  - the question
  - "Your answer", struck through when wrong
  - "Correct", when not fully right
  - the explanation and the excerpt

The 75% pass mark is a friendly label, not a real exam rule. It lives in config (`Tests:PassMark`).

API: `GET /api/attempts/{id}`. For guests, the result comes back from the submit call and lives only in React state.

### 5.12 Results history (`/results`)

- Heading "Results" with "Every test you've taken, newest first." and a **Start a test** button (primary, with the play icon).
- **One row per finished test**, in the bank's hue:
  - a 50px score ring, colored as a pass at the pass mark or above
  - the bank name
  - "Practice · 10 questions · today, 3:42 PM"
  - "Passed" or "Review" on the right

  The row opens the results page. Tests taken from a shared bank are included.
- Load 20 at a time, with a **Show more** button.
- **Empty:** "No tests taken yet. Your results will show up here."

API: `GET /api/attempts`.

### 5.13 Preferences (`/preferences`)

- Narrow column. Heading "Preferences" with "Settings that follow your account on every device."
- **Language card:** "Language", with "Language of buttons, menus and messages. Your questions stay in the language you wrote them in."
- **Two radio cards:**
  - **EN English**, "Buttons, menus and messages in English"
  - **TL Tagalog**, "Mga button, menu at mensahe sa Tagalog"

  Each card is written in its own language and has its own `lang` attribute. The chosen one has a check mark. The cards stack at 560px and narrower.
- **Changing it** saves at once and switches the whole app without a reload. The toast is in the new language: "Saved. The app is now in English." or "Na-save. Tagalog na ang wika ng app."

API: `GET /api/me/preferences`, `PUT /api/me/preferences`.

### 5.14 Not found and errors

- **Not found** (unknown route, or another user's bank or attempt): "We couldn't find that page." with a button to Home (or to the start page when signed out).
- **API or network failure:** a toast with the message for the error code, such as "Something went wrong. Try again.", and the page stays as it was. Forms keep what the user typed.
- **Signed out mid-session** (any 401): go to `/login?next=<current path>` and come back to the same page after logging in.

## 6. Motion

| Animation | Where | Length |
| --- | --- | --- |
| `view-in` (fade and rise 8px) | Every page change | 0.35s |
| `pop-in` (fade, rise, tiny scale), staggered | Bank cards, question cards, result rows, history rows, options | 0.4 to 0.45s, about 30 to 60ms apart, at most 10 staggered |
| `pop` | Menus, editor, share panel, "in a row" counter, score ring, "New best" chip | 0.2 to 0.6s |
| `q-in` (slide from the right with a slight tilt) | Each question sheet | 0.4s |
| `pulse-good` / `shake` | Question sheet after a right / wrong check | 0.6s / 0.45s |
| `draw` | Check marks drawing in | 0.45s |
| `grow` / `grow-x` | 7-day bars / result breakdown bars | 0.8 to 0.9s |
| `float` | Log in page front demo card | 6s loop |
| `sheet-in` (slide up from below the screen) | Log in / sign up panel on phones | 0.3s |
| Backdrop fade | Dimmed page behind that panel | 0.2s |
| `tick` | Timer under one minute | 1s loop |
| `pulse-ring` | Microphone while listening | 1.4s loop |
| `cta-pulse` | Home Start a test icon, when the user hasn't studied today | 2.2s loop |
| `toast-in` | Toasts | 0.35s |
| Count-up | Results ring and percent | 0.9s, ease-out |
| Confetti | Results at or above the pass mark, just finished | about 2.6s |
| Sentence scan | Generate drafts | at most 4s |
| Reading progress bar | Import a test, while photos or pages are read | follows the real progress |

Under `prefers-reduced-motion: reduce`, turn off every animation and transition, show check marks fully drawn, skip the count-up, the confetti and the scan replay, and stop the demo cards.

## 7. Accessibility and keyboard

- Every input has a real `<label>`, or an `aria-label` when there's no visible label (wrong option 1, item 2).
- Focus is always visible: a 3px accent outline with a 2px offset. Inputs also get the soft accent glow.
- Multiple-choice and true-or-false options are a `radiogroup` of `role="radio"` buttons with `aria-checked`. Tabs and segmented controls use `aria-selected` or `aria-pressed`.
- Feedback, toasts, the generator status line and the scan counter are announced (`role="status"` or `aria-live="polite"`). Errors use `role="alert"`.
- Rings have an `aria-label` such as "Best score 80%" or "No tests yet". Decorative SVGs are `aria-hidden`.
- `<html lang>` is `en` or `fil`, following the app language.
- The question navigator buttons are labelled "Question {n}", and the current one has `aria-current`.
- Colors meet WCAG AA for text in both themes, with one accepted exception (Gab, 2 December 2026, after comparing darker shades): in light mode, small green, orange and red text can fall below 4.5:1. On their soft backgrounds, as in the pills, green is 2.99:1, orange 4.16:1 and red 3.83:1; on the page background they're 3.04, 4.14 and 4.08; on white, green is 3.44. The colors stay as listed in section 2. Right and wrong never rely on color alone: there's always the check, ½ or cross, and the words.
- Tap targets are at least 44px on phones.
- The phone log in / sign up panel is a native modal `<dialog>` labelled by its title. Escape and the × button close it, focus starts on its title, and focus goes back to the button that opened it (see 5.1).

## 8. Text and language

- **Where text lives.** Every string above lives in `src/SmartMock.Web/src/i18n/en.ts` and `tl.ts` (see App language in `CLAUDE.md`).
- **Draft Tagalog.** The prototype's `TL` table at the top of `app.jsx` has draft Tagalog for Home, the bank list and page, taking a test and results. Start `tl.ts` from it. The log in page and the phone start page, the question editor, the generator and sharing are English-only in the prototype, so their Tagalog still needs writing. Gab reviews all Tagalog before launch.
- **Writing style.** Short, plain sentences in sentence case. Say what happened and what to do next. Avoid jargon such as "attempt", "entity" or "payload" in the interface: say "test" and "result".
- **Always Filipino.** The greeting ("Magandang umaga, …") and cheers such as "Tama!" and "Ayos!" are Filipino on purpose in both languages.
- **Dates and times.** Use `Intl` with `en-PH` or `fil-PH`, and Philippine time.

## 9. Phone layout rules

- **Test widths.** Test at 360, 390 and 412px wide. Nothing may scroll sideways. Long words and links wrap, and big buttons may wrap to two lines.
- **At 720px and narrower:**
  - The tab bar replaces the header navigation.
  - Two-column grids become one column.
  - The keyboard hint hides.
  - The question sheet gets 18px padding and a 5px shadow.
  - The share panel's buttons wrap under the code.
  - The log in page becomes a start page, and the form opens in a panel from the bottom (5.1).
  - Bands get 18px padding, and h1 shrinks to 1.6rem.
- **At 820px and narrower:**
  - The Home tiles go two across.
  - The Home cards stack.
  - The Banks tools row stacks.
- **Safe areas.** Respect `env(safe-area-inset-*)` on the header, the tab bar and toasts.

## 10. Prototype-only things to leave out

- The "v1 prototype" tag in the header, and the "Reset demo data" menu item.
- Notes that start with "Prototype:", such as the note under the log in form, the generator hints about simulated pages and the Preferences note.
- The demo code hint ("Try the demo code K7QX-4M2P"), the sample text chips (Biology, Philippine history, Databases), and the example past results.
- The demo login filled in on the Log in tab, accepting any email and password, `localStorage` for app data, keeping only 30 results, client-side grading, the in-browser mini generator, and fake downloads.
- The `smartmock.app` host in the copied link: use the real site's host from config (`App:PublicBaseUrl`).
- **Import a test** (5.6a):
  - the "Try a sample" chips and `IMPORT_SAMPLES`
  - the simulated reading: any .docx gives the Word sample, any .pdf the science sample, and any photo or scanned page the photo sample, after timed progress
  - the drawn pages and photos (`SAMPLE_PAGE`, `SAMPLE_PHOTO`); the real popup shows pdf.js thumbnails and the user's own photos
  - "Prototype: a sample … stands in for your file." in the popup, and "(In this prototype …)" at the end of the photo fill note
  - finding questions in the browser with `parseTestPaper`: the real tab calls `POST /api/banks/{id}/imports`

Keep `localStorage` only for the signed-out language switch.
