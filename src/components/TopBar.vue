<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import FilterPanel from "./FilterPanel.vue";
import UpdateButton from "./UpdateButton.vue";
import { useSheet } from "../composables/useSheet";
import { isTauri } from "../services/fontService";
import Icon from "./Icon.vue";
import { t } from "../i18n";
import { useLibrary } from "../composables/useLibrary";

const { viewMode, previewSize, search, sidebarOpen, section, sectionTitle, activeFilterCount, startImport, startExport, exportTargets } = useLibrary();
const legendOpen = ref(false);
const filtersOpen = ref(false);
const filtersWrap = ref<HTMLElement | null>(null);
const legendWrap = ref<HTMLElement | null>(null);
const { openSheet } = useSheet();
const exportOpen = ref(false);
const exportWrap = ref<HTMLElement | null>(null);
function doExport(scope: "shown" | "selected") { exportOpen.value = false; void startExport(scope); }

// Cierra los paneles al hacer clic fuera o pulsar Escape.
const outside = (e: PointerEvent) => {
  if (filtersOpen.value && !filtersWrap.value?.contains(e.target as Node)) filtersOpen.value = false;
  if (legendOpen.value && !legendWrap.value?.contains(e.target as Node)) legendOpen.value = false;
  if (exportOpen.value && !exportWrap.value?.contains(e.target as Node)) exportOpen.value = false;
};
const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { filtersOpen.value = false; legendOpen.value = false; exportOpen.value = false; } };
onMounted(() => { window.addEventListener("pointerdown", outside); window.addEventListener("keydown", esc); });
onBeforeUnmount(() => { window.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", esc); });
</script>

<template>
  <header class="topbar">
    <button class="icon-btn" :aria-pressed="sidebarOpen" :aria-label="t('top.toggleSidebar')" @click="sidebarOpen = !sidebarOpen">
      <Icon name="sidebar" />
    </button>
    <h1 class="topbar__title">{{ sectionTitle(section) }}</h1>

    <label class="size" :title="t('top.previewSize')">
      <span class="size__a size__a--s" aria-hidden="true">A</span>
      <input v-model.number="previewSize" type="range" min="16" max="72" step="1" :aria-label="t('top.previewTextSize')" />
      <span class="size__a size__a--l" aria-hidden="true">A</span>
    </label>

    <div class="topbar__spacer" />

    <div class="segmented" role="group" :aria-label="t('top.layout')">
      <button :class="{ on: viewMode === 'grid' }" :aria-pressed="viewMode === 'grid'" :aria-label="t('top.gridView')" @click="viewMode = 'grid'">
        <Icon name="grid" />
      </button>
      <button :class="{ on: viewMode === 'list' }" :aria-pressed="viewMode === 'list'" :aria-label="t('top.listView')" @click="viewMode = 'list'">
        <Icon name="list" />
      </button>
    </div>

    <button class="btn btn--pill" :title="t('sheet.openHint')" @click="openSheet">
      <Icon name="sheet" :size="15" /> {{ t('sheet.open') }}
    </button>
    <button class="btn btn--pill" :disabled="!isTauri" :title="isTauri ? t('top.importHint') : t('top.desktopOnly')" @click="startImport">
      {{ t('top.import') }}
    </button>
    <div ref="exportWrap" class="legend-wrap">
      <button class="btn btn--pill" :disabled="!isTauri" :aria-expanded="exportOpen" :title="isTauri ? t('top.exportHint') : t('top.desktopOnly')" @click="exportOpen = !exportOpen">
        {{ t('top.export') }}
      </button>
      <div v-if="exportOpen" class="legend" role="menu" :aria-label="t('top.export')">
        <button class="ctx__item" role="menuitem" :disabled="!exportTargets('shown').length" @click="doExport('shown')">
          {{ t('top.exportShown', { count: exportTargets('shown').length }) }}
        </button>
        <button class="ctx__item" role="menuitem" :disabled="!exportTargets('selected').length" @click="doExport('selected')">
          {{ t('top.exportSelected', { count: exportTargets('selected').length }) }}
        </button>
        <p class="legend__note">{{ t('top.exportNote') }}</p>
      </div>
    </div>

    <div ref="filtersWrap" class="legend-wrap">
      <button class="btn btn--pill" :class="{ on: activeFilterCount > 0 }" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
        <Icon name="filter" :size="15" /> {{ t('top.filters') }}<span v-if="activeFilterCount" class="badge">{{ activeFilterCount }}</span>
      </button>
      <FilterPanel v-if="filtersOpen" />
    </div>

    <UpdateButton />

    <div ref="legendWrap" class="legend-wrap">
      <button class="icon-btn" :aria-expanded="legendOpen" :aria-label="t('legend.aria')" @click="legendOpen = !legendOpen">
        <Icon name="info" />
      </button>
      <div v-if="legendOpen" class="legend" role="dialog" :aria-label="t('legend.aria')">
        <p class="legend__title">{{ t('legend.title') }}</p>
        <p class="legend__note">{{ t('legend.set') }}</p>
        <p><span class="dot dot--full" /> {{ t('status.full') }}</p>
        <p><span class="dot dot--partial" /> {{ t('status.partial') }}</p>
        <p><span class="dot dot--none" /> {{ t('status.none') }}</p>
        <p><span class="dot dot--unanalyzed" /> {{ t('legend.unavailable') }}</p>
        <p class="legend__note">{{ t('legend.sample') }}</p>
      </div>
    </div>

    <label class="search">
      <Icon name="search" :size="16" />
      <input v-model="search" type="search" :placeholder="t('top.search')" :aria-label="t('top.searchAria')" />
    </label>
  </header>
</template>
