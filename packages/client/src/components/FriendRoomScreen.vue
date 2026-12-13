<script setup lang="ts">
import type { BoardSize } from '@game/engine';
import { normalizeRoomCode } from '@game/protocol';
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';

const { initialCode = '' } = defineProps<{ initialCode?: string }>();

const emit = defineEmits<{
  create: [boardSize: BoardSize];
  join: [code: string];
  back: [];
}>();

const { t } = useI18n();

const boardSizes: readonly BoardSize[] = ['2x2', '2x3'];
const boardSize = shallowRef<BoardSize>('2x2');
const typed = shallowRef(initialCode);
const invalid = shallowRef(false);

function join(): void {
  const code = normalizeRoomCode(typed.value.trim());
  invalid.value = code === null;
  if (code !== null) {
    emit('join', code);
  }
}
</script>

<template>
  <div class="friend">
    <h2 class="friend__title">{{ t('friend.title') }}</h2>
    <form class="friend__create" @submit.prevent="emit('create', boardSize)">
      <fieldset class="friend__group">
        <legend>{{ t('friend.createTitle') }}</legend>
        <label v-for="size in boardSizes" :key="size" class="friend__choice">
          <input
            v-model="boardSize"
            type="radio"
            name="friend-board-size"
            :value="size"
          />
          {{ t(`start.boardSizes['${size}']`) }}
        </label>
        <button type="submit" class="friend__primary">
          {{ t('friend.create') }}
        </button>
      </fieldset>
    </form>
    <form class="friend__join" @submit.prevent="join">
      <fieldset class="friend__group">
        <legend>{{ t('friend.joinTitle') }}</legend>
        <label class="friend__field">
          {{ t('friend.code') }}
          <input
            v-model="typed"
            name="code"
            type="text"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            :aria-invalid="invalid"
            @input="invalid = false"
          />
        </label>
        <p v-if="invalid" class="friend__error" role="alert">
          {{ t('friend.invalidCode') }}
        </p>
        <button type="submit" class="friend__primary">
          {{ t('friend.join') }}
        </button>
      </fieldset>
    </form>
    <button type="button" class="friend__back" @click="emit('back')">
      {{ t('friend.back') }}
    </button>
  </div>
</template>

<style scoped>
.friend {
  display: grid;
  gap: var(--space-4);
}

.friend__title {
  margin: 0;
}

.friend__group {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: var(--space-3);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-2);
  background: var(--color-surface);
}

.friend__choice,
.friend__field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  min-block-size: var(--size-touch);
}

.friend__field input {
  flex: 1 1 8rem;
  min-block-size: var(--size-touch);
  padding-inline: var(--space-3);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-1);
  background: var(--color-cell);
  color: var(--color-text);
  font: inherit;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.friend__error {
  margin: 0;
  color: var(--color-loss);
  font-weight: 700;
}

.friend__primary {
  justify-self: start;
  min-block-size: var(--size-touch);
  padding: var(--space-2) var(--space-5);
  border: 0;
  border-radius: var(--radius-2);
  background: var(--color-accent);
  color: var(--color-accent-text);
  font-weight: 700;
  cursor: pointer;
}

.friend__back {
  justify-self: start;
  min-block-size: var(--size-touch);
  padding: var(--space-2) var(--space-5);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-2);
  background: var(--color-surface);
  cursor: pointer;
}
</style>
