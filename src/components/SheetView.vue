<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { ChainedCommands } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/vue-3";
import Icon from "./Icon.vue";
import FontPicker from "./FontPicker.vue";
import { sheetExtensions } from "../sheet/extensions";
import { DEFAULT_FONT, DEFAULT_SIZE_PT, HEADING_PT, docToDocx, toHex6, toPoints, type PageSize } from "../sheet/docx";
import { quoteFamily, unquoteFamily } from "../sheet/fontValue";
import { saveDocx } from "../services/exportDoc";
import { useSheet } from "../composables/useSheet";
import { t, translateError } from "../i18n";

const { doc, pageSize, zoom, closeSheet } = useSheet();

const editor = useEditor({
  extensions: sheetExtensions(),
  content: doc.value ?? "<p></p>",
  autofocus: "end",
  editorProps: { attributes: { class: "sheet__editor", spellcheck: "false", role: "textbox", "aria-multiline": "true", "aria-label": t("sheet.editorAria") } },
  onUpdate: ({ editor: e }) => { doc.value = e.getJSON(); },
});

// La barra se actualiza con cada cambio del editor (selección, formato…), sin depender de la reactividad interna.
const tick = ref(0);
watch(editor, (e) => { e?.on("transaction", () => { tick.value++; }); }, { immediate: true });

const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];
const SPACINGS = [1, 1.15, 1.5, 2];
const ui = computed(() => {
  void tick.value;
  const e = editor.value;
  if (!e) return null;
  const ts = e.getAttributes("textStyle");
  const heading = [1, 2, 3].find((l) => e.isActive("heading", { level: l })) ?? 0;
  return {
    bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"),
    font: unquoteFamily(ts.fontFamily) || DEFAULT_FONT,
    size: Math.round((toPoints(ts.fontSize) ?? (heading ? HEADING_PT[heading] : DEFAULT_SIZE_PT)) * 10) / 10,
    color: `#${toHex6(ts.color) ?? "000000"}`,
    highlight: `#${toHex6(e.getAttributes("highlight").color) ?? "FFFF00"}`,
    heading,
    lineHeight: e.getAttributes("heading").lineHeight ?? e.getAttributes("paragraph").lineHeight ?? 1.15,
    align: (["left", "center", "right", "justify"] as const).find((a) => e.isActive({ textAlign: a })) ?? "left",
    bullet: e.isActive("bulletList"), ordered: e.isActive("orderedList"),
    canUndo: e.can().undo(), canRedo: e.can().redo(), empty: e.isEmpty,
  };
});

// Cada orden devuelve el foco al texto y respeta la selección actual.
const cmd = (fn: (c: ChainedCommands) => ChainedCommands) => { const e = editor.value; if (e) fn(e.chain().focus()).run(); };
const setFont = (name: string) => cmd((c) => c.setFontFamily(quoteFamily(name)));
// El campo de tamaño guarda su propio texto mientras se edita: si no, cada cambio del editor (p. ej. perder el foco)
// volvería a escribir el valor anterior justo antes de pulsar Enter.
const sizeInput = ref<HTMLInputElement | null>(null);
const sizeText = ref(String(DEFAULT_SIZE_PT));
watch(() => ui.value?.size, (s) => {
  if (s !== undefined && document.activeElement !== sizeInput.value) sizeText.value = String(s);
}, { immediate: true });
function onSize() {
  const v = Math.min(200, Math.max(6, Number(sizeText.value)));
  if (Number.isFinite(v)) cmd((c) => c.setFontSize(`${v}pt`));
}
const syncSize = () => { sizeText.value = String(ui.value?.size ?? DEFAULT_SIZE_PT); };
/** A+ / A−: salta al siguiente (o anterior) tamaño habitual, como en Word. */
function bump(dir: 1 | -1) {
  const cur = ui.value?.size ?? DEFAULT_SIZE_PT;
  const next = dir > 0 ? SIZES.find((s) => s > cur) : [...SIZES].reverse().find((s) => s < cur);
  const v = next ?? (dir > 0 ? 200 : 6);
  cmd((c) => c.setFontSize(`${v}pt`));
}
const onColor = (ev: Event) => cmd((c) => c.setColor((ev.target as HTMLInputElement).value));
const onHighlight = (ev: Event) => cmd((c) => c.setHighlight({ color: (ev.target as HTMLInputElement).value }));
function onBlockStyle(ev: Event) {
  const level = Number((ev.target as HTMLSelectElement).value);
  cmd((c) => (level ? c.setHeading({ level: level as 1 | 2 | 3 }) : c.setParagraph()));
}
const onSpacing = (ev: Event) => cmd((c) => c.setLineSpacing(Number((ev.target as HTMLSelectElement).value)));
const align = (a: "left" | "center" | "right" | "justify") => cmd((c) => c.setTextAlign(a));

