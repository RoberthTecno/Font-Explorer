
//! Instalación de fuentes para el usuario actual en Linux.
//! No requiere permisos de administrador.
//!
//! Las fuentes se copian a:
//! $XDG_DATA_HOME/fonts/
//! o, por defecto:
//! ~/.local/share/fonts/

use std::path::{Path, PathBuf};
use std::process::Command;

/// Obtiene la carpeta de fuentes del usuario actual.
pub fn user_fonts_dir() -> Option<PathBuf> {
    let home = std::env::var_os("HOME").map(PathBuf::from)?;

    let data_home = std::env::var_os("XDG_DATA_HOME")
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .unwrap_or_else(|| home.join(".local").join("share"));

    Some(data_home.join("fonts"))
}

/// Actualiza la caché de fuentes de Linux después de copiar una fuente.
pub fn register_user_font(dest: &Path, _value_name: &str) -> Result<(), String> {
    let fonts_dir = dest
        .parent()
        .ok_or_else(|| "Could not determine the fonts directory".to_string())?;

    let output = Command::new("fc-cache")
        .arg("-f")
        .arg(fonts_dir)
        .output()
        .map_err(|e| {
            format!("Could not execute fc-cache. Make sure fontconfig is installed: {e}")
        })?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);

        return Err(format!(
            "Could not refresh the Linux font cache: {}",
            stderr.trim()
        ));
    }

    Ok(())
}
