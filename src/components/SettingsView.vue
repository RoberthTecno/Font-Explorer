<script setup lang="ts">
import { computed, onMounted } from "vue";
import { isTauri } from "../services/fontService";
import { useLibrary } from "../composables/useLibrary";
import { useUpdater } from "../composables/useUpdater";
import { LOCALES, locale, t, td } from "../i18n";

const { lastScan, scanning, rescan, previewSize, previewText, viewMode, resetPreferences, theme, checkUpdates } = useLibrary();
const { status, currentVersion, statusText, checkNow, installNow, loadCurrentVersion } = useUpdater();
const when = computed(() => (lastScan.value ? new Date(lastScan.value.scannedAt * 1000).toLocaleString(locale.value) : t("set.never")));
onMounted(loadCurrentVersion);
</script>

<template>
  <section class="settings">
    <h2>{{ t("set.appearance") }}</h2>
    <label class="settings__row">
      <span>{{ t("set.theme") }}</span>
      <select v-model="theme" :aria-label="t('set.theme')">
        <option value="light">{{ t("set.theme.light") }}</option>
        <option value="dark">{{ t("set.theme.dark") }}</option>
        <option value="system">{{ t("set.theme.system") }}</option>
      </select>
    </label>
    <label class="settings__row">
      <span>{{ t("set.language") }}</span>
      <!-- Cada idioma aparece con su propio nombre. -->
      <select v-model="locale" :aria-label="t('set.language')">
        <option v-for="l in LOCALES" :key="l.id" :value="l.id">{{ l.name }}</option>
      </select>
    </label>

    <h2>{{ t("set.previewDefaults") }}</h2>
    <label class="settings__row">
      <span>{{ t("set.textSize") }}</span>
      <input v-model.number="previewSize" type="range" min="16" max="72" :aria-label="t('set.defaultSizeAria')" />
      <output>{{ previewSize }} px</output>
    </label>
    <label class="settings__row">
      <span>{{ t("set.text") }}</span>
      <input v-model="previewText" type="text" :placeholder="t('set.textPlaceholder')" :aria-label="t('set.defaultTextAria')" />
    </label>
    <label class="settings__row">
      <span>{{ t("set.layout") }}</span>
      <select v-model="viewMode" :aria-label="t('set.layoutAria')">
        <option value="grid">{{ t("set.grid") }}</option>
        <option value="list">{{ t("set.list") }}</option>
      </select>
    </label>
    <button class="btn" @click="resetPreferences">{{ t("set.reset") }}</button>
    <p class="settings__note">{{ isTauri ? t("set.saved") : t("set.notSaved") }}</p>

    <h2>{{ t("set.updates") }}</h2>
    <dl>
      <dt>{{ t("set.currentVersion") }}</dt><dd>{{ currentVersion ? `v${currentVersion}` : "—" }}</dd>
      <dt>{{ t("set.status") }}</dt><dd>{{ statusText }}</dd>
    </dl>
    <label class="check"><input v-model="checkUpdates" type="checkbox" /> {{ t("set.checkOnStart") }}</label>
    <div class="settings__buttons">
      <button class="btn" :disabled="!isTauri || status === 'checking' || status === 'installing'" @click="checkNow">{{ t("upd.check") }}</button>
      <button v-if="status === 'available'" class="btn btn--primary" @click="installNow">{{ t("upd.now") }}</button>
    </div>

    <h2>{{ t("set.fonts") }}</h2>
    <dl>
      <dt>{{ t("set.lastScan") }}</dt>
      <dd>{{ when }}<template v-if="lastScan"> · {{ (lastScan.durationMs / 1000).toFixed(1) }} s</template></dd>
      <dt>{{ t("set.filesRead") }}</dt>
      <dd>
        {{ lastScan ? t("set.filesReadValue", { ok: lastScan.filesOk, total: lastScan.filesTotal, skipped: lastScan.filesSkipped }) : "—" }}
        <template v-if="lastScan?.filesReused"> · {{ t("set.reused", { count: lastScan.filesReused }) }}</template>
      </dd>
    </dl>
    <button class="btn" :disabled="!isTauri || scanning" @click="rescan">{{ t("set.rescan") }}</button>

    <details v-if="lastScan?.errors.length" class="settings__errors">
      <summary>{{ t("set.viewErrors", { count: lastScan.errors.length }) }}</summary>
      <ul class="scan__list">
        <li v-for="e in lastScan.errors" :key="e.path">
          <strong>{{ e.fileName }}</strong> — {{ td(`scan.kind.${e.kind}`, undefined, e.kind) }}<template v-if="e.kind !== 'missing' && e.message">: {{ e.message }}</template>
          <span class="scan__path">{{ e.path }}</span>
        </li>
      </ul>
    </details>
  </section>
</template>
