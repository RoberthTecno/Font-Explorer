<script setup lang="ts">
import { computed } from "vue";
import { useLibrary } from "../composables/useLibrary";
import { WEIGHT_NAMES } from "../services/analysis";
import { t } from "../i18n";

const { filters, tags, visibleFonts, totalFonts, section, activeFilterCount, unanalyzedExcluded, clearFilters } = useLibrary();

// Italic, Oblique, A–Z y a–z son términos tipográficos: no se traducen.
const flagLabels: Record<string, () => string> = {
  italic: () => "Italic", oblique: () => "Oblique", upper: () => "A–Z", lower: () => "a–z",
  accents: () => t("chip.accents"), spanish: () => t("chip.spanish"),
  symbols: () => t("chip.symbols"), favorites: () => t("chip.favorites"),
};
const chips = computed(() => {
  const f = filters.value;
  const out: { label: string; remove: () => void }[] = [];
  for (const w of f.weights) out.push({ label: WEIGHT_NAMES[w], remove: () => (f.weights = f.weights.filter((x) => x !== w)) });
  for (const k of Object.keys(flagLabels)) {
    if ((f as unknown as Record<string, boolean>)[k]) out.push({ label: flagLabels[k](), remove: () => ((f as unknown as Record<string, boolean>)[k] = false) });
  }
  for (const id of f.tagIds) {
    out.push({ label: `# ${tags.value.find((tg) => tg.id === id)?.name ?? "?"}`, remove: () => (f.tagIds = f.tagIds.filter((x) => x !== id)) });
  }
  return out;
});
</script>

<template>
  <div v-if="section.kind !== 'settings'" class="results" role="status" aria-live="polite">
    <span class="results__count" :title="t('results.hint')">
      {{ t("results.showing", { shown: visibleFonts.length, total: totalFonts, count: visibleFonts.length }) }}
    </span>
    <span v-for="c in chips" :key="c.label" class="tagchip">
      {{ c.label }}<button :aria-label="t('results.removeFilter', { label: c.label })" @click="c.remove">✕</button>
    </span>
    <button v-if="activeFilterCount" class="btn btn--link" @click="clearFilters">{{ t("filters.clearAll") }}</button>
    <span v-if="unanalyzedExcluded" class="muted">{{ t("results.unanalyzed", { count: unanalyzedExcluded }) }}</span>
  </div>
</template>
