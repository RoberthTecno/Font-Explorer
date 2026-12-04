<script setup lang="ts">
import { useLibrary } from "../composables/useLibrary";
import { previewChips } from "../data/mockFonts";
import { t, td } from "../i18n";

const { previewText } = useLibrary();
</script>

<template>
  <div class="previewbar">
    <input v-model="previewText" type="text" :placeholder="t('preview.placeholder')" :aria-label="t('preview.aria')" />
    <div class="chips">
      <button v-for="c in previewChips" :key="c.key" class="chip" @click="previewText = c.text">{{ td(`previewChip.${c.key}`) }}</button>
      <button class="chip chip--clear" :disabled="!previewText" @click="previewText = ''">{{ t("preview.clear") }}</button>
    </div>
  </div>
</template>
