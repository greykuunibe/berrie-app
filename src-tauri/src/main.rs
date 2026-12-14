// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod db;
mod models;

use std::sync::{Arc, Mutex};
use db::Database;
use tauri::Manager;

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&app_data_dir)?;

            let db_path = app_data_dir.join("berrie.db");
            let conn = db::open(&db_path)?;

            app.manage(Database(Arc::new(Mutex::new(conn))));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::bible::get_books,
            commands::bible::get_chapters,
            commands::bible::get_verses,
            commands::bible::save_translation_metadata,
            commands::bible::save_chapters_batch,
            commands::bible::save_verses_batch,
            commands::bible::delete_translation_offline,
            commands::bible::full_text_search,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