// ---- Página: se aplica también al imprimir (PDF)
const pageStyle = document.createElement("style");
pageStyle.id = "fx-sheet-page";
document.head.appendChild(pageStyle);
watch(pageSize, (p) => { pageStyle.textContent = `@page { size: ${p === "a4" ? "A4" : "Letter"}; margin: 1in; }`; }, { immediate: true });
onBeforeUnmount(() => pageStyle.remove());

// ---- Exportar
const status = ref<{ kind: "ok" | "error" | "info"; text: string } | null>(null);
let statusTimer: ReturnType<typeof setTimeout> | undefined;
function say(kind: "ok" | "error" | "info", text: string) {
  status.value = { kind, text };
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.value = null; }, 9000);
}
async function exportWord() {
  const e = editor.value;
  if (!e) return;
  try {
    const bytes = await docToDocx(e.getJSON(), pageSize.value);
    const path = await saveDocx(bytes, "Font test.docx");
    if (path) say("ok", t("sheet.exportedTo", { path }));
  } catch (err) {
    say("error", t("sheet.exportError", { detail: translateError(err) }));
  }
}
function exportPdf() {
  // El PDF sale de la impresión del propio navegador: conserva las fuentes tal como se ven.
  say("info", t("sheet.pdfHint"));
  setTimeout(() => window.print(), 60);
}

const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeSheet(); };
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
const focusEnd = () => editor.value?.chain().focus("end").run();
const setPage = (ev: Event) => { pageSize.value = (ev.target as HTMLSelectElement).value as PageSize; };
</script>

