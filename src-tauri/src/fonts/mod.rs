//! Descubrimiento y lectura de fuentes instaladas. No depende de Tauri.
pub mod charsets;
pub mod discover;
pub mod metadata;
pub mod scanner;
pub mod transfer;
pub mod types;
pub mod winfonts;

#[cfg(target_os = "linux")]
pub mod linuxfonts;
