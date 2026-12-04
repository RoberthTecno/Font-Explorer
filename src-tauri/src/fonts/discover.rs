//! Descubre archivos de fuentes instaladas:
//! - Windows: registro + carpetas estándar.
//! - Linux: carpetas de fuentes del sistema y del usuario.
//! Solo devuelve rutas; no lee ni modifica ningún archivo de fuente.

use super::types::{Candidate, Source};
use std::collections::HashSet;
use std::path::{Path, PathBuf};

/// Formatos que se analizan.
pub const SUPPORTED_EXTENSIONS: [&str; 4] = ["ttf", "otf", "ttc", "otc"];

pub fn extension_lower(path: &Path) -> Option<String> {
    path.extension().map(|e| e.to_string_lossy().to_lowercase())
}

pub fn is_supported(path: &Path) -> bool {
    extension_lower(path).map_or(false, |e| SUPPORTED_EXTENSIONS.contains(&e.as_str()))
}

/// Los valores del registro pueden ser rutas absolutas o nombres relativos.
pub fn resolve_registry_path(data: &str, fonts_dir: &Path) -> PathBuf {
    let p = PathBuf::from(data.trim());

    if p.is_absolute() {
        p
    } else {
        fonts_dir.join(p)
    }
}

/// Clave de deduplicación: ruta real si existe.
pub fn dedup_key(path: &Path) -> String {
    let real = std::fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());

    let s = real.to_string_lossy().to_string();
    let s = s.strip_prefix(r"\\?\").unwrap_or(&s).to_string();

    if cfg!(windows) {
        s.to_lowercase()
    } else {
        s
    }
}

/// Elimina candidatos repetidos conservando el primero.
pub fn dedupe(candidates: Vec<Candidate>) -> Vec<Candidate> {
    let mut seen = HashSet::new();

    candidates
        .into_iter()
        .filter(|c| seen.insert(dedup_key(&c.path)))
        .collect()
}

/// Lee los archivos directamente contenidos en una carpeta.
fn list_dir(dir: &Path, source: Source) -> Vec<Candidate> {
    let Ok(rd) = std::fs::read_dir(dir) else {
        return Vec::new();
    };

    rd.filter_map(|e| e.ok())
        .map(|e| e.path())
        .filter(|p| p.is_file())
        .map(|path| Candidate { path, source })
        .collect()
}

// ============================================================
// WINDOWS
// ============================================================

#[cfg(windows)]
fn registry_values(source: Source) -> Vec<String> {
    use winreg::{enums::*, RegKey};

    let hive = match source {
        Source::System => RegKey::predef(HKEY_LOCAL_MACHINE),
        Source::User => RegKey::predef(HKEY_CURRENT_USER),
    };

    let Ok(key) = hive.open_subkey_with_flags(
        r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts",
        KEY_READ,
    ) else {
        return Vec::new();
    };

    let names: Vec<String> = key
        .enum_values()
        .filter_map(|r| r.ok())
        .map(|(n, _)| n)
        .collect();

    names
        .iter()
        .filter_map(|n| key.get_value::<String, _>(n).ok())
        .collect()
}

#[cfg(windows)]
pub fn discover_installed() -> Vec<Candidate> {
    let fonts_dir = std::env::var_os("WINDIR")
        .or_else(|| std::env::var_os("SystemRoot"))
        .map(|w| PathBuf::from(w).join("Fonts"));

    let user_dir = std::env::var_os("LOCALAPPDATA").map(|l| {
        PathBuf::from(l)
            .join("Microsoft")
            .join("Windows")
            .join("Fonts")
    });

    let mut out = Vec::new();

    for source in [Source::System, Source::User] {
        for value in registry_values(source) {
            let base = fonts_dir.clone().unwrap_or_default();

            out.push(Candidate {
                path: resolve_registry_path(&value, &base),
                source,
            });
        }
    }

    if let Some(d) = &fonts_dir {
        out.extend(list_dir(d, Source::System));
    }

    if let Some(d) = &user_dir {
        out.extend(list_dir(d, Source::User));
    }

    out
}

// ============================================================
// LINUX
// ============================================================

