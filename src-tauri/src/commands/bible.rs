use std::sync::Arc;
use rusqlite::params;
use tauri::State;

use crate::db::Database;
use crate::models::{Book, Chapter, LocalSearchResult, Translation, Verse};

/// Escapes user text for safe FTS5 phrase/token matching.
fn build_fts_query(raw: &str) -> String {
    raw.split_whitespace()
        .filter(|w| !w.is_empty())
        .map(|w| format!("\"{}\"", w.replace('"', "\"\"")))
        .collect::<Vec<_>>()
        .join(" ")
}

#[tauri::command]
pub async fn get_books(db: State<'_, Database>) -> Result<Vec<Book>, String> {
    let conn_arc = Arc::clone(&db.0);
    tauri::async_runtime::spawn_blocking(move || {
        let conn = conn_arc.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, name, abbreviation, category, testament, history, chapter_count, book_order
                 FROM books ORDER BY book_order",
            )
            .map_err(|e| e.to_string())?;

        let books = stmt
            .query_map([], |row| {
                Ok(Book {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    abbreviation: row.get(2)?,
                    category: row.get(3)?,
                    testament: row.get(4)?,
                    history: row.get(5)?,
                    chapter_count: row.get(6)?,
                    book_order: row.get(7)?,
                })
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        Ok(books)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn get_chapters(db: State<'_, Database>, book_id: i64) -> Result<Vec<Chapter>, String> {
    let conn_arc = Arc::clone(&db.0);
    tauri::async_runtime::spawn_blocking(move || {
        let conn = conn_arc.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, book_id, number
                 FROM chapters WHERE book_id = ?1 ORDER BY number",
            )
            .map_err(|e| e.to_string())?;

        let chapters = stmt
            .query_map(params![book_id], |row| {
                Ok(Chapter {
                    id: row.get(0)?,
                    book_id: row.get(1)?,
                    number: row.get(2)?,
                })
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        Ok(chapters)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn get_verses(
    db: State<'_, Database>,
    chapter_id: i64,
    translation_id: i64,
) -> Result<Vec<Verse>, String> {
    let conn_arc = Arc::clone(&db.0);
    tauri::async_runtime::spawn_blocking(move || {
        let conn = conn_arc.lock().map_err(|e| e.to_string())?;
        let mut stmt = conn
            .prepare(
                "SELECT id, chapter_id, translation_id, number, text
                 FROM verses
                 WHERE chapter_id = ?1 AND translation_id = ?2
                 ORDER BY number",
            )
            .map_err(|e| e.to_string())?;

        let verses = stmt
            .query_map(params![chapter_id, translation_id], |row| {
                Ok(Verse {
                    id: row.get(0)?,
                    chapter_id: row.get(1)?,
                    translation_id: row.get(2)?,
                    number: row.get(3)?,
                    text: row.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        Ok(verses)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_translation_metadata(
    db: State<'_, Database>,
    translation: Translation,
    books: Vec<Book>,
) -> Result<(), String> {
    let conn_arc = Arc::clone(&db.0);
    tauri::async_runtime::spawn_blocking(move || {
        let mut conn = conn_arc.lock().map_err(|e| e.to_string())?;
        let tx = conn.transaction().map_err(|e| e.to_string())?;

        tx.execute(
            "INSERT INTO translations (id, abbreviation, title, language, license, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET
               abbreviation = excluded.abbreviation,
               title = excluded.title,
               language = excluded.language,
               license = excluded.license",
            params![
                translation.id,
                translation.abbreviation,
                translation.title,
                translation.language,
                translation.license,
                translation.created_at,
            ],
        )
        .map_err(|e| e.to_string())?;

        {
            let mut stmt = tx
                .prepare(
                    "INSERT INTO books (id, name, abbreviation, category, testament, history, chapter_count, book_order)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
                     ON CONFLICT(name) DO UPDATE SET
                       abbreviation = excluded.abbreviation,
                       category = excluded.category,
                       testament = excluded.testament,
                       history = excluded.history,
                       chapter_count = excluded.chapter_count,
                       book_order = excluded.book_order",
                )
                .map_err(|e| e.to_string())?;

            for b in books {
                stmt.execute(params![
                    b.id,
                    b.name,
                    b.abbreviation,
                    b.category,
                    b.testament,
                    b.history,
                    b.chapter_count,
                    b.book_order,
                ])
                .map_err(|e| e.to_string())?;
            }
        }

        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_chapters_batch(
    db: State<'_, Database>,
    chapters: Vec<Chapter>,
) -> Result<(), String> {
    if chapters.is_empty() {
        return Ok(());
    }
    let conn_arc = Arc::clone(&db.0);
    tauri::async_runtime::spawn_blocking(move || {
        let mut conn = conn_arc.lock().map_err(|e| e.to_string())?;
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        {
            let mut stmt = tx
                .prepare(
                    "INSERT INTO chapters (id, book_id, number)
                     VALUES (?1, ?2, ?3)
                     ON CONFLICT(id) DO UPDATE SET
                       book_id = excluded.book_id,
                       number = excluded.number",
                )
                .map_err(|e| e.to_string())?;

            for ch in chapters {
                let _ = stmt.execute(params![ch.id, ch.book_id, ch.number]);
            }
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_verses_batch(
    db: State<'_, Database>,
    verses: Vec<Verse>,
) -> Result<(), String> {
    if verses.is_empty() {
        return Ok(());
    }
    let conn_arc = Arc::clone(&db.0);
    tauri::async_runtime::spawn_blocking(move || {
        let mut conn = conn_arc.lock().map_err(|e| e.to_string())?;
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        {
            let mut stmt = tx
                .prepare(
                    "INSERT INTO verses (id, chapter_id, translation_id, number, text)
                     VALUES (?1, ?2, ?3, ?4, ?5)
                     ON CONFLICT(chapter_id, translation_id, number) DO UPDATE SET
                       text = excluded.text",
                )
                .map_err(|e| e.to_string())?;

            for v in verses {
                let _ = stmt.execute(params![
                    v.id,
                    v.chapter_id,
                    v.translation_id,
                    v.number,
                    v.text,
                ]);
            }
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn delete_translation_offline(
    db: State<'_, Database>,
    translation_id: i64,
) -> Result<(), String> {
    let conn_arc = Arc::clone(&db.0);
    tauri::async_runtime::spawn_blocking(move || {
        let mut conn = conn_arc.lock().map_err(|e| e.to_string())?;
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        tx.execute(
            "DELETE FROM verses WHERE translation_id = ?1",
            params![translation_id],
        )
        .map_err(|e| e.to_string())?;
        tx.execute(
            "DELETE FROM translations WHERE id = ?1",
            params![translation_id],
        )
        .map_err(|e| e.to_string())?;
        tx.commit().map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn full_text_search(
    db: State<'_, Database>,
    query: String,
) -> Result<LocalSearchResult, String> {
    let fts_query = build_fts_query(&query);
    if fts_query.is_empty() {
        return Ok(LocalSearchResult {
            verses: vec![],
            note_ids: vec![],
        });
    }

    let conn_arc = Arc::clone(&db.0);
    tauri::async_runtime::spawn_blocking(move || {
        let conn = conn_arc.lock().map_err(|e| e.to_string())?;

        let mut verse_stmt = conn
            .prepare(
                "SELECT v.id, v.chapter_id, v.translation_id, v.number, v.text
                 FROM verses_fts
                 JOIN verses v ON v.id = verses_fts.rowid
                 WHERE verses_fts MATCH ?1
                 ORDER BY bm25(verses_fts)
                 LIMIT 30",
            )
            .map_err(|e| e.to_string())?;

        let verses = verse_stmt
            .query_map(params![&fts_query], |row| {
                Ok(Verse {
                    id: row.get(0)?,
                    chapter_id: row.get(1)?,
                    translation_id: row.get(2)?,
                    number: row.get(3)?,
                    text: row.get(4)?,
                })
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        let mut note_stmt = conn
            .prepare(
                "SELECT note_id
                 FROM notes_fts
                 WHERE notes_fts MATCH ?1
                 ORDER BY bm25(notes_fts)
                 LIMIT 20",
            )
            .map_err(|e| e.to_string())?;

        let note_ids = note_stmt
            .query_map(params![&fts_query], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        Ok(LocalSearchResult { verses, note_ids })
    })
    .await
    .map_err(|e| e.to_string())?
}
