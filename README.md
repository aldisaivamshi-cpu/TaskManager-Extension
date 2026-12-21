# TaskManager Extension

A clean **Manifest V3** browser extension companion to your Study plan web app (`https://day-by-day-study-tracker.lovable.app/`).

## Features
- **Daily Tasks**: Navigate day by day, track completion progress and streaks, set subjects/priorities/time estimates, inline edit, move unfinished tasks to the next day, and filter by All / Active / Done.
- **Subject Notes**: Organize notes under custom color-coded subjects with instant auto-save and search.
- **Reading List**: One-click **Save current tab** (or right-click any page/link), tag by subject, search, and mark articles as read.
- **History & Progress**: Summary stats, a 7-day completion bar chart, and a chronological activity log.
- **Focus Timer**: Built-in 25 / 15 / 5 minute study countdown timer with browser notification alerts.
- **Full-Page Studio & Companion Link**: Click the expand icon in the popup header to open the spacious full-tab dashboard, or jump to your web app anytime.
- **Context Menus & Toolbar Badge**: Right-click any page/link to save it or highlight text to create a study task; the toolbar badge shows remaining tasks due today.
- **Offline & Private**: All data is saved locally in `chrome.storage.local` with JSON export/import backup in Settings.

## How to Install / Test Locally (Chrome, Edge, Brave, Opera)
1. Unzip `TaskManager-extension.zip` into a folder (so `manifest.json` sits directly inside that folder).
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the unzipped folder containing `manifest.json`.
5. Pin **TaskManager** from the puzzle-piece extensions menu for quick access.

## How to Upload to Your Extension Store / Pack
Upload `TaskManager-extension.zip` directly — `manifest.json` is already placed at the root of the archive as required by the Chrome Web Store and Microsoft Edge Add-ons.
