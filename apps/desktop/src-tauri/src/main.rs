#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Linux X11 + Wayland WebKitGTK hardening (lesson from SOPRecorder):
    // Avoid WebKitGTK DMABUF compositing glitches on mixed Wayland/Nvidia drivers.
    #[cfg(target_os = "linux")]
    {
        if std::env::var_os("WEBKIT_DISABLE_DMABUF_RENDERER").is_none() {
            // SAFETY: executed single-threaded at process startup before initializing GTK/Tauri.
            unsafe {
                std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
            }
        }
    }

    pdfjutsu_desktop_lib::run();
}
