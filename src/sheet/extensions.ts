import { Extension } from "@tiptap/core";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { Color, FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import StarterKit from "@tiptap/starter-kit";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    lineSpacing: { setLineSpacing: (value: number) => ReturnType };
  }
}

const BLOCKS = ["paragraph", "heading"];

/** Interlineado por párrafo (como en Word): se guarda en el párrafo, no en el texto. */
export const LineSpacing = Extension.create({
  name: "lineSpacing",
  addGlobalAttributes() {
    return [
      {
        types: BLOCKS,
        attributes: {
          lineHeight: {
            default: null,
            parseHTML: (el) => {
              const v = parseFloat(el.style.lineHeight);
              return Number.isFinite(v) ? v : null;
            },
            renderHTML: (attrs) => (attrs.lineHeight ? { style: `line-height: ${attrs.lineHeight}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      setLineSpacing:
        (value: number) =>
        ({ commands }) =>
          BLOCKS.map((type) => commands.updateAttributes(type, { lineHeight: value })).some(Boolean),
    };
  },
});

/** Todo lo que la hoja sabe hacer: formato de texto, tipografía, tamaño, color, resaltado, alineación, listas y títulos. */
export function sheetExtensions() {
  return [
    StarterKit.configure({
      code: false, codeBlock: false, blockquote: false, horizontalRule: false, link: false,
      heading: { levels: [1, 2, 3] },
    }),
    TextStyle,
    FontFamily,
    FontSize,
    Color,
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: BLOCKS, alignments: ["left", "center", "right", "justify"] }),
    LineSpacing,
  ];
}
