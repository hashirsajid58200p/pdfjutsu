use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use pdfjutsu_native::{
    list_recent_files, propose_safe_copy_path, read_pdf_file, record_recent_file,
    write_pdf_atomic, FontQuery, RecentFileEntry, SystemFontIndex,
};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::State;

pub struct NativeAppState {
    pub font_index: SystemFontIndex,
    pub initial_file_path: Mutex<Option<String>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemFontPayload {
    pub name: String,
    pub family: String,
    pub weight: u16,
    pub italic: bool,
    pub bytes_base64: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalPdfPayload {
    pub path: String,
    pub file_name: String,
    pub bytes_base64: String,
}

#[tauri::command]
pub fn list_system_fonts(state: State<'_, NativeAppState>) -> Vec<String> {
    state.font_index.list_families()
}

#[tauri::command]
pub fn find_system_font(
    state: State<'_, NativeAppState>,
    query: FontQuery,
) -> Option<SystemFontPayload> {
    let matched = state.font_index.find_font(&query)?;
    Some(SystemFontPayload {
        name: matched.name,
        family: matched.family,
        weight: matched.weight,
        italic: matched.italic,
        bytes_base64: BASE64.encode(&matched.bytes),
    })
}

#[tauri::command]
pub fn read_local_pdf(path: String) -> Result<LocalPdfPayload, String> {
    let p = PathBuf::from(&path);
    let bytes = read_pdf_file(&p).map_err(|e| e.to_string())?;
    let _ = record_recent_file(&p);
    let file_name = p
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("document.pdf")
        .to_string();
    Ok(LocalPdfPayload {
        path,
        file_name,
        bytes_base64: BASE64.encode(bytes),
    })
}

#[tauri::command]
pub fn save_local_pdf_atomic(
    path: String,
    bytes_base64: String,
    force_copy: bool,
) -> Result<String, String> {
    let raw = BASE64
        .decode(bytes_base64)
        .map_err(|e| format!("Invalid base64 PDF payload: {e}"))?;
    let original = PathBuf::from(&path);
    let target = if force_copy {
        propose_safe_copy_path(&original)
    } else {
        original
    };
    write_pdf_atomic(&target, &raw).map_err(|e| e.to_string())?;
    let _ = record_recent_file(&target);
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub fn take_initial_file_arg(state: State<'_, NativeAppState>) -> Option<String> {
    state.initial_file_path.lock().ok()?.take()
}

#[tauri::command]
pub fn get_recent_files() -> Vec<RecentFileEntry> {
    list_recent_files()
}
