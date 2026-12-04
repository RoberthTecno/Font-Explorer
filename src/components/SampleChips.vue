<script setup lang="ts">
import { SAMPLE_EN, SAMPLE_ES } from "../data/sampleTexts";
import { t } from "../i18n";
defineEmits<{ pick: [text: string] }>();
</script>

<template>
  <!-- Los nombres de idioma se escriben siempre en su propio idioma. -->
  <span class="samples" role="group" :aria-label="t('sample.aria')">
    <button class="fchip" @click="$emit('pick', SAMPLE_EN)">English</button>
    <button class="fchip" @click="$emit('pick', SAMPLE_ES)">Español</button>
  </span>
</template>
