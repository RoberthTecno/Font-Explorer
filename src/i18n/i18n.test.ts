import { beforeEach, describe, expect, it } from "vitest";
import { en } from "./en";
import { es } from "./es";
import { hasKey, locale, t, td, translate, translateError, type Message } from "./index";

const keys = Object.keys(en);
const forms = (m: Message) => (typeof m === "string" ? [m] : [m.one, m.other]);
const placeholders = (m: Message) => [...new Set(forms(m).flatMap((s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1])))].sort();

beforeEach(() => { locale.value = "en"; });

describe("dictionaries", () => {
  it("English and Spanish have exactly the same keys", () => {
    expect(Object.keys(es).sort()).toEqual([...keys].sort());
  });
  it("has no empty messages", () => {
    for (const k of keys) for (const lang of [en, es] as Record<string, Message>[])
      for (const f of forms(lang[k])) expect(f.trim(), k).not.toBe("");
  });
  it("uses the same message shape (plain or plural) in both languages", () => {
    for (const k of keys) expect(typeof (es as Record<string, Message>)[k], k).toBe(typeof (en as Record<string, Message>)[k]);
  });
  it("uses the same {placeholders} in both languages (a typo would show a raw {name})", () => {
    for (const k of keys) {
      expect(placeholders((es as Record<string, Message>)[k]), k).toEqual(placeholders((en as Record<string, Message>)[k]));
    }
  });
  it("keeps untranslated texts to a short, known list (proper names, numbers and typographic terms)", () => {
    const same = keys.filter((k) => JSON.stringify((en as Record<string, Message>)[k]) === JSON.stringify((es as Record<string, Message>)[k])).sort();
    expect(same).toEqual([
      "charset.dieresis", "charset.enye", "det.no", "det.variable", "det.variableTag", "previewChip.digits", "previewChip.es",
      "previewChip.lorem", "previewChip.lower", "previewChip.upper", "sheet.exportPdf", "sheet.exportWord", "sheet.page.a4", "sheet.zoom", "style.italic", "style.normal", "style.oblique",
    ]);
  });
});

describe("t()", () => {
  it("interpolates {params} and leaves unknown ones visible", () => {
    expect(t("tags.deleteConfirm", { name: "Print" })).toBe("Delete “Print”?");
    expect(translate({ en: { a: "Hi {x} {y}" }, es: {} }, "en", "a", { x: "there" })).toBe("Hi there {y}");
  });
  it("picks the right plural form for each language", () => {
    expect(translate({ en, es }, "en", "count.families", { count: 1 })).toBe("1 family");
    expect(translate({ en, es }, "en", "count.families", { count: 3 })).toBe("3 families");
    expect(translate({ en, es }, "es", "count.families", { count: 1 })).toBe("1 familia");
    expect(translate({ en, es }, "es", "count.families", { count: 3 })).toBe("3 familias");
    expect(translate({ en, es }, "es", "selbar.selected", { count: 2 })).toBe("2 seleccionadas");
  });
  it("falls back to English, then to the key itself", () => {
    const dicts = { en: { a: "Only English" }, es: {} } as Record<"en" | "es", Record<string, Message>>;
    expect(translate(dicts, "es", "a")).toBe("Only English");
    expect(translate(dicts, "es", "missing.key")).toBe("missing.key");
  });
  it("follows the current language", () => {
    expect(t("sidebar.settings")).toBe("Settings");
    locale.value = "es";
    expect(t("sidebar.settings")).toBe("Configuración");
    expect(t("top.exportShown", { count: 3 })).toBe("Fuentes que se muestran (3)");
  });
  it("td() resolves dynamic keys and uses the fallback when there is none", () => {
    expect(td("status.full")).toBe("Meets the selected character set");
    expect(td("status.nope", undefined, "raw")).toBe("raw");
    expect(hasKey("status.full")).toBe(true);
    expect(hasKey("status.nope")).toBe(false);
  });
});

describe("backend error codes", () => {
  it("translates known codes in both languages and passes other text through", () => {
    expect(translateError("tag_name_taken")).toBe("A tag with that name already exists");
    locale.value = "es";
    expect(translateError("tag_name_taken")).toBe("Ya existe una etiqueta con ese nombre");
    expect(translateError(new Error("disk is full"))).toBe("disk is full");
    expect(translateError("")).toBe("Algo salió mal.");
  });

  // Garantía entre lenguajes: lo que Rust puede devolver tiene traducción.
  // Se leen los fuentes de Rust como texto con Vite (sin depender de módulos de Node).
  const rustFiles = import.meta.glob("../../src-tauri/src/**/*.rs", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  const rust = (p: string) => {
    const src = rustFiles[`../../src-tauri/src/${p}`];
    expect(src, `no se encontró ${p}`).toBeTypeOf("string");
    return src;
  };
  const grab = (src: string, re: RegExp) => [...src.matchAll(re)].map((m) => m[1]);

  it("every error code returned by Rust has an err.* translation", () => {
    const sources = ["database/user_store.rs", "commands/transfer.rs", "commands/scan.rs", "commands/document.rs", "document_file.rs"].map(rust).join("\n");
    const codes = new Set([
      ...grab(sources, /Err\(\s*"([a-z_]+)"/g),
      ...grab(sources, /ok_or\(\s*"([a-z_]+)"/g),
      ...grab(sources, /"([a-z_]+)"\s*\.(?:into|to_string)\(\)/g),
      ...grab(sources, /\|_\|\s*"([a-z_]+)"/g),
    ]);
    expect(codes.size).toBeGreaterThanOrEqual(10); // que la prueba no pase "en vacío"
    for (const c of codes) {
      expect(hasKey(`err.${c}`), `falta la traducción err.${c}`).toBe(true);
    }
  });
  it("every import/export result code has a tr.code.* translation", () => {
    const src = rust("fonts/transfer.rs");
    const codes = new Set([...grab(src, /fail\(\s*"([a-z_]+)"/g), ...grab(src, /ItemStatus::\w+,\s*"([a-z_]+)"/g)]);
    expect(codes.size).toBeGreaterThanOrEqual(8);
    for (const c of codes) expect(hasKey(`tr.code.${c}`), `falta la traducción tr.code.${c}`).toBe(true);
  });
});
