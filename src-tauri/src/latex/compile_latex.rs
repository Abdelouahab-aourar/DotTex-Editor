use tauri::Emitter;
use tauri_plugin_shell::process::CommandEvent;
use tauri_plugin_shell::ShellExt;

#[tauri::command]
pub async fn compile_latex(app: tauri::AppHandle, tex_path: String) -> Result<(), String> {
    let tex = std::path::PathBuf::from(&tex_path);
    if !tex.is_file() {
        return Err(format!("TeX file not found: {}", tex_path));
    }
    let project_dir = tex
        .parent()
        .ok_or_else(|| "Invalid TeX path".to_string())?
        .to_path_buf();

    let (mut rx, _child) = app
        .shell()
        .sidecar("tectonic")
        .map_err(|e| e.to_string())?
        // Run from the project folder so relative `\input`, images and
        // bibliography paths resolve from the main document.
        .current_dir(project_dir)
        .args(["-X", "compile", &tex_path])
        .spawn()
        .map_err(|e| format!("Failed to run Tectonic: {}", e))?;

    tauri::async_runtime::spawn(async move {
        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stdout(line) => {
                    let log = String::from_utf8_lossy(&line).trim_end().to_string();
                    if !log.is_empty() {
                        app.emit("tectonic-log", log).ok();
                    }
                }
                CommandEvent::Stderr(line) => {
                    let log = String::from_utf8_lossy(&line).trim_end().to_string();
                    if !log.is_empty() {
                        app.emit("tectonic-error", log).ok();
                    }
                }
                CommandEvent::Terminated(status) => {
                    match status.code {
                        Some(0) => {
                            app.emit("tectonic-done", "PDF generated successfully!").ok();
                        }
                        Some(code) => {
                            app.emit(
                                "tectonic-done-error",
                                format!("Tectonic exited with code {}", code),
                            )
                            .ok();
                        }
                        None => {
                            app.emit("tectonic-done-error", "Tectonic process was terminated")
                                .ok();
                        }
                    }
                    break;
                }
                _ => {}
            }
        }
    });
    Ok(())
}
