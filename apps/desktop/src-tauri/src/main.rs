#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Allow native GPU hardware compositing by default for smooth 60fps PDF scrolling/zooming.
    // Users on legacy Linux GPU drivers can opt into `WEBKIT_DISABLE_DMABUF_RENDERER=1` via env.
    pdfjutsu_desktop_lib::run();
}
