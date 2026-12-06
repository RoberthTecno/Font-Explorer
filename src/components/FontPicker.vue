<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useLibrary } from "../composables/useLibrary";
import { t, type MessageKey } from "../i18n";
import type { FontFamilyItem } from "../types/font";

// Selector de fuente tipo Word: buscador y grupos (seleccionadas para comparar, favoritas, recientes y todas).
const props = defineProps<{ modelValue: string }>();
const emit = defineEmits<{ select: [name: string] }>();
const { fonts, recents, compareIds } = useLibrary();

const open = ref(false);
const query = ref("");
const active = ref(0);
const root = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const list = ref<HTMLElement | null>(null);

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const byId = (ids: string[]) => ids.map((id) => fonts.value.find((f) => f.id === id)).filter((f): f is FontFamilyItem => !!f);

type Row = { kind: "head"; key: string; title: MessageKey } | { kind: "opt"; key: string; item: FontFamilyItem; index: number };
const rows = computed<Row[]>(() => {
  const all = [...fonts.value].sort((a, b) => a.familyName.localeCompare(b.familyName));
  const q = norm(query.value.trim());
  const groups: { id: string; title: MessageKey; items: FontFamilyItem[] }[] = [];
  if (q) {
    groups.push({ id: "all", title: "sheet.group.all", items: all.filter((f) => norm(f.familyName).includes(q)) });
  } else {
    const selected = byId(compareIds.value);
    const favorites = fonts.value.filter((f) => f.isFavorite);
    const recent = byId(recents.value).slice(0, 8);
    if (selected.length) groups.push({ id: "selected", title: "sheet.group.selected", items: selected });
    if (favorites.length) groups.push({ id: "fav", title: "sheet.group.favorites", items: favorites });
    if (recent.length) groups.push({ id: "recent", title: "sheet.group.recents", items: recent });
    groups.push({ id: "all", title: "sheet.group.all", items: all });
  }
  const out: Row[] = [];
  let index = 0;
  for (const g of groups) {
    if (!g.items.length) continue;
    out.push({ kind: "head", key: `h:${g.id}`, title: g.title });
    for (const item of g.items) out.push({ kind: "opt", key: `${g.id}:${item.id}`, item, index: index++ });
  }
  return out;
});
const options = computed(() => rows.value.filter((r): r is Extract<Row, { kind: "opt" }> => r.kind === "opt"));

async function openList() {
  open.value = true;
  query.value = "";
  active.value = 0;
  await nextTick();
  input.value?.focus();
}
const close = () => { open.value = false; };
function choose(name: string) { emit("select", name); close(); }

async function move(delta: number) {
  const n = options.value.length;
  if (!n) return;
  active.value = (active.value + delta + n) % n;
  await nextTick();
  list.value?.querySelector<HTMLElement>(`[data-index="${active.value}"]`)?.scrollIntoView({ block: "nearest" });
}
function onKey(e: KeyboardEvent) {
  if (e.key === "ArrowDown") { e.preventDefault(); void move(1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); void move(-1); }
  else if (e.key === "Enter") { e.preventDefault(); const o = options.value[active.value]; if (o) choose(o.item.familyName); }
}

const outside = (e: PointerEvent) => { if (open.value && !root.value?.contains(e.target as Node)) close(); };
onMounted(() => window.addEventListener("pointerdown", outside));
onBeforeUnmount(() => window.removeEventListener("pointerdown", outside));
const fam = (name: string) => ({ fontFamily: `'${name.replace(/['\\]/g, "\\$&")}', sans-serif` });
</script>

<template>
  <div ref="root" class="fp">
    <button class="fp__btn" type="button" :aria-expanded="open" aria-haspopup="listbox" :title="t('sheet.font')" :aria-label="t('sheet.font')"
      :style="fam(props.modelValue)" @mousedown.prevent @click="open ? close() : openList()">
      <span class="fp__name">{{ props.modelValue }}</span><span aria-hidden="true">▾</span>
    </button>
    <div v-if="open" class="fp__pop" @keydown.esc.stop.prevent="close">
      <input ref="input" v-model="query" class="fp__search" type="search" :placeholder="t('sheet.fontSearch')" :aria-label="t('sheet.fontSearch')"
        @keydown="onKey" @input="active = 0" />
      <div ref="list" class="fp__list" role="listbox" :aria-label="t('sheet.font')">
        <template v-for="r in rows" :key="r.key">
          <p v-if="r.kind === 'head'" class="fp__head">{{ t(r.title) }}</p>
          <button v-else class="fp__opt" :class="{ active: r.index === active, current: r.item.familyName === props.modelValue }" role="option"
            :aria-selected="r.item.familyName === props.modelValue" :data-index="r.index" :style="fam(r.item.familyName)"
            type="button" @mousedown.prevent @mouseenter="active = r.index" @click="choose(r.item.familyName)">
            {{ r.item.familyName }}
          </button>
        </template>
        <p v-if="!options.length" class="fp__empty">{{ t("sheet.noResults") }}</p>
      </div>
    </div>
  </div>
</template>
