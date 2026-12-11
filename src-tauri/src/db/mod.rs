pub mod schema;
pub mod seed;

use rusqlite::{Connection, Result};
use std::path::Path;
use std::sync::{Arc, Mutex};

pub struct Database(pub Arc<Mutex<Connection>>);

const CURRENT_SCHEMA_VERSION: i64 = 1;

pub fn open(db_path: &Path) -> Result<Connection> {
    let mut conn = Connection::open(db_path)?;
    schema::create_tables(&conn)?;
    migrate(&mut conn)?;
    schema::create_indexes_and_triggers(&conn)?;
    seed::run(&mut conn)?;
    Ok(conn)
}

fn has_column(conn: &Connection, table: &str, column: &str) -> Result<bool> {
    let mut stmt = conn.prepare(&format!("PRAGMA table_info({})", table))?;
    let mut rows = stmt.query([])?;
    while let Some(row) = rows.next()? {
        let name: String = row.get(1)?;
        if name == column {
            return Ok(true);
        }
    }
    Ok(false)
}

fn migrate(conn: &mut Connection) -> Result<()> {
    let version: i64 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;

    if version < 1 {
        let has_book_order = has_column(conn, "books", "book_order")?;
        let has_legacy_type = has_column(conn, "books", "type")?;
        let has_testament = has_column(conn, "books", "testament")?;
        let has_ce_from_verse = has_column(conn, "commentary_entries", "from_verse")?;
        let has_ce_to_verse = has_column(conn, "commentary_entries", "to_verse")?;
        let has_cr_from_book = has_column(conn, "cross_references", "from_book_id")?;
        let has_notes_is_deleted = has_column(conn, "notes", "is_deleted")?;
        let has_notes_user_id = has_column(conn, "notes", "user_id")?;

        let tx = conn.transaction()?;

        if !has_book_order {
            tx.execute_batch(
                "ALTER TABLE books ADD COLUMN book_order INTEGER NOT NULL DEFAULT 0;",
            )?;
        }
        seed::backfill_book_orders(&tx)?;

        if !has_testament {
            tx.execute_batch(
                "ALTER TABLE books ADD COLUMN testament TEXT NOT NULL DEFAULT 'OT';",
            )?;
            if has_legacy_type {
                tx.execute_batch("UPDATE books SET testament = type WHERE type IS NOT NULL;")?;
            }
        }

        if !has_ce_from_verse {
            tx.execute_batch("ALTER TABLE commentary_entries ADD COLUMN from_verse INTEGER;")?;
        }
        if !has_ce_to_verse {
            tx.execute_batch("ALTER TABLE commentary_entries ADD COLUMN to_verse INTEGER;")?;
        }

        if !has_cr_from_book {
            tx.execute_batch(
                "ALTER TABLE cross_references ADD COLUMN from_book_id INTEGER NOT NULL DEFAULT 0;
                 ALTER TABLE cross_references ADD COLUMN from_chapter INTEGER NOT NULL DEFAULT 0;
                 ALTER TABLE cross_references ADD COLUMN from_verse INTEGER NOT NULL DEFAULT 0;
                 ALTER TABLE cross_references ADD COLUMN to_book_id INTEGER NOT NULL DEFAULT 0;
                 ALTER TABLE cross_references ADD COLUMN to_chapter INTEGER NOT NULL DEFAULT 0;
                 ALTER TABLE cross_references ADD COLUMN to_verse_start INTEGER NOT NULL DEFAULT 0;
                 ALTER TABLE cross_references ADD COLUMN to_verse_end INTEGER NOT NULL DEFAULT 0;
                 ALTER TABLE cross_references ADD COLUMN votes INTEGER NOT NULL DEFAULT 0;",
            )?;
        }

        if !has_notes_user_id {
            tx.execute_batch("ALTER TABLE notes ADD COLUMN user_id TEXT NOT NULL DEFAULT '';")?;
        }
        if !has_notes_is_deleted {
            tx.execute_batch("ALTER TABLE notes ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0;")?;
        }

        tx.execute_batch(&format!("PRAGMA user_version = {};", CURRENT_SCHEMA_VERSION))?;
        tx.commit()?;
    }

    Ok(())
}
