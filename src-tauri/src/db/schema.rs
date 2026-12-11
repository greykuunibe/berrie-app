use rusqlite::{Connection, Result};

pub fn create_tables(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        PRAGMA journal_mode=WAL;
        PRAGMA foreign_keys=ON;
        PRAGMA busy_timeout=5000;
        PRAGMA synchronous=NORMAL;

        CREATE TABLE IF NOT EXISTS translations (
            id           INTEGER PRIMARY KEY AUTOINCREMENT,
            abbreviation TEXT NOT NULL UNIQUE,
            title        TEXT NOT NULL,
            language     TEXT NOT NULL DEFAULT 'en',
            license      TEXT,
            created_at   TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS books (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            name          TEXT NOT NULL UNIQUE,
            abbreviation  TEXT NOT NULL,
            category      TEXT NOT NULL,
            testament     TEXT NOT NULL,
            history       TEXT,
            chapter_count INTEGER NOT NULL DEFAULT 0,
            book_order    INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS chapters (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
            number      INTEGER NOT NULL,
            verse_count INTEGER NOT NULL DEFAULT 0,
            UNIQUE (book_id, number)
        );

        CREATE TABLE IF NOT EXISTS verses (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            chapter_id     INTEGER NOT NULL REFERENCES chapters(id) ON DELETE CASCADE,
            translation_id INTEGER NOT NULL REFERENCES translations(id) ON DELETE CASCADE,
            number         INTEGER NOT NULL,
            text           TEXT NOT NULL,
            UNIQUE (chapter_id, translation_id, number)
        );

        CREATE TABLE IF NOT EXISTS resources (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            name          TEXT NOT NULL,
            type          TEXT NOT NULL,
            license       TEXT,
            language      TEXT NOT NULL DEFAULT 'en',
            description   TEXT,
            is_free       INTEGER NOT NULL DEFAULT 1,
            is_downloaded INTEGER NOT NULL DEFAULT 0,
            is_selected   INTEGER NOT NULL DEFAULT 0,
            created_at    TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS commentaries (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            resource_id INTEGER REFERENCES resources(id) ON DELETE SET NULL,
            name        TEXT NOT NULL,
            author      TEXT,
            language    TEXT NOT NULL DEFAULT 'en'
        );

        CREATE TABLE IF NOT EXISTS commentary_entries (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            commentary_id INTEGER NOT NULL REFERENCES commentaries(id) ON DELETE CASCADE,
            book_id       INTEGER REFERENCES books(id),
            chapter_id    INTEGER REFERENCES chapters(id),
            from_verse    INTEGER,
            to_verse      INTEGER,
            content       TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS lexicons (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            resource_id     INTEGER REFERENCES resources(id) ON DELETE SET NULL,
            word            TEXT NOT NULL,
            transliteration TEXT,
            pronunciation   TEXT,
            definition      TEXT NOT NULL,
            kjv_definition  TEXT,
            strongs_number  TEXT NOT NULL DEFAULT '',
            language        TEXT NOT NULL DEFAULT 'hebrew'
        );

        CREATE TABLE IF NOT EXISTS lexicon_verse_refs (
            lexicon_id INTEGER NOT NULL REFERENCES lexicons(id) ON DELETE CASCADE,
            verse_id   INTEGER NOT NULL REFERENCES verses(id) ON DELETE CASCADE,
            PRIMARY KEY (lexicon_id, verse_id)
        );

        CREATE TABLE IF NOT EXISTS cross_references (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            from_book_id   INTEGER NOT NULL REFERENCES books(id),
            from_chapter   INTEGER NOT NULL,
            from_verse     INTEGER NOT NULL,
            to_book_id     INTEGER NOT NULL REFERENCES books(id),
            to_chapter     INTEGER NOT NULL,
            to_verse_start INTEGER NOT NULL,
            to_verse_end   INTEGER NOT NULL,
            votes          INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS notes (
            id         TEXT PRIMARY KEY,
            user_id    TEXT NOT NULL DEFAULT '',
            title      TEXT NOT NULL DEFAULT 'Untitled',
            is_deleted INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS note_blocks (
            id         TEXT PRIMARY KEY,
            note_id    TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
            type       TEXT NOT NULL DEFAULT 'text',
            content    TEXT NOT NULL DEFAULT '{}',
            position   INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS files (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            name       TEXT NOT NULL,
            type       TEXT NOT NULL,
            size       INTEGER NOT NULL DEFAULT 0,
            path       TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS user (
            id                     INTEGER PRIMARY KEY DEFAULT 1,
            email                  TEXT,
            full_name              TEXT,
            language               TEXT NOT NULL DEFAULT 'en',
            spell_checker_language TEXT NOT NULL DEFAULT 'en',
            default_translation_id INTEGER REFERENCES translations(id),
            text_size              TEXT NOT NULL DEFAULT 'md',
            line_spacing           TEXT NOT NULL DEFAULT 'normal',
            paragraphs             TEXT NOT NULL DEFAULT 'verses',
            created_at             TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at             TEXT NOT NULL DEFAULT (datetime('now'))
        );
        ",
    )?;

    Ok(())
}

pub fn create_indexes_and_triggers(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        -- External-content FTS5 tables with atomic synchronization triggers
        CREATE VIRTUAL TABLE IF NOT EXISTS verses_fts
            USING fts5(text, content='verses', content_rowid='id');

        CREATE TRIGGER IF NOT EXISTS verses_fts_ai AFTER INSERT ON verses BEGIN
            INSERT INTO verses_fts(rowid, text) VALUES (new.id, new.text);
        END;

        CREATE TRIGGER IF NOT EXISTS verses_fts_ad AFTER DELETE ON verses BEGIN
            INSERT INTO verses_fts(verses_fts, rowid, text) VALUES('delete', old.id, old.text);
        END;

        CREATE TRIGGER IF NOT EXISTS verses_fts_au AFTER UPDATE ON verses BEGIN
            INSERT INTO verses_fts(verses_fts, rowid, text) VALUES('delete', old.id, old.text);
            INSERT INTO verses_fts(rowid, text) VALUES (new.id, new.text);
        END;

        CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts
            USING fts5(note_id UNINDEXED, title);

        CREATE TRIGGER IF NOT EXISTS notes_fts_ai AFTER INSERT ON notes BEGIN
            INSERT INTO notes_fts(note_id, title) VALUES (new.id, new.title);
        END;

        CREATE TRIGGER IF NOT EXISTS notes_fts_ad AFTER DELETE ON notes BEGIN
            DELETE FROM notes_fts WHERE note_id = old.id;
        END;

        CREATE TRIGGER IF NOT EXISTS notes_fts_au AFTER UPDATE ON notes BEGIN
            DELETE FROM notes_fts WHERE note_id = old.id;
            INSERT INTO notes_fts(note_id, title)
            SELECT new.id, new.title WHERE new.is_deleted = 0;
        END;

        -- Composite lookup indexes matching query patterns
        CREATE UNIQUE INDEX IF NOT EXISTS idx_verses_lookup
            ON verses(chapter_id, translation_id, number);
        CREATE UNIQUE INDEX IF NOT EXISTS idx_chapters_book_num
            ON chapters(book_id, number);
        CREATE INDEX IF NOT EXISTS idx_commentary_entries_lookup
            ON commentary_entries(chapter_id, commentary_id, from_verse);
        CREATE INDEX IF NOT EXISTS idx_cross_refs_lookup
            ON cross_references(from_book_id, from_chapter, votes DESC);
        CREATE INDEX IF NOT EXISTS idx_note_blocks_note
            ON note_blocks(note_id, position);
        ",
    )?;

    Ok(())
}
