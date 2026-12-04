<script setup lang="ts">
import { useLibrary } from "../composables/useLibrary";
import { WEIGHT_NAMES } from "../services/analysis";
import { t, type MessageKey } from "../i18n";

const { filters, sortedTags, clearFilters, activeFilterCount } = useLibrary();
const weights = Object.keys(WEIGHT_NAMES).map(Number); // nombres tipográficos: no se traducen

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}
type ToggleKey = "italic" | "oblique" | "upper" | "lower" | "accents" | "spanish" | "symbols" | "favorites";
const toggles: { key: ToggleKey; label: MessageKey; group: string }[] = [
  { key: "italic", label: "filters.italic", group: "style" },
  { key: "oblique", label: "filters.oblique", group: "style" },
  { key: "upper", label: "filters.upper", group: "characters" },
  { key: "lower", label: "filters.lower", group: "characters" },
  { key: "accents", label: "filters.accents", group: "characters" },
  { key: "spanish", label: "filters.spanish", group: "characters" },
  { key: "symbols", label: "filters.symbols", group: "characters" },
  { key: "favorites", label: "filters.favorites", group: "library" },
];
const groups: { id: string; title: MessageKey }[] = [
  { id: "style", title: "filters.group.style" },
  { id: "characters", title: "filters.group.characters" },
  { id: "library", title: "filters.group.library" },
];
</script>

<template>
  <div class="filters" role="dialog" :aria-label="t('filters.title')">
    <div class="filters__head">
      <strong>{{ t("filters.title") }}</strong>
      <button class="btn btn--link" :disabled="!activeFilterCount" @click="clearFilters">{{ t("filters.clearAll") }}</button>
    </div>
    <p class="muted filters__hint">{{ t("filters.hint") }}</p>

    <h4>{{ t("filters.weightTitle") }}</h4>
    <div class="fchips">
      <button v-for="w in weights" :key="w" class="fchip" :class="{ on: filters.weights.includes(w) }" :aria-pressed="filters.weights.includes(w)"
        @click="filters.weights = toggle(filters.weights, w)">{{ WEIGHT_NAMES[w] }}</button>
    </div>

    <template v-for="g in groups" :key="g.id">
      <h4>{{ t(g.title) }}</h4>
      <label v-for="opt in toggles.filter((x) => x.group === g.id)" :key="opt.key" class="check">
        <input v-model="filters[opt.key]" type="checkbox" /> {{ t(opt.label) }}
      </label>
    </template>

    <h4>{{ t("filters.tagsTitle") }}</h4>
    <div class="fchips">
      <button v-for="tag in sortedTags" :key="tag.id" class="fchip" :class="{ on: filters.tagIds.includes(tag.id) }" :aria-pressed="filters.tagIds.includes(tag.id)"
        @click="filters.tagIds = toggle(filters.tagIds, tag.id)"># {{ tag.name }}</button>
      <span v-if="!sortedTags.length" class="muted">{{ t("tags.none") }}</span>
    </div>
  </div>
</template>
