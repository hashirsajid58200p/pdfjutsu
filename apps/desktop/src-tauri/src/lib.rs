mod commands;

use commands::NativeAppState;
use pdfjutsu_native::SystemFontIndex;
use std::path::Path;
use std::sync::Mutex;
use tauri::menu::{MenuBuilder, SubmenuBuilder};
use tauri::Emitter;

fn extract_cli_pdf_arg() -> Option<String> {
    std::env::args().skip(1).find(|arg| {
        let p = Path::new(arg);
        p.exists()
            && p.extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("pdf"))
                .unwrap_or(false)
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_file = extract_cli_pdf_arg();
    let state = NativeAppState {
        font_index: SystemFontIndex::load_system(),
        initial_file_path: Mutex::new(initial_file),
    };

    let app = tauri::Builder::default()
        .manage(state)
        .setup(|app| {
            let file_menu = SubmenuBuilder::new(app, "File")
                .text("open-pdf", "Open PDF...")
                .text("save-pdf", "Save PDF")
                .separator()
                .quit()
                .build()?;
            let edit_menu = SubmenuBuilder::new(app, "Edit")
                .undo()
                .redo()
                .separator()
                .cut()
                .copy()
                .paste()
                .select_all()
                .build()?;
            let view_menu = SubmenuBuilder::new(app, "View")
                .text("toggle-diff", "Before / After Diff")
                .text("toggle-theme", "Toggle Light / Dark Mode")
                .build()?;
            let menu = MenuBuilder::new(app)
                .items(&[&file_menu, &edit_menu, &view_menu])
                .build()?;
            app.set_menu(menu)?;
            Ok(())
        })
        .on_menu_event(|app, event| {
            let id = event.id().0.as_str();
            if matches!(id, "open-pdf" | "save-pdf" | "toggle-diff" | "toggle-theme") {
                let _ = app.emit("pdfjutsu://menu-action", id);
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_system_fonts,
            commands::find_system_font,
            commands::read_local_pdf,
            commands::save_local_pdf_atomic,
            commands::take_initial_file_arg,
            commands::get_recent_files,
        ])
        .build(tauri::generate_context!())
        .expect("error while building PDFJutsu desktop application");

    app.run(|app_handle, event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = event {
            if let Some(first) = urls.first() {
                if let Ok(path) = first.to_file_path() {
                    let _ = app_handle.emit("pdfjutsu://open-file", path.to_string_lossy().to_string());
                }
            }
        }
        #[cfg(not(target_os = "macos"))]
        let _ = (app_handle, event);
    });
}
