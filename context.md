# Berrie — Project Context

## Current Phase
Phase 2 — Bible Core (in progress)

## What's Built
- **Design system**: Tailwind v4 tokens, colors, shadows, squircle utility — complete
- **Button**: Animated, async state machine (idle → processing → success/failed) — complete
- **Input**: Pure rendering primitive, label + error support — complete
- **Icon**: 50+ semantic icons from heroicons + lucide-react — complete
- **WindowTitleBar**: Frameless Tauri titlebar with native controls — complete
- **UILibrary**: Dev component showcase page (route: `#/ui-library`) — complete
- **React Router**: Hash-mode router wired in App.tsx (react-router-dom v7) — complete
- **Zustand stores**: bible, notes, resources, search, ui, readerUI, sidePanel, tabs, annotation, recent, toast — complete
- **TypeScript types**: bible, notes, resources, user entity types — complete
- **AppLayout**: WindowTitleBar + TabBar + TopBar + `<Outlet />` wrapper — complete
- **Sidebar/TabBar**: Icon nav + tab system (Bible, Notes, Resources, Search, Settings, Profile) — complete
- **Rust/SQLite**: rusqlite bundled, Database state, db/mod.rs, schema.rs, seed.rs — complete
- **SQL schema**: All tables (translations, books, chapters, verses, resources, commentaries, lexicons, notes, note_blocks, files, user) + FTS5 virtual tables — complete
- **Book seeding**: All 66 Bible books with metadata seeded on first launch — complete
- **Tauri commands**: get_books, get_chapters, get_verses — wired and registered
- **Scripture Reader** (`src/pages/Reader/`): Full infinite-scroll reader with all chapters, IntersectionObserver chapter tracking, keyboard navigation (←/→ books, Shift+↑↓ chapters), position persistence via localStorage
- **ChapterBlock / VerseBlock**: Verse rendering with highlight, notes, search match highlighting, commentary verse range highlighting (`#fef999`), `dimText` prop for muted compare view
- **TextSelectionToolbar**: Multi-verse highlight + note creation via portal
- **Annotation store**: Per-book/chapter highlight and note persistence (Supabase)
- **ResourcePanel** (`src/components/bible/ResourcePanel.tsx`): Right-side panel with three tabs:
  - *Commentary*: Full commentary entries with verse-range IntersectionObserver syncing main reader scroll; verse-ref hover popovers; Latin/Greek/Hebrew detection and styling
  - *Cross-refs*: Cross-reference list grouped by verse, navigates to target passage
  - *Compare*: Renders the active chapter in a second translation via `ChapterBlock`; translation selector uses `ResourceCard`; compare verses dim when compare tab active in main reader (`dimCenter`)
- **ChapterPanelActions** (`src/components/bible/ChapterPanelActions.tsx`): Floating translation selector inside the chapter container (top-right, absolute positioned); `TranslationMenu` uses `ResourceCard`; menus anchor with `right: window.innerWidth - r.right`
- **SelectionContainer** (`src/components/bible/SelectionContainer.tsx`): `forwardRef` so `ResourcesPanelContent` can hold a scroll ref for compare verse sync
- **ReaderUI store** (`src/stores/readerUI.store.ts`): `chapters`, `activeChapter`, `onSelectChapter`, `leftPanelOpen`, `syncVerse` / `setSyncVerse` for compare scroll sync
- **Resources store** (`src/stores/resources.store.ts`): `ResourceTab = "commentary" | "concordance" | "compare"`; `compareTranslationId` + `setCompareTranslationId` (persisted); lexicon state retained but tab removed from UI
- **Auth** (`src/pages/Auth/Auth.tsx`): OTP magic-link flow with 4 steps (welcome → email → OTP → name); fixed: sign-in copy ("Continue with email"), double-submit guards, in-flight guard on `verifyOtp`, session-expiry handling in `saveName`, back-nav from name step resets to welcome, loading states on all async actions, resend-code button with 3s confirmation
- **ProfilePill**: Uses `useNavigate` (not `window.location.hash`) for sign-in/sign-out routing
- **App.tsx Launcher**: Shows centered spinner while resolving session (no blank flash)
- **Panel layout**: Resource panel is `flex-1` (equal width to reader); padding `3rem` on both panels; all dropdown menus use `right: window.innerWidth - r.right` to stay inside containers
- **ReaderLeftPanel**: Chapter list + search (verse text map), scroll-to-verse

## Architecture
- State: Zustand stores at `src/stores/`
- Types: `src/types/`
- Hooks: `src/hooks/`
- Pages: `src/pages/`
- Shell: `src/components/shell/` (WindowTitleBar, TabBar, TopBar, AppLayout, ProfilePill)
- Bible components: `src/components/bible/` (ChapterBlock, VerseBlock, ResourcePanel, ChapterPanelActions, SelectionContainer, ReaderLeftPanel, …)
- Primitives: `src/components/primitives/` (Button, Input, ResourceCard, ButtonTrigger, ToggleGroup, …)
- Rust: `src-tauri/src/` → main.rs, db/, commands/, models/
- DB file: `{app_data_dir}/berrie.db` (created on first launch)
- Backend: Supabase (auth via magic-link OTP, user_profiles table, annotations)

## Known Issues / Decisions Pending
- KJV verse text NOT seeded — needs import from `scrollmapper/bible_databases`
- `Translation`, `Note`, `NoteBlock` Rust structs have dead_code warnings — expected
- Compare scroll sync (verse-level): `syncVerse` wired in store and SelectionContainer has forwardRef; Reader scroll listener and ResourcesPanelContent sync effect still in progress
- Footer "handle" link in Auth has a placeholder `onClick={() => {}}` — needs final privacy URL

## Last Changed
2026-09-25 — Auth fixes, Compare tab, ChapterPanelActions, panel layout, dimText, syncVerse store wiring, SelectionContainer forwardRef, menu position fix, ProfilePill navigate fix, App.tsx spinner
