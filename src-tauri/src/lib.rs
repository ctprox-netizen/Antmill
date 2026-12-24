use std::io::Read;

/// Only installers published on the game's own GitHub releases may be fetched
const RELEASES: &str = "https://github.com/ctprox-netizen/Antmill/releases/download/";

/// Downloads the new installer, then hands over to it: a hidden shell waits for the game to close, installs silently
/// and opens the game again.
#[tauri::command]
fn install_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let portable = is_portable();
    let valid_asset = if portable {
        url.ends_with("/Isles_portable.exe") || url.ends_with("/isles.exe")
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
        .invoke_handler(tauri::generate_handler![install_update, is_portable])
        .run(tauri::generate_context!())
        .expect("error while running the game");
}
