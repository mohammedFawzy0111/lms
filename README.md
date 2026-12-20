# LMS: Laboratory Management System

A fast, offline-first desktop app for running a small clinical laboratory: register patients, take test requests, enter and finalize results, print reports, and handle billing. All data stays on your machine in a local SQLite database.

> **Alpha.** For evaluation and testing only, not for real patient results. Read [Known limitations](#known-limitations) and the [Clinical disclaimer](#clinical-disclaimer) first.

![Dashboard](docs/screenshots/dashboard.png)

## Features

- **Patients**: registration, search, history
- **Requests**: pick individual tests or predefined profiles, track status from pending to completed, urgent flag
- **Results entry**: units, age- and sex-specific reference ranges, automatic High/Low flags, per-result notes, finalize
- **Reports**: print-ready reports with your lab header, single or batch (one sheet per patient), full or pre-printed-paper layout
- **Billing**: invoices, partial payments, receipts
- **Test catalogue**: ships with a seeded list of investigations; edit categories, tests, profiles and reference ranges
- **Global search** across patients, tests, requests and invoices (SQLite FTS5)
- **Users and roles**: admin, technician, receptionist, viewer; every command is authorized on the backend, and sessions expire after 12 hours
- **Backup and restore** from Settings, plus an automatic backup at startup
- **Regional settings**: currency and date format; light and dark themes

## Screenshots

|                                                        |                                                |
| ------------------------------------------------------ | ---------------------------------------------- |
| ![Requests](docs/screenshots/requests.png)             | ![Results entry](docs/screenshots/results.png) |
| ![Patients](docs/screenshots/patients.png)             | ![Billing](docs/screenshots/billing.png)       |
| ![Investigations](docs/screenshots/investigations.png) | ![Printed report](docs/screenshots/report.png) |

Light theme:

![Dashboard, light](docs/screenshots/dashboard-light.png)

_The screenshots use fictional demo data._

## Install

Download the installer for your OS from the [latest release](../../releases):

- **Windows**: the `.exe` (NSIS) installer
- **Linux**: the `.AppImage` (run `chmod +x` on it first, then start it) or the `.deb`

Alpha builds are not code-signed, so Windows SmartScreen may warn you; choose "More info" then "Run anyway".

### First login

Sign in with username `admin` and password `admin`. LMS will make you choose a new password straight away (at least 8 characters), then sign in again with it. Create accounts for the rest of your staff under **Users**.

| Role         | Can do                                                                |
| ------------ | --------------------------------------------------------------------- |
| Admin        | Everything, including users, settings, backups and the test catalogue |
| Receptionist | Patients, requests, billing and payments                              |
| Technician   | Enter and finalize results, update request status                     |
| Read-only    | View patients, requests and results; print reports                    |

### Your data

Everything is stored locally in one SQLite database (`lms.db`) in the app's data folder; nothing is sent anywhere. **Settings → About** shows the exact database and log paths on your machine (typically `~/.local/share/com.mohammed.lms/` on Linux and under `%APPDATA%\com.mohammed.lms\` on Windows).

### Backup and restore

Go to **Settings → Backup & Restore**:

1. Choose a backup folder (somewhere that is _not_ only on this computer's disk, such as a USB drive or a synced folder).
2. Click **Back up now**, or turn on automatic backups and pick how often.
3. To restore, pick a backup from the list. Restoring replaces the current database, so back up first if in doubt.

Back up before upgrading to a new alpha version.

### Reporting a bug

Open **Settings → About**, click **Copy details**, and paste that into your report together with:

- what you did, what you expected, and what happened instead
- the newest file from the log folder (**Open log folder** in the same card; admins only)

Logs are not designed to contain patient data, but look through the file before sending it.

## Tech stack

| Layer    | Tools                                                          |
| -------- | -------------------------------------------------------------- |
| Shell    | [Tauri 2](https://tauri.app)                                   |
| Backend  | Rust, SQLite (rusqlite, FTS5)                                  |
| Frontend | React, TypeScript, Zustand, React Router (HashRouter), Vite    |
| Tooling  | pnpm, [tatr](https://github.com/) task tracker, GitHub Actions |

## Build from source

Prerequisites: Node 22+, pnpm, a Rust toolchain, and the [Tauri system dependencies](https://tauri.app/start/prerequisites/) for your OS.

```bash
pnpm install
pnpm tauri dev      # run in development
pnpm tauri build    # production bundles
```

In debug builds the database is wiped on every start and filled with demo data (extra logins: `tech/tech`, `reception/reception`, `viewer/viewer`). Set `LMS_KEEP_DB=1` to keep the database between runs. Release builds never wipe data and never add demo data.

### Project layout

```
src/            React frontend (pages, stores, lib/api.ts)
src-tauri/src/  Rust backend (commands, auth, db, search, billing, seed)
src-tauri/seed/ Seed catalogue of investigations
tasks/          tatr task tracker
```

## Known limitations

- **Alpha:** the database layout may still change between alpha versions, and automatic upgrades are not guaranteed yet. Back up before upgrading.
- **Limited testing:** so far only development builds on Arch Linux have been used day to day. The Windows installer and the Linux AppImage have had little real-world testing, and print layout has only been checked in a few browsers' print dialogs.
- **Linux graphics:** on some machines with old Intel graphics the AppImage opens a blank window (`Could not create default EGL display`). Setting `WEBKIT_DISABLE_DMABUF_RENDERER=1` may help, but it did not on the one affected test machine (Intel G33/G31).
- English interface only (Arabic is planned).
- Installers are unsigned.
- Databases created by builds before the schema freeze are not supported: delete `lms.db` once when you upgrade.

## Clinical disclaimer

LMS is alpha software. **Do not use it to produce real patient reports yet.**

The built-in test catalogue (36 tests, 51 reference ranges in `src-tauri/seed/investigations.csv`) has **not been reviewed by a qualified person**. Reference ranges, units and abnormal flags decide what is printed on a report, so before any real use a qualified laboratory professional must check every test, unit and range for your lab and population, and correct them under **Investigations**.

Even then, results must be reviewed and authorized by qualified laboratory staff before release. The software is provided without warranty (see the license).

## License

[GPL v3](LICENSE)