/// Busca fuentes recursivamente dentro de una carpeta.
///
/// No sigue enlaces simbólicos de directorios para evitar ciclos.
#[cfg(target_os = "linux")]
fn list_dir_recursive(dir: &Path, source: Source) -> Vec<Candidate> {
    let mut out = Vec::new();

    let Ok(entries) = std::fs::read_dir(dir) else {
        return out;
    };

    for entry in entries.flatten() {
        let path = entry.path();

        let Ok(file_type) = entry.file_type() else {
            continue;
        };

        if file_type.is_dir() {
            out.extend(list_dir_recursive(&path, source));
        } else if file_type.is_file() && is_supported(&path) {
            out.push(Candidate { path, source });
        }
    }

    out
}

/// Obtiene las carpetas de fuentes instaladas en Linux.
///
/// Sistema:
/// - /usr/share/fonts
/// - /usr/local/share/fonts
///
/// Usuario:
/// - $XDG_DATA_HOME/fonts
/// - ~/.local/share/fonts (por defecto)
/// - ~/.fonts (compatibilidad con instalaciones antiguas)
#[cfg(target_os = "linux")]
pub fn discover_installed() -> Vec<Candidate> {
    let mut out = Vec::new();

    // Fuentes instaladas para todo el sistema.
    for dir in [
        PathBuf::from("/usr/share/fonts"),
        PathBuf::from("/usr/local/share/fonts"),
    ] {
        out.extend(list_dir_recursive(&dir, Source::System));
    }

    // Fuentes del usuario actual.
    let home = std::env::var_os("HOME").map(PathBuf::from);

    if let Some(home) = home {
        let xdg_data_home = std::env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .filter(|p| p.is_absolute())
            .unwrap_or_else(|| home.join(".local").join("share"));

        let user_fonts_dir = xdg_data_home.join("fonts");

        out.extend(list_dir_recursive(&user_fonts_dir, Source::User));

        // Directorio antiguo, todavía utilizado por algunas aplicaciones.
        let legacy_fonts_dir = home.join(".fonts");

        out.extend(list_dir_recursive(&legacy_fonts_dir, Source::User));
    }

    dedupe(out)
}

// ============================================================
// OTROS SISTEMAS
// ============================================================

#[cfg(not(any(windows, target_os = "linux")))]
pub fn discover_installed() -> Vec<Candidate> {
    Vec::new()
}

// ============================================================
// TESTS
// ============================================================

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn relative_registry_values_resolve_against_fonts_dir() {
        let r = resolve_registry_path("arial.ttf", Path::new("/w/Fonts"));

        assert_eq!(r, PathBuf::from("/w/Fonts/arial.ttf"));

        let a = resolve_registry_path("/x/y.ttf", Path::new("/w/Fonts"));

        assert_eq!(a, PathBuf::from("/x/y.ttf"));
    }

    #[test]
    fn supported_formats() {
        assert!(is_supported(Path::new("A.TTF")));
        assert!(is_supported(Path::new("a.otc")));
        assert!(!is_supported(Path::new("a.fon")));
        assert!(!is_supported(Path::new("noext")));
    }

    #[test]
    fn dedupe_keeps_first_and_drops_repeats() {
        let c = |p: &str, s| Candidate {
            path: PathBuf::from(p),
            source: s,
        };

        let v = dedupe(vec![
            c("/nope/a.ttf", Source::System),
            c("/nope/a.ttf", Source::User),
            c("/nope/b.ttf", Source::User),
        ]);

        assert_eq!(v.len(), 2);
        assert_eq!(v[0].source, Source::System);
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn linux_recursive_discovery_finds_nested_fonts() {
        let root =
            std::env::temp_dir().join(format!("fontexplorer_discover_{}", std::process::id()));

        let nested = root.join("truetype").join("test");

        std::fs::create_dir_all(&nested).unwrap();

        let font = nested.join("example.ttf");
        let unsupported = nested.join("readme.txt");

        std::fs::write(&font, b"test").unwrap();
        std::fs::write(&unsupported, b"test").unwrap();

        let found = list_dir_recursive(&root, Source::User);

        assert_eq!(found.len(), 1);
        assert_eq!(found[0].path, font);
        assert_eq!(found[0].source, Source::User);

        std::fs::remove_dir_all(root).unwrap();
    }
}
