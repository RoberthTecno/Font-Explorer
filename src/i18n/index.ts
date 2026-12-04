// Núcleo de i18n: diccionarios llave-valor, interpolación {param}, plurales por idioma y
// respaldo (idioma actual → inglés → la propia llave). Sin dependencias.
//
// Nota de diseño: no se usa vue-i18n porque compila los mensajes en tiempo de ejecución con
// `new Function`, algo que la política de seguridad (CSP) de esta app bloquea a propósito.
import { ref } from "vue";
import { en, type Message, type MessageKey } from "./en";
import { es } from "./es";

export type Locale = "en" | "es";
export type { MessageKey, Message };
export type Params = Record<string, string | number>;

/** Cada idioma se muestra con su propio nombre (así se reconoce aunque la interfaz esté en otro). */
export const LOCALES: { id: Locale; name: string }[] = [
  { id: "en", name: "English" },
  { id: "es", name: "Español" },
];

const dictionaries: Record<Locale, Record<string, Message>> = { en, es };
const STORAGE_KEY = "fx-locale";

export const isLocale = (v: unknown): v is Locale => v === "en" || v === "es";
export const hasKey = (key: string): key is MessageKey => key in en;

/** Idioma guardado; si no hay, el del sistema (español si empieza por "es", si no inglés). */
export function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLocale(saved)) return saved;
  } catch { /* sin almacenamiento */ }
  const nav = typeof navigator !== "undefined" ? navigator.language : "en";
  return nav.toLowerCase().startsWith("es") ? "es" : "en";
}

export const locale = ref<Locale>(initialLocale());

/** Aplica el idioma al documento y lo recuerda para el próximo arranque (sin parpadeo). */
export function applyLocale(l: Locale) {
  try { localStorage.setItem(STORAGE_KEY, l); } catch { /* ignorar */ }
  if (typeof document !== "undefined") document.documentElement.lang = l;
}

const interpolate = (text: string, params?: Params) =>
  params ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : text;

function choose(msg: Message, loc: string, count?: number): string {
  if (typeof msg === "string") return msg;
  return new Intl.PluralRules(loc).select(count ?? 1) === "one" ? msg.one : msg.other;
}

/** Traducción pura (sin estado), pensada también para pruebas. */
export function translate(dicts: Record<Locale, Record<string, Message>>, loc: Locale, key: string, params?: Params): string {
  const msg = dicts[loc][key] ?? dicts.en[key];
  if (msg === undefined) return key;
  const count = typeof params?.count === "number" ? params.count : undefined;
  return interpolate(choose(msg, loc, count), params);
}

/** Traduce una llave conocida. Lee `locale`, así que los componentes se actualizan al cambiar de idioma. */
export function t(key: MessageKey, params?: Params): string {
  return translate(dictionaries, locale.value, key, params);
}

/** Para llaves armadas en tiempo de ejecución (códigos de error, ids): devuelve `fallback` si no existe. */
export function td(key: string, params?: Params, fallback = ""): string {
  return hasKey(key) ? t(key, params) : fallback;
}

/** Los códigos de error de Rust ("tag_name_taken") se traducen; cualquier otro texto se muestra tal cual. */
export function translateError(e: unknown): string {
  const raw = typeof e === "string" ? e : e instanceof Error ? e.message : "";
  return td(`err.${raw}`, undefined, raw) || t("err.unknown");
}
