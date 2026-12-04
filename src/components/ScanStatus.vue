<script setup lang="ts">
import { computed, ref } from "vue";
import { isTauri } from "../services/fontService";
import { useLibrary } from "../composables/useLibrary";
import { t, td } from "../i18n";

const { scanning, scanProgress, lastScan, rescan, cancelScan } = useLibrary();
const showErrors = ref(false);
// El aviso se puede cerrar; reaparece solo si un escaneo nuevo produce errores.
const dismissedAt = ref<number | null>(null);
const errorsVisible = computed(
  () => !!lastScan.value && lastScan.value.errors.length > 0 && dismissedAt.value !== lastScan.value.scannedAt,
);
function dismissErrors() {
  dismissedAt.value = lastScan.value?.scannedAt ?? null;
  showErrors.value = false;
}
const pct = computed(() => {
  const p = scanProgress.value;
  return p && p.total > 0 ? Math.round((p.processed / p.total) * 100) : 0;
});
/** El tipo de error se traduce; el detalle del sistema (si lo hay) se muestra tal cual. */
const errorText = (kind: string, message: string) =>
  td(`scan.kind.${kind}`, undefined, kind) + (kind !== "missing" && message ? `: ${message}` : "");
</script>

<template>
  <div v-if="!isTauri" class="scan scan--note">{{ t("scan.browserNote") }}</div>
  <div v-else-if="scanning" class="scan" role="status">
    <span>{{ t("scan.scanning", { processed: scanProgress?.processed ?? 0, total: scanProgress?.total ?? "…" }) }}</span>
    <progress :value="pct" max="100" :aria-label="t('scan.progressAria')" />
    <span v-if="scanProgress?.errors" class="scan__err">{{ t("scan.errorsLive", { count: scanProgress.errors }) }}</span>
    <button class="btn" @click="cancelScan">{{ t("scan.cancel") }}</button>
  </div>
  <div v-else-if="lastScan" class="scan">
    <span>
      {{ t("scan.summary", { families: t("count.families", { count: lastScan.families.length }), files: t("count.files", { count: lastScan.filesOk }) }) }}
      <template v-if="lastScan.cancelled"> {{ t("scan.partial") }}</template>
    </span>
    <span v-if="errorsVisible" class="errchip">
      <button class="btn btn--link" :aria-expanded="showErrors" @click="showErrors = !showErrors">
        {{ t("scan.filesWithErrors", { count: lastScan.errors.length }) }}
      </button>
      <button class="errchip__x" :aria-label="t('scan.dismissAria')" :title="t('scan.dismissTitle')" @click="dismissErrors">✕</button>
    </span>
    <span class="scan__spacer" />
    <button class="btn" @click="rescan">{{ t("scan.rescan") }}</button>
  </div>
  <ul v-if="isTauri && showErrors && errorsVisible && lastScan && !scanning" class="scan__list">
    <li v-for="e in lastScan.errors" :key="e.path">
      <strong>{{ e.fileName }}</strong> — {{ errorText(e.kind, e.message) }}
      <span class="scan__path">{{ e.path }}</span>
    </li>
  </ul>
</template>
