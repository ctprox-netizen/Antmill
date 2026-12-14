use std::io::Read;

/// Only installers published on the game's own GitHub releases may be fetched
const RELEASES: &str = "https://github.com/ctprox-netizen/Antmill/releases/download/";

/// Downloads the new installer, then hands over to it: a hidden shell waits for the game to close, installs silently
/// and opens the game again.
#[tauri::command]
fn install_update(app: tauri::AppHandle, url: String) -> Result<(), String> {
    if !url.starts_with(RELEASES) || !url.ends_with("-setup.exe") {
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
    let setup = std::env::temp_dir().join("isles-update-setup.exe");
    std::fs::write(&setup, &body).map_err(|e| e.to_string())?;
    let game = std::env::current_exe().map_err(|e| e.to_string())?;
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![install_update])
        .run(tauri::generate_context!())
        .expect("error while running the game");
}
