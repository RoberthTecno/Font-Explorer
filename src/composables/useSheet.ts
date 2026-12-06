import { ref } from "vue";
import type { JSONContent } from "@tiptap/core";
import type { PageSize } from "../sheet/docx";

// Estado de la hoja de prueba. El documento vive SOLO en memoria: sobrevive mientras la app está
// abierta (cerrar la hoja no lo pierde), pero no se guarda en disco.
const open = ref(false);
const doc = ref<JSONContent | null>(null);
const pageSize = ref<PageSize>("letter");
const zoom = ref(100);

export function useSheet() {
  return {
    open, doc, pageSize, zoom,
    openSheet: () => { open.value = true; },
    closeSheet: () => { open.value = false; },
  };
}
