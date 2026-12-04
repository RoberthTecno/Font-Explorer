<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from "vue";
import { useLibrary } from "../composables/useLibrary";
import { t, td } from "../i18n";
import type { TransferItem } from "../types/transfer";

const { transfer, confirmImport, closeTransfer, scanning } = useLibrary();

const names = computed(() => (transfer.value?.paths ?? []).map((p) => p.split(/[\\/]/).pop() ?? p));
const shown = computed(() => names.value.slice(0, 8));
const pct = computed(() => {
  const p = transfer.value?.progress;
  return p && p.total ? Math.round((p.processed / p.total) * 100) : 0;
});
const title = computed(() => t(transfer.value?.kind === "import" ? "tr.import" : "tr.export"));
const doneLabel = computed(() =>
  t(transfer.value?.kind === "import" ? "tr.installedCount" : "tr.exportedCount", { count: transfer.value?.result?.done ?? 0 }),
);
// Lo que no salió bien o se omitió, para explicarlo; lo correcto se resume en el contador.
const problems = computed(() => (transfer.value?.result?.items ?? []).filter((i) => i.status !== "done"));
// Cada resultado trae un código estable que se traduce aquí.
const itemText = (i: TransferItem) => td(`tr.code.${i.code}`, { detail: i.detail }, i.code);

const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeTransfer(); };
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <div v-if="transfer" class="modal" role="dialog" aria-modal="true" :aria-label="title">
    <div class="modal__box">
      <h2>{{ title }}</h2>

      <template v-if="transfer.phase === 'confirm'">
        <p>{{ t("tr.confirm", { files: t("count.fontFiles", { count: transfer.paths.length }) }) }}</p>
        <ul class="modal__list">
          <li v-for="n in shown" :key="n">{{ n }}</li>
          <li v-if="names.length > shown.length" class="muted">{{ t("tr.more", { count: names.length - shown.length }) }}</li>
        </ul>
        <p class="muted">{{ t("tr.note") }}</p>
        <div class="modal__actions">
          <button class="btn" @click="closeTransfer">{{ t("tr.cancel") }}</button>
          <button class="btn btn--primary" @click="confirmImport">{{ t("tr.install") }}</button>
        </div>
      </template>

      <template v-else-if="transfer.phase === 'running'">
        <p>{{ t(transfer.kind === "import" ? "tr.installing" : "tr.copying") }}</p>
        <progress :value="pct" max="100" :aria-label="t('tr.progressAria')" />
        <p class="muted">{{ t("tr.files", { processed: transfer.progress?.processed ?? 0, total: transfer.progress?.total ?? "…" }) }}</p>
      </template>

      <template v-else-if="transfer.phase === 'done' && transfer.result">
        <p>
          <strong>{{ doneLabel }}</strong>
          <template v-if="transfer.result.skipped"> · {{ t("tr.skipped", { count: transfer.result.skipped }) }}</template>
          <template v-if="transfer.result.failed"> · <span class="scan__err">{{ t("tr.failed", { count: transfer.result.failed }) }}</span></template>
        </p>
        <p class="muted modal__folder">{{ transfer.result.folder }}</p>
        <ul v-if="problems.length" class="modal__list modal__list--scroll">
          <li v-for="(i, k) in problems" :key="k"><strong>{{ i.name }}</strong> — {{ itemText(i) }}</li>
        </ul>
        <p v-if="transfer.kind === 'import' && transfer.result.done" class="muted">
          {{ scanning ? t("tr.libraryUpdating") : t("tr.libraryUpdated") }} {{ t("tr.restartHint") }}
        </p>
        <div class="modal__actions"><button class="btn btn--primary" @click="closeTransfer">{{ t("tr.close") }}</button></div>
      </template>

      <template v-else>
        <p class="scan__err" role="alert">{{ transfer.error || t("err.unknown") }}</p>
        <div class="modal__actions"><button class="btn" @click="closeTransfer">{{ t("tr.close") }}</button></div>
      </template>
    </div>
  </div>
</template>
