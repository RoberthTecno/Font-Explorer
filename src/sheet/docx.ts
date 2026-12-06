// Convierte el documento de la hoja (JSON de ProseMirror) a un archivo Word (.docx).
// Cada fragmento de texto conserva su fuente, tamaño, color, resaltado y formato.
import type { JSONContent } from "@tiptap/core";
import { unquoteFamily } from "./fontValue";

export type PageSize = "letter" | "a4";
/** Valores por defecto de la hoja; el editor y el .docx usan los mismos para verse igual. */
export const DEFAULT_FONT = "Segoe UI";
export const DEFAULT_SIZE_PT = 11;
export const HEADING_PT: Record<number, number> = { 1: 24, 2: 18, 3: 14 };
const PAGE_TWIPS: Record<PageSize, { width: number; height: number }> = {
  letter: { width: 12240, height: 15840 },
  a4: { width: 11906, height: 16838 },
};
// Espaciado antes/después (twips = 1/20 pt), el mismo que aplica el CSS de la hoja.
const HEADING_SPACING: Record<number, [number, number]> = { 1: [240, 120], 2: [200, 80], 3: [160, 80] };
const PARAGRAPH_AFTER = 160;
const LIST_AFTER = 80;
const DEFAULT_LINE = 276; // interlineado 1,15

/** "#rgb", "#rrggbb" o "rgb(r, g, b)" → "RRGGBB" (o undefined si no se entiende). */
export function toHex6(color: unknown): string | undefined {
  if (typeof color !== "string") return undefined;
  const c = color.trim();
  const short = c.match(/^#([0-9a-f]{3})$/i);
  if (short) return short[1].split("").map((x) => x + x).join("").toUpperCase();
  const long = c.match(/^#([0-9a-f]{6})$/i);
  if (long) return long[1].toUpperCase();
  const rgb = c.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("").toUpperCase();
  return undefined;
}

/** "18pt" / "24px" / 18 → puntos. */
export function toPoints(size: unknown): number | undefined {
  if (typeof size === "number") return size;
  if (typeof size !== "string") return undefined;
  const m = size.trim().match(/^([\d.]+)\s*(pt|px)?$/i);
  if (!m) return undefined;
  const n = parseFloat(m[1]);
  return m[2]?.toLowerCase() === "px" ? n * 0.75 : n;
}

type Docx = typeof import("docx");
type Ctx = { heading?: number; list?: { kind: "bullet" | "ordered"; level: number; instance: number } };

export async function docToDocx(doc: JSONContent, page: PageSize): Promise<Uint8Array> {
  const d: Docx = await import("docx"); // se carga solo al exportar
  let orderedInstance = 0;

  const alignOf = (a: unknown) =>
    a === "center" ? d.AlignmentType.CENTER : a === "right" ? d.AlignmentType.RIGHT : a === "justify" ? d.AlignmentType.JUSTIFIED : d.AlignmentType.LEFT;

  function runs(node: JSONContent, ctx: Ctx) {
    const out: InstanceType<Docx["TextRun"]>[] = [];
    for (const child of node.content ?? []) {
      if (child.type === "hardBreak") { out.push(new d.TextRun({ break: 1 })); continue; }
      if (child.type !== "text" || !child.text) continue;
      const marks = child.marks ?? [];
      const has = (t: string) => marks.some((m) => m.type === t);
      const style = marks.find((m) => m.type === "textStyle")?.attrs ?? {};
      const highlight = toHex6(marks.find((m) => m.type === "highlight")?.attrs?.color);
      const pt = toPoints(style.fontSize) ?? (ctx.heading ? HEADING_PT[ctx.heading] : DEFAULT_SIZE_PT);
      out.push(new d.TextRun({
        text: child.text,
        font: unquoteFamily(style.fontFamily) || DEFAULT_FONT,
        size: Math.round(pt * 2), // Word usa medios puntos
        color: toHex6(style.color) ?? "000000",
        bold: has("bold") || undefined,
        italics: has("italic") || undefined,
        strike: has("strike") || undefined,
        underline: has("underline") ? { type: d.UnderlineType.SINGLE } : undefined,
        shading: highlight ? { type: d.ShadingType.CLEAR, fill: highlight, color: "auto" } : undefined,
      }));
    }
    return out;
  }

  function paragraph(node: JSONContent, ctx: Ctx) {
    const attrs = node.attrs ?? {};
    const lineHeight = typeof attrs.lineHeight === "number" ? attrs.lineHeight : null;
    const [before, after] = ctx.heading ? HEADING_SPACING[ctx.heading] : ctx.list ? [0, LIST_AFTER] : [0, PARAGRAPH_AFTER];
    const headingLevels = [d.HeadingLevel.HEADING_1, d.HeadingLevel.HEADING_2, d.HeadingLevel.HEADING_3];
    return new d.Paragraph({
      children: runs(node, ctx),
      alignment: alignOf(attrs.textAlign),
      heading: ctx.heading ? headingLevels[ctx.heading - 1] : undefined,
      spacing: { before, after, line: lineHeight ? Math.round(240 * lineHeight) : DEFAULT_LINE, lineRule: d.LineRuleType.AUTO },
      numbering: ctx.list?.kind === "ordered" ? { reference: "ordered", level: ctx.list.level, instance: ctx.list.instance } : undefined,
      bullet: ctx.list?.kind === "bullet" ? { level: ctx.list.level } : undefined,
    });
  }

  function blocks(nodes: JSONContent[] | undefined, list?: { kind: "bullet" | "ordered"; level: number; instance: number }): InstanceType<Docx["Paragraph"]>[] {
    const out: InstanceType<Docx["Paragraph"]>[] = [];
    for (const node of nodes ?? []) {
      if (node.type === "paragraph") out.push(paragraph(node, { list }));
      else if (node.type === "heading") out.push(paragraph(node, { heading: Number(node.attrs?.level) || 1 }));
      else if (node.type === "bulletList" || node.type === "orderedList") {
        const kind = node.type === "bulletList" ? "bullet" : "ordered";
        // Cada lista numerada nueva reinicia en 1; las anidadas bajan un nivel.
        const level = list ? list.level + 1 : 0;
        const instance = kind === "ordered" ? (list && list.kind === "ordered" ? list.instance : ++orderedInstance) : 0;
        for (const item of node.content ?? []) out.push(...blocks(item.content, { kind, level, instance }));
      }
    }
    return out;
  }

  const levels = Array.from({ length: 5 }, (_, level) => ({
    level, format: d.LevelFormat.DECIMAL, text: `%${level + 1}.`, alignment: d.AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
  }));
  const size = PAGE_TWIPS[page];
  const file = new d.Document({
    styles: { default: { document: { run: { font: DEFAULT_FONT, size: DEFAULT_SIZE_PT * 2 } } } },
    numbering: { config: [{ reference: "ordered", levels }] },
    sections: [{
      properties: { page: { size, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      children: blocks(doc.content),
    }],
  });
  return new Uint8Array(await d.Packer.toArrayBuffer(file));
}
