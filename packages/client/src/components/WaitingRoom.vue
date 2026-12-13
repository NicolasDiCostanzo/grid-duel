<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import CopyButton from './CopyButton.vue';

defineProps<{ code: string; link: string }>();

const { t } = useI18n();
</script>

<template>
  <section class="waiting">
    <h2 class="waiting__title">{{ t('waiting.title') }}</h2>
    <p class="waiting__label">{{ t('waiting.code') }}</p>
    <p class="waiting__code">{{ code }}</p>
    <CopyButton :text="code" :label="t('waiting.copyCode')" />
    <p class="waiting__label">{{ t('waiting.link') }}</p>
    <p class="waiting__link">{{ link }}</p>
    <CopyButton :text="link" :label="t('waiting.copyLink')" />
  </section>
</template>

<style scoped>
.waiting {
  display: grid;
  gap: var(--space-3);
}

.waiting__title {
  margin: 0;
}

.waiting__label {
  margin: 0;
  color: var(--color-muted);
}

.waiting__code {
  margin: 0;
  font-size: var(--font-size-title);
  font-weight: 700;
  letter-spacing: 0.15em;
}

.waiting__link {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
