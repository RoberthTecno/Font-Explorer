//! Guardado de documentos exportados desde la hoja de prueba (.docx).
//! La ruta la elige la persona en el cuadro "Guardar como"; aun así se valida todo lo que llega.
use std::path::Path;

/// Tope de tamaño de un documento exportado.
const MAX_BYTES: usize = 50 * 1024 * 1024;

/// Devuelve un código estable (el frontend lo traduce: err.<codigo>).
pub fn write_document(path: &Path, data: &[u8]) -> Result<(), &'static str> {
    let is_docx = path.extension().map_or(false, |e| e.eq_ignore_ascii_case("docx"));
    if !path.is_absolute() || !is_docx {
        return Err("invalid_export_path");
    }
    if data.len() > MAX_BYTES {
        return Err("export_too_large");
    }
    // Un .docx es un ZIP: si no empieza como tal, no es lo que decimos que es.
    if !data.starts_with(b"PK") {
        return Err("invalid_export_path");
    }
    if !path.parent().map_or(false, |p| p.is_dir()) {
        return Err("invalid_export_path");
    }
    std::fs::write(path, data).map_err(|_| "write_failed")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dir(name: &str) -> std::path::PathBuf {
        let d = std::env::temp_dir().join(format!("fx_doc_{name}_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn writes_a_docx_and_rejects_everything_else() {
        let d = dir("ok");
        let zip = b"PK\x03\x04 pretend zip";
        let target = d.join("Test.DOCX");
        assert_eq!(write_document(&target, zip), Ok(()));
        assert_eq!(std::fs::read(&target).unwrap(), zip);

        assert_eq!(write_document(&d.join("evil.exe"), zip), Err("invalid_export_path"));
        assert_eq!(write_document(&d.join("noext"), zip), Err("invalid_export_path"));
        assert_eq!(write_document(Path::new("relative.docx"), zip), Err("invalid_export_path"));
        assert_eq!(write_document(&d.join("fake.docx"), b"not a zip"), Err("invalid_export_path"));
        assert_eq!(write_document(&d.join("missing").join("a.docx"), zip), Err("invalid_export_path"));
        assert!(!d.join("evil.exe").exists() && !d.join("fake.docx").exists());
    }

    #[test]
    fn rejects_oversized_data() {
        let d = dir("big");
        let mut big = vec![0u8; MAX_BYTES + 1];
        big[0] = b'P';
        big[1] = b'K';
        assert_eq!(write_document(&d.join("big.docx"), &big), Err("export_too_large"));
    }
}
