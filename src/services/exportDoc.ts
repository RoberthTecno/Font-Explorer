import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "./fontService";

/**
 * Guarda un .docx. En la app de escritorio abre "Guardar como" y escribe el archivo desde Rust;
 * en un navegador normal (desarrollo) usa una descarga común. Devuelve la ruta, o null si se canceló.
 */
export async function saveDocx(bytes: Uint8Array, suggestedName: string): Promise<string | null> {
  if (isTauri) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const path = await save({ defaultPath: suggestedName, filters: [{ name: "Word", extensions: ["docx"] }] });
    if (!path) return null;
    await invoke("save_document", { path, data: Array.from(bytes) });
    return path;
  }
  const type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = suggestedName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return suggestedName;
}
