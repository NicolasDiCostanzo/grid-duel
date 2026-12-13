<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';

const {
  text,
  label,
  copy = (value: string) => navigator.clipboard.writeText(value),
} = defineProps<{
  text: string;
  label: string;
  copy?: (text: string) => Promise<void>;
}>();

const { t } = useI18n();

const status = shallowRef<'copied' | 'failed' | null>(null);

async function copyText(): Promise<void> {
  try {
    await copy(text);
    status.value = 'copied';
  } catch {
    status.value = 'failed';
  }
}
</script>

<template>
  <div class="copy">
    <button type="button" class="copy__button" @click="copyText">
      {{ label }}
    </button>
    <p class="copy__status" role="status" aria-live="polite">
      {{
        status === 'copied'
          ? t('waiting.copied')
          : status === 'failed'
            ? t('waiting.copyFailed')
            : ''
      }}
    </p>
  </div>
</template>

<style scoped>
.copy {
  display: grid;
  justify-items: start;
  gap: var(--space-2);
}

.copy__button {
  min-block-size: var(--size-touch);
  padding: var(--space-2) var(--space-5);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-2);
  background: var(--color-surface);
  cursor: pointer;
}

.copy__status {
  min-block-size: 1.5em;
  margin: 0;
  color: var(--color-muted);
}
</style>
