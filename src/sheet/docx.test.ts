import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import type { JSONContent } from "@tiptap/core";
import { docToDocx, toHex6, toPoints } from "./docx";
import { quoteFamily, unquoteFamily } from "./fontValue";

const text = (t: string, marks: JSONContent["marks"] = []): JSONContent => ({ type: "text", text: t, marks });
const style = (attrs: Record<string, string>) => ({ type: "textStyle", attrs });
const para = (content: JSONContent[], attrs: Record<string, unknown> = {}): JSONContent => ({ type: "paragraph", attrs, content });

async function xml(doc: JSONContent, page: "letter" | "a4" = "letter") {
  const zip = await JSZip.loadAsync(await docToDocx(doc, page));
  return { document: await zip.file("word/document.xml")!.async("string"), zip };
}

describe("font values", () => {
  it("quotes and unquotes family names (even with apostrophes)", () => {
    expect(quoteFamily("Segoe UI")).toBe("'Segoe UI'");
    expect(unquoteFamily(quoteFamily("Rock 'n' Roll"))).toBe("Rock 'n' Roll");
    expect(unquoteFamily("'Georgia', serif")).toBe("Georgia");
    expect(unquoteFamily('"Times New Roman"')).toBe("Times New Roman");
    expect(unquoteFamily("Arial")).toBe("Arial");
    expect(unquoteFamily(null)).toBe("");
  });
});

describe("value conversion", () => {
  it("normalizes colors and sizes", () => {
    expect(toHex6("#f00")).toBe("FF0000");
    expect(toHex6("#1e90ff")).toBe("1E90FF");
    expect(toHex6("rgb(255, 128, 0)")).toBe("FF8000");
    expect(toHex6("tomato")).toBeUndefined();
    expect(toPoints("18pt")).toBe(18);
    expect(toPoints("24px")).toBe(18);
    expect(toPoints(12)).toBe(12);
    expect(toPoints("big")).toBeUndefined();
  });
});

describe("docx export", () => {
  it("keeps the font, size, color, highlight and every text format of each fragment", async () => {
    const { document } = await xml({
      type: "doc",
      content: [para([
        text("Hola ", [style({ fontFamily: "'Georgia'", fontSize: "24pt", color: "#ff0000" }), { type: "bold" }, { type: "italic" }]),
        text("mundo", [style({ fontFamily: "'Comic Sans MS'", fontSize: "14pt" }), { type: "underline" }, { type: "strike" }, { type: "highlight", attrs: { color: "#ffff00" } }]),
        text(" simple"),
      ])],
    });
    expect(document).toContain('w:ascii="Georgia"');
    expect(document).toContain('w:ascii="Comic Sans MS"');
    expect(document).toContain('w:ascii="Segoe UI"');           // sin fuente elegida: la predeterminada
    expect(document).toContain('<w:sz w:val="48"/>');            // 24 pt
    expect(document).toContain('<w:sz w:val="28"/>');            // 14 pt
    expect(document).toContain('<w:sz w:val="22"/>');            // 11 pt por defecto
    expect(document).toContain('<w:color w:val="FF0000"/>');
    expect(document).toMatch(/<w:b\/>/);
    expect(document).toMatch(/<w:i\/>/);
    expect(document).toMatch(/<w:strike\/>/);
    expect(document).toContain('<w:u w:val="single"/>');
    expect(document).toMatch(/<w:shd[^>]*w:fill="FFFF00"/);
    expect(document).toContain(">Hola <");
    expect(document).toContain(">mundo<");
  });

  it("keeps alignment, line spacing and headings", async () => {
    const { document } = await xml({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 1, textAlign: "center" }, content: [text("Título")] },
        { type: "heading", attrs: { level: 2 }, content: [text("Sub")] },
        para([text("Derecha")], { textAlign: "right", lineHeight: 2 }),
        para([text("Justificado")], { textAlign: "justify" }),
      ],
    });
    expect(document).toContain('w:val="Heading1"');
    expect(document).toContain('w:val="Heading2"');
    expect(document).toContain('<w:jc w:val="center"/>');
    expect(document).toContain('<w:jc w:val="right"/>');
    expect(document).toContain('<w:jc w:val="both"/>');
    expect(document).toMatch(/w:line="480"/);                    // interlineado 2
    expect(document).toMatch(/w:line="276"/);                    // 1,15 por defecto
    expect(document).toContain('<w:sz w:val="48"/>');            // título 1 = 24 pt sin tamaño propio
  });

  it("exports bullet and numbered lists, restarting numbering for each list", async () => {
    const item = (t: string, extra: JSONContent[] = []): JSONContent => ({ type: "listItem", content: [para([text(t)]), ...extra] });
    const { document, zip } = await xml({
      type: "doc",
      content: [
        { type: "bulletList", content: [item("uno"), item("dos", [{ type: "bulletList", content: [item("anidada")] }])] },
        { type: "orderedList", content: [item("a"), item("b")] },
        { type: "orderedList", content: [item("c")] },
      ],
    });
    expect(document).toContain(">uno<");
    expect(document).toContain(">anidada<");
    expect((document.match(/<w:numPr>/g) ?? []).length).toBe(6);
    expect(document).toMatch(/<w:ilvl w:val="1"\/>/);            // la anidada baja un nivel
    const numbering = await zip.file("word/numbering.xml")!.async("string");
    expect(numbering).toContain('w:numFmt w:val="decimal"');
    expect(numbering).toContain("<w:lvlOverride");               // reinicio de la segunda lista numerada
  });

  it("sets the page size and margins (Letter or A4)", async () => {
    const letter = (await xml({ type: "doc", content: [para([text("x")])] }, "letter")).document;
    const a4 = (await xml({ type: "doc", content: [para([text("x")])] }, "a4")).document;
    expect(letter).toContain('w:w="12240"');
    expect(letter).toContain('w:h="15840"');
    expect(a4).toContain('w:w="11906"');
    expect(letter).toContain('w:top="1440"');
  });

  it("copes with empty documents, empty paragraphs and line breaks", async () => {
    const empty = await xml({ type: "doc", content: [] });
    expect(empty.document).toContain("<w:body>");
    const { document } = await xml({ type: "doc", content: [para([]), para([text("a"), { type: "hardBreak" }, text("b")])] });
    expect(document).toContain("<w:br/>");
    expect(document).toContain(">b<");
  });
});
