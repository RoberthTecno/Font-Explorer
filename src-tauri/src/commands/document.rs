use crate::document_file;
use std::path::PathBuf;

/// Guarda el .docx generado por la hoja de prueba en la ruta elegida en "Guardar como".
/// Es `async` para no bloquear la ventana mientras se escribe el archivo.
#[tauri::command]
pub async fn save_document(path: String, data: Vec<u8>) -> Result<(), String> {
    let result = tauri::async_runtime::spawn_blocking(move || {
        document_file::write_document(&PathBuf::from(path), &data).map_err(|code| code.to_string())
    })
    .await
    .map_err(|e| e.to_string())?;
    result
}
