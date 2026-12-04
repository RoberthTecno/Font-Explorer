<script setup lang="ts">
import { useLibrary } from "../composables/useLibrary";
import { t } from "../i18n";
const { compareIds, compareNotice, openCompare, clearCompare } = useLibrary();
</script>

<template>
  <div v-if="compareIds.length" class="selbar" role="region" :aria-label="t('selbar.aria')">
    <span><strong>{{ t("selbar.selected", { count: compareIds.length }) }}</strong></span>
    <button class="btn btn--primary" :disabled="compareIds.length < 2" @click="openCompare">{{ t("selbar.compare") }}</button>
    <button class="btn" @click="clearCompare">{{ t("selbar.clear") }}</button>
    <span v-if="compareIds.length < 2" class="muted">{{ t("selbar.needTwo") }}</span>
    <span v-if="compareNotice" class="scan__err" role="alert">{{ compareNotice }}</span>
  </div>
</template>
