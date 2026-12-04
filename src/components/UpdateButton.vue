<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import Icon from "./Icon.vue";
import { isTauri } from "../services/fontService";
import { useUpdater } from "../composables/useUpdater";
import { t } from "../i18n";

const { status, latestVersion, currentVersion, errorMessage, panelOpen, toastVisible,
  openPanel, closePanel, checkNow, installNow, dismissToast } = useUpdater();

const wrap = ref<HTMLElement | null>(null);
const hasUpdate = computed(() => status.value === "available");
const label = computed(() => (hasUpdate.value ? t("upd.available", { version: latestVersion.value ?? "" }) : t("upd.check")));

const outside = (e: PointerEvent) => { if (panelOpen.value && !wrap.value?.contains(e.target as Node)) closePanel(); };
const esc = (e: KeyboardEvent) => { if (e.key === "Escape") closePanel(); };
onMounted(() => { window.addEventListener("pointerdown", outside); window.addEventListener("keydown", esc); });
onBeforeUnmount(() => { window.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", esc); });
</script>

<template>
  <div ref="wrap" class="legend-wrap">
    <button
      class="icon-btn icon-btn--rel" :disabled="!isTauri" :aria-label="label" :aria-expanded="panelOpen"
      :title="isTauri ? label : t('top.desktopOnly')" @click="panelOpen ? closePanel() : openPanel()"
    >
      <Icon :name="hasUpdate ? 'download' : 'refresh'" />
      <span v-if="hasUpdate" class="update-dot" aria-hidden="true" />
    </button>

    <div v-if="panelOpen" class="legend updater" role="dialog" :aria-label="t('upd.panelAria')">
      <p v-if="status === 'checking'">{{ t("upd.checking") }}</p>

      <template v-else-if="status === 'available'">
        <p><strong>{{ t("upd.isAvailable", { version: latestVersion ?? "" }) }}</strong></p>
        <p v-if="currentVersion" class="muted">{{ t("upd.youHave", { version: currentVersion }) }}</p>
        <p class="muted">{{ t("upd.closes") }}</p>
        <div class="updater__actions">
          <button class="btn btn--primary" @click="installNow">{{ t("upd.now") }}</button>
          <button class="btn" @click="closePanel">{{ t("upd.later") }}</button>
        </div>
      </template>

      <p v-else-if="status === 'installing'">{{ t("upd.installing") }}</p>
      <p v-else-if="status === 'installed'">{{ t("upd.installed") }}</p>

      <template v-else-if="status === 'error'">
        <p><strong>{{ t("upd.errorTitle") }}</strong></p>
        <p class="muted updater__error">{{ errorMessage }}</p>
        <div class="updater__actions"><button class="btn" @click="checkNow">{{ t("upd.tryAgain") }}</button></div>
      </template>

      <template v-else>
        <p><strong>{{ t("upd.upToDate") }}</strong></p>
        <p v-if="currentVersion" class="muted">{{ t("upd.versionLine", { version: currentVersion }) }}</p>
        <div class="updater__actions"><button class="btn" @click="checkNow">{{ t("upd.checkAgain") }}</button></div>
      </template>
    </div>
  </div>

  <!-- Aviso discreto (no bloquea nada): aparece si al abrir la app se detecta una versión nueva. -->
  <div v-if="toastVisible" class="toast" role="status">
    <span>{{ t("upd.toast", { version: latestVersion ?? "" }) }}</span>
    <button class="btn btn--link" @click="openPanel(); dismissToast()">{{ t("upd.view") }}</button>
    <button class="errchip__x" :aria-label="t('upd.dismissToast')" @click="dismissToast">✕</button>
  </div>
</template>
