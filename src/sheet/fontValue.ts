// El valor `font-family` que guarda el documento es CSS ("'Nombre de fuente'"); aquí se crea y se lee.
export const quoteFamily = (name: string) => `'${name.replace(/['\\]/g, "\\$&")}'`;

/** Primer nombre de familia de un valor CSS, sin comillas: "'Georgia', serif" → Georgia. */
export function unquoteFamily(css: string | null | undefined): string {
  if (!css) return "";
  const first = css.trim().match(/^(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|([^,]+))/);
  const raw = (first?.[1] ?? first?.[2] ?? first?.[3] ?? "").trim();
  return raw.replace(/\\(.)/g, "$1");
}
