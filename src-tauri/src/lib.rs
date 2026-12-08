mod db;
use db::{add_to_history, get_history, init_db};
mod latex;
use latex::compile_latex;

/// Grants the webview access to a project folder that was opened in a
/// previous session. The dialog plugin only extends the fs scope for folders
/// picked during the current session, so paths restored from history need to
/// be re-allowed explicitly.
#[tauri::command]
fn grant_project_scope(app: tauri::AppHandle, path: String) -> Result<(), String> {
    use tauri_plugin_fs::FsExt;
    app.fs_scope()
        .allow_directory(&path, true)
        .map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|_app| {
            // The history database is a convenience feature; a broken database
            // should not stop the editor from starting.
            if let Err(error) = init_db() {
                eprintln!("Failed to initialize the history database: {error}");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            compile_latex,
            add_to_history,
            get_history,
            grant_project_scope
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
