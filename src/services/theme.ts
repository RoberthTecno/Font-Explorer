// Tema claro / oscuro / del sistema. El resultado se aplica con data-theme en <html>;
// los colores salen de variables CSS (ver style.css).
export type Theme = "light" | "dark" | "system";
export const THEMES: Theme[] = ["light", "dark", "system"];
const KEY = "fx-theme";

export const isTheme = (v: unknown): v is Theme => v === "light" || v === "dark" || v === "system";

export function resolveTheme(theme: Theme, systemPrefersDark: boolean): "light" | "dark" {
  return theme === "system" ? (systemPrefersDark ? "dark" : "light") : theme;
}

/** Último tema usado (copia local): permite pintar el tema correcto desde el primer instante, sin parpadeo. */
export function initialTheme(): Theme {
  try {
    const v = localStorage.getItem(KEY);
    if (isTheme(v)) return v;
  } catch { /* sin almacenamiento: se usa el claro */ }
  return "light";
}

let current: Theme = "light";
let watching = false;

function paint() {
  if (typeof document === "undefined") return;
  const dark = typeof matchMedia !== "undefined" && matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = resolveTheme(current, dark);
}

export function applyTheme(theme: Theme) {
  current = theme;
  try { localStorage.setItem(KEY, theme); } catch { /* ignorar */ }
  paint();
  // En modo "sistema" se sigue el cambio de Windows en vivo.
  if (!watching && typeof matchMedia !== "undefined") {
    watching = true;
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (current === "system") paint(); });
  }
}
