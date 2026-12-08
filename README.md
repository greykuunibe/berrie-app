# Berrie

Berrie is a desktop Bible study app built with React and Tauri. It is currently
under active development.

## Features

- Browse and read Bible books, chapters, and verses
- Compare translations and explore commentary and cross-references
- Create verse highlights and notes
- Search scripture and manage reader tabs and panels
- Sign in with an email one-time password

Some content and features are still in progress. In particular, Bible verse
text is not currently seeded into the local database, so reading requires the
relevant translation data to be available.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite 8
- **Styling and UI:** Tailwind CSS 4, Heroicons, Lucide, Motion
- **State and routing:** Zustand, React Router
- **Desktop app:** Tauri 2 and Rust
- **Local storage:** SQLite via `rusqlite`
- **Cloud services:** Supabase for authentication and user data

The SQLite database is created in the app's data directory on first launch.

## Prerequisites

- Node.js and [pnpm](https://pnpm.io/installation)
- Rust and Cargo, installed with [rustup](https://rustup.rs/)
- The platform-specific build tools required by [Tauri 2](https://v2.tauri.app/start/prerequisites/)
- A Supabase project for authentication and cloud-backed user data

## Getting started

1. Install the JavaScript dependencies:

   ```sh
   pnpm install
   ```

2. Create a `.env.local` file in the project root and add your Supabase project
   URL and anon/public key:

   ```dotenv
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

   The app expects the Supabase project to have the authentication and data
   schema used by the app configured. Do not put a Supabase service-role key in
   frontend environment variables.

3. Start the desktop app in development mode:

   ```sh
   pnpm tauri dev
   ```

The Supabase values are required when the app initializes; it reports an error
if either variable is missing.

## Common commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the Vite frontend dev server in a browser |
| `pnpm tauri dev` | Run the desktop app with the frontend dev server |
| `pnpm build` | Type-check and build the frontend |
| `pnpm tauri build` | Build a distributable desktop app |
| `pnpm lint` | Run ESLint |
| `pnpm preview` | Preview the production frontend build |

## Project layout

```text
src/
  components/   Shared UI, Bible reader, and app shell
  hooks/        React hooks for app data and platform integration
  lib/          Supabase client and data services
  pages/        Application routes and screens
  stores/       Zustand state stores
  types/        Shared TypeScript types
src-tauri/
  src/          Rust entry point, SQLite database, and Tauri commands
```

## Development notes

- React Router uses hash-based routing for the desktop app.
- The Rust layer initializes the local SQLite database and exposes Tauri
  commands to the frontend.
- Read-aloud text-to-speech is planned but is not implemented yet.
