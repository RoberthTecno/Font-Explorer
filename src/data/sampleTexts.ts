// Textos de ejemplo compartidos por la barra de preview, el detalle y la comparación.
export const SAMPLE_EN = "The quick brown fox jumps over the lazy dog and runs away.";
/** Texto de ejemplo por defecto según el idioma de la interfaz. */
export const sampleFor = (locale: "en" | "es") => (locale === "es" ? SAMPLE_ES : SAMPLE_EN);
export const SAMPLE_ES = "Benjamín pidió una bebida de kiwi y fresa. Noé, sin vergüenza, la más exquisita champaña del menú";
