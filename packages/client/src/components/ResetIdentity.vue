<script setup lang="ts">
import { nextTick, shallowRef, useId, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { getIdentity, type Identity } from '../identity/identity';

const { identity = getIdentity() } = defineProps<{ identity?: Identity }>();

const { t } = useI18n();

const questionId = useId();
const asking = shallowRef(false);
const done = shallowRef(false);
const resetButton = useTemplateRef<HTMLButtonElement>('resetButton');
const cancelButton = useTemplateRef<HTMLButtonElement>('cancelButton');

async function ask(): Promise<void> {
  done.value = false;
  asking.value = true;
  await nextTick();
  cancelButton.value?.focus();
}

async function close(): Promise<void> {
  asking.value = false;
  await nextTick();
  resetButton.value?.focus();
}

function confirm(): void {
  identity.reset();
  done.value = true;
  void close();
}
</script>

<template>
  <div class="reset">
    <button ref="resetButton" type="button" class="reset__button" @click="ask">
      {{ t('identity.reset') }}
    </button>
    <div
      v-if="asking"
      class="reset__ask"
      role="group"
      :aria-labelledby="questionId"
      @keydown.esc="close"
    >
      <p :id="questionId" class="reset__question">
        {{ t('identity.confirm') }}
      </p>
      <button type="button" class="reset__yes" @click="confirm">
        {{ t('identity.yes') }}
      </button>
      <button
        ref="cancelButton"
        type="button"
        class="reset__cancel"
        @click="close"
      >
        {{ t('identity.cancel') }}
      </button>
    </div>
    <p class="reset__status" role="status" aria-live="polite">
      {{ done ? t('identity.done') : '' }}
    </p>
  </div>
</template>

<style scoped>
.reset {
  display: grid;
  justify-items: start;
  gap: var(--space-3);
}

.reset__button,
.reset__yes,
.reset__cancel {
  padding: var(--space-2) var(--space-4);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-2);
  background: var(--color-surface);
  cursor: pointer;
}

.reset__yes {
  border-color: var(--color-loss);
}

.reset__ask {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
  padding: var(--space-3);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-2);
  background: var(--color-surface);
}

.reset__question {
  flex-basis: 100%;
  margin: 0;
}

.reset__status {
  min-block-size: 1.5em;
  margin: 0;
  color: var(--color-muted);
}
</style>
