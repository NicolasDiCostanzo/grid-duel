<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { RoomError } from '../room/useRoomMatch';

defineProps<{ code: RoomError['code'] }>();

const emit = defineEmits<{ back: [] }>();

const { t } = useI18n();
</script>

<template>
  <section class="problem">
    <p class="problem__text" role="alert">
      {{ t(`room.errors['${code}']`) }}
    </p>
    <button type="button" class="problem__back" @click="emit('back')">
      {{ t('room.menu') }}
    </button>
  </section>
</template>

<style scoped>
.problem {
  display: grid;
  justify-items: start;
  gap: var(--space-3);
}

.problem__text {
  margin: 0;
  color: var(--color-loss);
  font-weight: 700;
}

.problem__back {
  min-block-size: var(--size-touch);
  padding: var(--space-2) var(--space-5);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-2);
  background: var(--color-surface);
  cursor: pointer;
}
</style>
