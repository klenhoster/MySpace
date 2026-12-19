# MySpace

A private, offline personal productivity app for Windows 10/11: dashboard, daily planner, notes (Markdown), calendar, habits, goals, a cybersecurity study tracker, and a journal. Everything is stored in a local SQLite database on your computer. No accounts, no cloud, no internet needed.

Built with Electron, React, TypeScript, Tailwind CSS, SQLite (built into Electron, so there is nothing extra to install), Lucide icons and Recharts.

---

## Quick start (you do NOT need VS Code)

1. Install **Node.js LTS** from https://nodejs.org (click the big green "LTS" button, keep all defaults). Restart your PC if the next step says Node is missing.
2. **Unzip** this folder somewhere simple, for example `C:\MySpace` (not inside a zip file, and not a path with unusual characters).
3. Pick one:

| I want to... | Double-click |
|---|---|
| Try the app right now | `START-HERE-run-app.bat` |
| Create a real installer / portable `.exe` | `BUILD-EXE-installer.bat` |

The first run downloads the dependencies (a few minutes, needs internet once). After the build finishes, the `release` folder contains:

- `MySpace-Setup-1.0.0.exe` - installer (creates Desktop and Start Menu shortcuts)
- `MySpace-Portable-1.0.0.exe` - runs without installing (copy it anywhere, e.g. a USB stick)

You can then delete everything else; the installed app does not need Node.js, VS Code or this folder.

### If the build says "Cannot create symbolic link"
This is a known Windows permission quirk of electron-builder. Fix it once with either:
- Windows Settings > System > For developers > turn on **Developer Mode**, or
- right-click `BUILD-EXE-installer.bat` > **Run as administrator**.

### Windows SmartScreen warning
Because the installer is not code-signed (certificates cost money), Windows may say "Windows protected your PC". Click **More info > Run anyway**. It is your own app, built on your own machine.

---

## Where is my data?

`C:\Users\<you>\AppData\Roaming\MySpace\data\myspace.db`

It is never stored in the install folder, so updating or reinstalling MySpace never deletes it. Uninstalling also keeps your data. Settings > **Open data folder** takes you there.

Before any database upgrade and before every restore / "delete all data", MySpace automatically saves a safety copy (`*.bak` next to the database, or in `...\MySpace\backups`).

Use Settings > **Back up database** regularly and keep the file somewhere else (USB, another drive).

---

## Features

- **Dashboard** - greeting, live clock, today's tasks, upcoming events, weekly productivity chart, habit summary, quick note, recent notes, upcoming deadlines, quick actions. Everything is calculated from your real data.
- **Daily Planner** - tasks with priority, due date, category; search and filters; list / day / week views; progress bars.
- **Notes** - folders, pinning, tags, search, Markdown with live preview and a formatting toolbar, autosave, word count, recently edited.
- **Calendar** - month / week / day views; events with start/end times, colors, all-day events; tasks appear on their due dates; click a time slot to add an event.
- **Habits** - daily check-ins (also for the last 7 days), streaks, weekly and monthly completion, charts.
- **Goals** - deadlines, categories, milestones, progress bars and charts.
- **Cyber Study** - create your own subjects (TryHackMe, SOC Level 1, Blue Team, anything), track rooms / courses / lessons / milestones, log study hours against a weekly goal, and keep your own cybersecurity notes, command snippets (with copy button) and tools library.
- **Journal** - daily entries with mood, search, browse by date, autosave.
- **Settings** - light / dark / system theme, preferences, backup & restore, export notes (Markdown files) and tasks (CSV or JSON), delete-all-data, about.

Handy: `Ctrl+B` / `Ctrl+I` in the note editor, `Ctrl+Enter` saves the dashboard quick note, `Esc` closes dialogs.

---

## Security design

- `contextIsolation` on, `nodeIntegration` off, renderer sandboxed.
- The web page can only call a small, named list of functions in `electron/preload.ts`; it has no database or file-system access.
- Every IPC call is validated in the main process: table and column names come from an allow-list, values are type/length/enum checked, and all SQL uses parameters.
- IPC requests are accepted only from the app's own page; navigation away from the app is blocked; links open in your normal browser (http/https only); permissions and webviews are denied.
- A strict Content-Security-Policy is applied to the built app. Markdown preview is sanitized (DOMPurify), and remote images are blocked.
- CSV exports neutralize spreadsheet-formula injection.

## For developers

```
npm install        # once
npm run dev        # hot-reload development
npm run typecheck  # TypeScript check (UI + Electron)
npm start          # build + run
npm run dist       # Windows installer + portable exe -> release/
```

```
electron/   main process: main.ts, preload.ts, ipc.ts, database.ts (SQLite), schema.ts (migrations + validation)
shared/     types shared by main and UI
src/        React app: pages/, components/, hooks/, lib/, index.css
build/      app icon
```

Database changes: add a new entry at the end of `MIGRATIONS` in `electron/schema.ts` (never edit old ones). The schema version is stored with `PRAGMA user_version`.

`MYSPACE_SMOKE=1` is a developer-only self-test mode (fills a temporary database and takes screenshots). It is off unless you set that variable.

---

## License

MIT License, Copyright (c) 2026 Klen. See the `LICENSE` file.
