use std::io::Read;

/// Only installers published on the game's own GitHub releases may be fetched
const RELEASES: &str = "https://github.com/ctprox-netizen/Antmill/releases/download/";

/// Downloads the new installer, then hands over to it: a hidden shell waits for the game to close, installs silently
/// and opens the game again.
#[tauri::command]
fn install_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let portable = is_portable();
    let valid_asset = if portable {
        url.ends_with("/Isles_portable.exe")
    } else {
        url.ends_with("-setup.exe")
    };
    if !url.starts_with(RELEASES) || !valid_asset {
        return Err("bad url".into());
    }
    let mut body = Vec::new();
    ureq::get(&url)
        .call()
        .map_err(|e| e.to_string())?
        .into_reader()
        .take(512 * 1024 * 1024)
        .read_to_end(&mut body)
        .map_err(|e| e.to_string())?;
    let game = std::env::current_exe().map_err(|e| e.to_string())?;
    if portable {
        // A running exe cannot be overwritten on Windows, but it can be renamed: the old one steps aside, the new one
        // takes its name and starts, and the next start clears the old one away
        let old = game.with_extension("old");
        let _ = std::fs::remove_file(&old);
        std::fs::rename(&game, &old).map_err(|e| e.to_string())?;
        if let Err(e) = std::fs::write(&game, &body) {
            let _ = std::fs::rename(&old, &game);
            return Err(e.to_string());
        }
        std::process::Command::new(&game).spawn().map_err(|e| e.to_string())?;
        app.exit(0);
        return Ok(());
    }
    let setup = std::env::temp_dir().join("isles-update-setup.exe");
    std::fs::write(&setup, &body).map_err(|e| e.to_string())?;
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const NO_WINDOW: u32 = 0x0800_0000;
        let script = format!(
            "timeout /t 2 /nobreak >nul & \"{}\" /S & start \"\" \"{}\"",
            setup.display(),
            game.display()
        );
        std::process::Command::new("cmd")
            .arg("/C")
            .raw_arg(script)
            .creation_flags(NO_WINDOW)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(windows))]
    let _ = game;
    app.exit(0);
    Ok(())
}

/// The installer leaves an uninstaller beside the game; the single-file (portable) game stands alone
#[tauri::command]
fn is_portable() -> bool {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| !d.join("uninstall.exe").exists()))
        .unwrap_or(false)
}

/// 0.244.3 저장 파일: the save kept as a real file in Documents\ISLES (Steam Cloud can carry that folder), beside the
/// webview's own storage. Only plain .json names inside that folder are ever touched.
fn save_dir(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    use tauri::Manager;
    let base = app
        .path()
        .document_dir()
        .or_else(|_| app.path().app_data_dir())
        .map_err(|e| e.to_string())?;
    let dir = base.join("ISLES");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir)
}

fn save_name_ok(name: &str) -> bool {
    !name.is_empty()
        && name.len() < 80
        && name.ends_with(".json")
        && !name.contains("..")
        && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_' || c == '.')
}

/// Writes whole or not at all: into a temporary file first, the old file kept as .bak, then put in its place.
#[tauri::command]
fn save_put(app: tauri::AppHandle, name: String, data: String) -> Result<String, String> {
    if !save_name_ok(&name) {
        return Err("bad name".into());
    }
    let dir = save_dir(&app)?;
    let path = dir.join(&name);
    let tmp = dir.join(format!("{name}.tmp"));
    std::fs::write(&tmp, data.as_bytes()).map_err(|e| e.to_string())?;
    if path.exists() {
        let _ = std::fs::copy(&path, dir.join(format!("{name}.bak")));
    }
    std::fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(path.display().to_string())
}

/// The file, or its .bak when the file itself is missing or empty.
#[tauri::command]
fn save_get(app: tauri::AppHandle, name: String) -> Result<Option<String>, String> {
    if !save_name_ok(&name) {
        return Err("bad name".into());
    }
    let dir = save_dir(&app)?;
    for path in [dir.join(&name), dir.join(format!("{name}.bak"))] {
        if let Ok(text) = std::fs::read_to_string(&path) {
            if !text.trim().is_empty() {
                return Ok(Some(text));
            }
        }
    }
    Ok(None)
}

/// The save the 개편 시험판 left in its own folder (Documents\\ISLES_next), only ever read.
#[tauri::command]
fn trial_save_get(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let dir = match save_dir(&app)?.parent() {
        Some(base) => base.join("ISLES_next"),
        None => return Ok(None),
    };
    for path in [dir.join("save.json"), dir.join("save.json.bak")] {
        if let Ok(text) = std::fs::read_to_string(&path) {
            if !text.trim().is_empty() {
                return Ok(Some(text));
            }
        }
    }
    Ok(None)
}

/// Opens the save folder in Explorer; returns where it is.
#[tauri::command]
fn open_save_folder(app: tauri::AppHandle) -> Result<String, String> {
    let dir = save_dir(&app)?;
    #[cfg(windows)]
    {
        let _ = std::process::Command::new("explorer").arg(&dir).spawn();
    }
    Ok(dir.display().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    if let Ok(game) = std::env::current_exe() {
        let _ = std::fs::remove_file(game.with_extension("old"));
    }
    tauri::Builder::default()
        .setup(|app| {
            // the window opens hidden so the page can size it as last chosen first (no full screen flashing to a
            // window); should the page never show it, it is shown anyway after a few seconds
            use tauri::Manager;
            if let Some(w) = app.get_webview_window("main") {
                // always open on the primary monitor, whichever screen the launcher was clicked on: the page then sizes,
                // centres or makes it full screen there (its current monitor)
                if let Ok(Some(m)) = w.primary_monitor() {
                    let p = m.position();
                    let _ = w.set_position(tauri::PhysicalPosition::new(p.x + 40, p.y + 40));
                }
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(4));
                    if !w.is_visible().unwrap_or(true) {
                        let _ = w.maximize();
                        let _ = w.show();
                    }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![install_update, is_portable, save_put, save_get, trial_save_get, open_save_folder])
        .run(tauri::generate_context!())
        .expect("error while running the game");
}
