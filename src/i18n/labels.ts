import { td } from "./index";

/** Nombre traducido de un conjunto de caracteres; si no hay traducción, el que trae el backend. */
export const charSetLabel = (set: { id: string; label: string }) => td(`charset.${set.id}`, undefined, set.label);
