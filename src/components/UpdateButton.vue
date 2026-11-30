<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import Icon from "./Icon.vue";
import { isTauri } from "../services/fontService";
import { useUpdater } from "../composables/useUpdater";

const { status, latestVersion, currentVersion, errorMessage, panelOpen, toastVisible,
  openPanel, closePanel, checkNow, installNow, dismissToast } = useUpdater();

const wrap = ref<HTMLElement | null>(null);
const hasUpdate = computed(() => status.value === "available");
const label = computed(() => (hasUpdate.value ? `Update available: version ${latestVersion.value}` : "Check for updates"));

const outside = (e: PointerEvent) => { if (panelOpen.value && !wrap.value?.contains(e.target as Node)) closePanel(); };
const esc = (e: KeyboardEvent) => { if (e.key === "Escape") closePanel(); };
onMounted(() => { window.addEventListener("pointerdown", outside); window.addEventListener("keydown", esc); });
onBeforeUnmount(() => { window.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", esc); });
</script>

<template>
  <div ref="wrap" class="legend-wrap">
    <button
      class="icon-btn icon-btn--rel" :disabled="!isTauri" :aria-label="label" :aria-expanded="panelOpen"
      :title="isTauri ? label : 'Available in the desktop app'" @click="panelOpen ? closePanel() : openPanel()"
    >
      <Icon :name="hasUpdate ? 'download' : 'refresh'" />
      <span v-if="hasUpdate" class="update-dot" aria-hidden="true" />
    </button>

    <div v-if="panelOpen" class="legend updater" role="dialog" aria-label="Updates">
      <p v-if="status === 'checking'">Checking for updates…</p>

      <template v-else-if="status === 'available'">
        <p><strong>Version {{ latestVersion }} is available.</strong></p>
        <p v-if="currentVersion" class="muted">You have version {{ currentVersion }}.</p>
        <p class="muted">FontExplorer closes while the update installs.</p>
        <div class="updater__actions">
          <button class="btn btn--primary" @click="installNow">Update now</button>
          <button class="btn" @click="closePanel">Later</button>
        </div>
      </template>

      <p v-else-if="status === 'installing'">Downloading and installing… FontExplorer will close.</p>
      <p v-else-if="status === 'installed'">Update installed. Restart FontExplorer to use the new version.</p>

      <template v-else-if="status === 'error'">
        <p><strong>Couldn't check for updates.</strong></p>
        <p class="muted updater__error">{{ errorMessage }}</p>
        <div class="updater__actions"><button class="btn" @click="checkNow">Try again</button></div>
      </template>

      <template v-else>
        <p><strong>You're up to date.</strong></p>
        <p v-if="currentVersion" class="muted">FontExplorer version {{ currentVersion }}</p>
        <div class="updater__actions"><button class="btn" @click="checkNow">Check again</button></div>
      </template>
    </div>
  </div>

  <!-- Aviso discreto (no bloquea nada): aparece si al abrir la app se detecta una versión nueva. -->
  <div v-if="toastVisible" class="toast" role="status">
    <span>Update available: <strong>v{{ latestVersion }}</strong></span>
    <button class="btn btn--link" @click="openPanel(); dismissToast()">View</button>
    <button class="errchip__x" aria-label="Dismiss notification" @click="dismissToast">✕</button>
  </div>
</template>