<template>
  <div class="sheetview" role="dialog" aria-modal="true" :aria-label="t('sheet.title')">
    <div class="sheetbar" role="toolbar" :aria-label="t('sheet.toolbarAria')">
      <strong class="sheetbar__title">{{ t("sheet.title") }}</strong>

      <FontPicker :model-value="ui?.font ?? ''" @select="setFont" />
      <input ref="sizeInput" v-model="sizeText" class="tb-size" type="number" min="6" max="200" step="1" :aria-label="t('sheet.size')" :title="t('sheet.size')"
        @change="onSize" @keydown.enter.prevent="onSize" @blur="syncSize" />

      <button class="tbtn" :title="t('sheet.sizeDown')" :aria-label="t('sheet.sizeDown')" @mousedown.prevent @click="bump(-1)"><span class="tbtn__small">A−</span></button>
      <button class="tbtn" :title="t('sheet.sizeUp')" :aria-label="t('sheet.sizeUp')" @mousedown.prevent @click="bump(1)"><span class="tbtn__a">A+</span></button>

      <span class="tb-sep" />
      <button class="tbtn" :class="{ on: ui?.bold }" :aria-pressed="!!ui?.bold" :title="t('sheet.bold')" :aria-label="t('sheet.bold')" @mousedown.prevent @click="cmd((c) => c.toggleBold())"><b>B</b></button>
      <button class="tbtn" :class="{ on: ui?.italic }" :aria-pressed="!!ui?.italic" :title="t('sheet.italic')" :aria-label="t('sheet.italic')" @mousedown.prevent @click="cmd((c) => c.toggleItalic())"><i>I</i></button>
      <button class="tbtn" :class="{ on: ui?.underline }" :aria-pressed="!!ui?.underline" :title="t('sheet.underline')" :aria-label="t('sheet.underline')" @mousedown.prevent @click="cmd((c) => c.toggleUnderline())"><u>U</u></button>
      <button class="tbtn" :class="{ on: ui?.strike }" :aria-pressed="!!ui?.strike" :title="t('sheet.strike')" :aria-label="t('sheet.strike')" @mousedown.prevent @click="cmd((c) => c.toggleStrike())"><s>S</s></button>

      <label class="tbtn tbtn--color" :title="t('sheet.color')">
        <span class="tbtn__a" aria-hidden="true">A</span><span class="tbtn__bar" :style="{ background: ui?.color }" />
        <input class="sr-only" type="color" :value="ui?.color" :aria-label="t('sheet.color')" @input="onColor" />
      </label>
      <label class="tbtn tbtn--color" :title="t('sheet.highlight')">
        <Icon name="highlighter" :size="16" /><span class="tbtn__bar" :style="{ background: ui?.highlight }" />
        <input class="sr-only" type="color" :value="ui?.highlight" :aria-label="t('sheet.highlight')" @input="onHighlight" />
      </label>
      <button class="tbtn" :title="t('sheet.noHighlight')" :aria-label="t('sheet.noHighlight')" @mousedown.prevent @click="cmd((c) => c.unsetHighlight())"><s class="tbtn__small">ab</s></button>
      <button class="tbtn" :title="t('sheet.clearFormat')" :aria-label="t('sheet.clearFormat')" @mousedown.prevent @click="cmd((c) => c.unsetAllMarks())">T<sub>x</sub></button>

      <span class="tb-sep" />
      <select class="tb-select" :value="ui?.heading ?? 0" :aria-label="t('sheet.blockStyle')" :title="t('sheet.blockStyle')" @change="onBlockStyle">
        <option :value="0">{{ t("sheet.style.normal") }}</option>
        <option :value="1">{{ t("sheet.style.h1") }}</option>
        <option :value="2">{{ t("sheet.style.h2") }}</option>
        <option :value="3">{{ t("sheet.style.h3") }}</option>
      </select>
      <button v-for="a in (['left', 'center', 'right', 'justify'] as const)" :key="a" class="tbtn" :class="{ on: ui?.align === a }" :aria-pressed="ui?.align === a"
        :title="t(`sheet.align.${a}`)" :aria-label="t(`sheet.align.${a}`)" @mousedown.prevent @click="align(a)">
        <Icon :name="a === 'left' ? 'alignLeft' : a === 'center' ? 'alignCenter' : a === 'right' ? 'alignRight' : 'alignJustify'" :size="16" />
      </button>
      <button class="tbtn" :class="{ on: ui?.bullet }" :aria-pressed="!!ui?.bullet" :title="t('sheet.list.bullet')" :aria-label="t('sheet.list.bullet')" @mousedown.prevent @click="cmd((c) => c.toggleBulletList())"><Icon name="listBullet" :size="16" /></button>
      <button class="tbtn" :class="{ on: ui?.ordered }" :aria-pressed="!!ui?.ordered" :title="t('sheet.list.ordered')" :aria-label="t('sheet.list.ordered')" @mousedown.prevent @click="cmd((c) => c.toggleOrderedList())"><Icon name="listOrdered" :size="16" /></button>
      <select class="tb-select tb-select--narrow" :value="ui?.lineHeight" :aria-label="t('sheet.spacing')" :title="t('sheet.spacing')" @change="onSpacing">
        <option v-for="s in SPACINGS" :key="s" :value="s">{{ s }}</option>
      </select>

      <span class="tb-sep" />
      <button class="tbtn" :disabled="!ui?.canUndo" :title="t('sheet.undo')" :aria-label="t('sheet.undo')" @mousedown.prevent @click="cmd((c) => c.undo())"><Icon name="undo" :size="16" /></button>
      <button class="tbtn" :disabled="!ui?.canRedo" :title="t('sheet.redo')" :aria-label="t('sheet.redo')" @mousedown.prevent @click="cmd((c) => c.redo())"><Icon name="redo" :size="16" /></button>

      <div class="sheetbar__actions">
      <select class="tb-select tb-select--narrow" :value="pageSize" :aria-label="t('sheet.page')" :title="t('sheet.page')" @change="setPage">
        <option value="letter">{{ t("sheet.page.letter") }}</option>
        <option value="a4">{{ t("sheet.page.a4") }}</option>
      </select>
      <select v-model.number="zoom" class="tb-select tb-select--narrow" :aria-label="t('sheet.zoom')" :title="t('sheet.zoom')">
        <option v-for="z in [50, 75, 100, 125, 150, 200]" :key="z" :value="z">{{ z }}%</option>
      </select>
      <button class="btn" :title="t('sheet.exportWordHint')" @click="exportWord">{{ t("sheet.exportWord") }}</button>
      <button class="btn" :title="t('sheet.exportPdfHint')" @click="exportPdf">{{ t("sheet.exportPdf") }}</button>
      <button class="btn" @click="cmd((c) => c.clearContent(true))">{{ t("sheet.clear") }}</button>
      <button class="btn btn--primary" @click="closeSheet">{{ t("sheet.close") }}</button>
      </div>
    </div>

    <div v-if="status" class="sheetstatus" :class="`sheetstatus--${status.kind}`" role="status">{{ status.text }}</div>

    <div class="sheetscroll" @click.self="focusEnd">
      <div class="sheetpage" :class="{ 'sheetpage--a4': pageSize === 'a4' }" :style="{ '--sheet-zoom': zoom / 100 }" @click.self="focusEnd">
        <div v-if="ui?.empty" class="sheet__hint">{{ t("sheet.placeholder") }}</div>
        <EditorContent :editor="editor" />
      </div>
      <p class="sheetfoot">{{ t("sheet.fontsNote") }}</p>
    </div>
  </div>
</template>
