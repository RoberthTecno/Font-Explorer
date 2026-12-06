<script setup lang="ts">
import { onMounted } from "vue";
import AppSidebar from "./components/AppSidebar.vue";
import TopBar from "./components/TopBar.vue";
import FontCard from "./components/FontCard.vue";
import PreviewBar from "./components/PreviewBar.vue";
import ScanStatus from "./components/ScanStatus.vue";
import ResultsBar from "./components/ResultsBar.vue";
import ContextMenu from "./components/ContextMenu.vue";
import SelectionBar from "./components/SelectionBar.vue";
import TransferDialog from "./components/TransferDialog.vue";
import ComparisonView from "./components/ComparisonView.vue";
import FontDetails from "./components/FontDetails.vue";
import SheetView from "./components/SheetView.vue";
import { useSheet } from "./composables/useSheet";
import SettingsView from "./components/SettingsView.vue";
import { useLibrary } from "./composables/useLibrary";
import { useUpdater } from "./composables/useUpdater";
import { t } from "./i18n";

const { visibleFonts, viewMode, previewSize, previewText, sidebarOpen, section, toggleFavorite, scanning, initScan,
  openFont, openContextMenu, selectedFont, compareIds, toggleCompare, checkUpdates } = useLibrary();
const { startupCheck } = useUpdater();
const { open: sheetOpen } = useSheet();
onMounted(async () => {
  await initScan(); // carga los ajustes guardados, incluido "revisar al iniciar"
  void startupCheck(checkUpdates.value); // revisión silenciosa: solo avisa, sin ventanas emergentes
});
</script>



<template>
  <!-- El detalle es una tercera columna: al abrirse empuja la biblioteca y ninguna tarjeta queda tapada. -->
  <div class="app" :class="{ 'app--no-sidebar': !sidebarOpen, 'app--details': !!selectedFont }">
    <AppSidebar v-if="sidebarOpen" />
    <div class="main">
      <TopBar />
      <ScanStatus />
      <ResultsBar />
      <main class="content">
        <SettingsView v-if="section.kind === 'settings'" />
        <template v-else>
          <section v-if="visibleFonts.length === 0" class="empty">
            <template v-if="scanning">
              <h2>{{ t('app.empty.scanning.title') }}</h2>
              <p>{{ t('app.empty.scanning.text') }}</p>
            </template>
            <template v-else>
              <h2>{{ t('app.empty.none.title') }}</h2>
              <p>{{ t('app.empty.none.text') }}</p>
            </template>
          </section>
          <div v-else class="library" :style="{ '--preview-size': previewSize + 'px' }" :class="[viewMode === 'list' ? 'library--list' : 'library--grid', { 'library--selecting': compareIds.length > 0 }]">
            <FontCard
              v-for="f in visibleFonts" :key="f.id" :font="f" :text="previewText"
              :selected="compareIds.includes(f.id)"
              @toggle-favorite="toggleFavorite" @open="openFont" @menu="openContextMenu" @select="toggleCompare"
            />
          </div>
        </template>
      </main>
      <SelectionBar />
      <PreviewBar v-if="section.kind !== 'settings'" />
    </div>
    <FontDetails />
    <ContextMenu />
    <ComparisonView />
    <SheetView v-if="sheetOpen" />
    <TransferDialog />
  </div>
</template>
