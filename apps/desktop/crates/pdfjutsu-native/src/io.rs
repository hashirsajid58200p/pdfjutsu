use directories::ProjectDirs;
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use thiserror::Error;

#[derive(Debug, Error)]
pub enum NativeIoError {
    #[error("Invalid PDF path: {0}")]
    InvalidPath(String),
    #[error("PDF header validation failed: file does not start with %PDF-")]
    InvalidPdfHeader,
    #[error("I/O error: {0}")]
    Io(#[from] std::io::Error),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentFileEntry {
    pub path: String,
    pub file_name: String,
    pub opened_at_ms: u64,
}

pub fn validate_pdf_path(path: &Path) -> Result<PathBuf, NativeIoError> {
    if path.as_os_str().is_empty() {
        return Err(NativeIoError::InvalidPath("empty path".into()));
    }
    if !path.exists() {
        return Err(NativeIoError::InvalidPath(format!(
            "file does not exist: {}",
            path.display()
        )));
    }
    if path.is_dir() {
        return Err(NativeIoError::InvalidPath(format!(
            "path is a directory: {}",
            path.display()
        )));
    }
    Ok(path.to_path_buf())
}

pub fn read_pdf_file(path: &Path) -> Result<Vec<u8>, NativeIoError> {
    let valid = validate_pdf_path(path)?;
    let bytes = fs::read(valid)?;
    if bytes.len() < 5 || &bytes[..5] != b"%PDF-" {
        return Err(NativeIoError::InvalidPdfHeader);
    }
    Ok(bytes)
}

/// Writes PDF bytes atomically (`<dir>/.<name>.pdfjutsu.tmp` -> `sync_all` -> `rename`)
/// so crashes or disk errors never truncate or corrupt an existing PDF on disk.
pub fn write_pdf_atomic(target: &Path, bytes: &[u8]) -> Result<(), NativeIoError> {
    if bytes.len() < 5 || &bytes[..5] != b"%PDF-" {
        return Err(NativeIoError::InvalidPdfHeader);
    }
    let parent = target
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
        .ok_or_else(|| NativeIoError::InvalidPath("target has no parent directory".into()))?;
    if !parent.exists() {
        fs::create_dir_all(parent)?;
    }
    let file_name = target
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| NativeIoError::InvalidPath("invalid target filename".into()))?;
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let tmp_path = parent.join(format!(".{file_name}.{stamp}.pdfjutsu.tmp"));

    let write_res = (|| -> std::io::Result<()> {
        let mut f = File::create(&tmp_path)?;
        f.write_all(bytes)?;
        f.sync_all()?;
        Ok(())
    })();

    if let Err(err) = write_res {
        let _ = fs::remove_file(&tmp_path);
        return Err(NativeIoError::Io(err));
    }

    if let Err(err) = fs::rename(&tmp_path, target) {
        let _ = fs::remove_file(&tmp_path);
        return Err(NativeIoError::Io(err));
    }

    Ok(())
}

/// Proposes a non-overwriting edited copy path for digitally signed PDFs.
pub fn propose_safe_copy_path(original: &Path) -> PathBuf {
    let stem = original
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("document");
    let ext = original
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("pdf");
    let new_name = format!("{stem}-edited.{ext}");
    match original.parent() {
        Some(parent) if !parent.as_os_str().is_empty() => parent.join(new_name),
        _ => PathBuf::from(new_name),
    }
}

fn recent_files_store_path() -> Option<PathBuf> {
    let dirs = ProjectDirs::from("com", "pdfjutsu", "PDFJutsu")?;
    Some(dirs.data_local_dir().join("recent-files.json"))
}

pub fn list_recent_files() -> Vec<RecentFileEntry> {
    let Some(store) = recent_files_store_path() else {
        return Vec::new();
    };
    let Ok(raw) = fs::read_to_string(store) else {
        return Vec::new();
    };
    serde_json::from_str(&raw).unwrap_or_default()
}

pub fn record_recent_file(path: &Path) -> Result<(), NativeIoError> {
    let Some(store) = recent_files_store_path() else {
        return Ok(());
    };
    if let Some(parent) = store.parent() {
        fs::create_dir_all(parent)?;
    }
    let path_str = path.to_string_lossy().to_string();
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("document.pdf")
        .to_string();
    let now_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);

    let mut items = list_recent_files();
    items.retain(|e| e.path != path_str);
    items.insert(
        0,
        RecentFileEntry {
            path: path_str,
            file_name,
            opened_at_ms: now_ms,
        },
    );
    items.truncate(12);

    let json = serde_json::to_string_pretty(&items).unwrap_or_else(|_| "[]".into());
    fs::write(store, json)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn atomic_save_writes_exact_bytes_and_preserves_original_on_invalid_input() {
        let dir = std::env::temp_dir().join(format!(
            "pdfjutsu-io-test-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();
        let pdf_path = dir.join("sample.pdf");
        let original = b"%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n";
        write_pdf_atomic(&pdf_path, original).unwrap();
        assert_eq!(read_pdf_file(&pdf_path).unwrap(), original);

        // Invalid payload must fail and keep original intact!
        let bad = write_pdf_atomic(&pdf_path, b"NOT_A_PDF");
        assert!(matches!(bad, Err(NativeIoError::InvalidPdfHeader)));
        assert_eq!(read_pdf_file(&pdf_path).unwrap(), original);

        // Safe copy path check
        let copy = propose_safe_copy_path(&pdf_path);
        assert_eq!(copy.file_name().unwrap(), "sample-edited.pdf");

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn rejects_invalid_paths_cleanly() {
        assert!(validate_pdf_path(Path::new("")).is_err());
        assert!(validate_pdf_path(Path::new("/nonexistent/pdfjutsu/nope.pdf")).is_err());
        assert!(validate_pdf_path(&std::env::temp_dir()).is_err());
    }
}
