<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';

const { offline = false } = defineProps<{ offline?: boolean }>();

const emit = defineEmits<{ leave: [] }>();

const { t } = useI18n();

const asking = shallowRef(false);
</script>

<template>
  <div class="leave">
    <template v-if="asking">
      <p class="leave__ask" role="alert">
        {{ t(offline ? 'leave.askOffline' : 'leave.ask') }}
      </p>
      <div class="leave__actions">
        <button
          type="button"
          class="leave__button leave__button--confirm"
          @click="emit('leave')"
        >
          {{ t(offline ? 'leave.confirmOffline' : 'leave.confirm') }}
        </button>
        <button type="button" class="leave__button" @click="asking = false">
          {{ t('leave.stay') }}
        </button>
      </div>
    </template>
    <button v-else type="button" class="leave__button" @click="asking = true">
      {{ t('leave.start') }}
    </button>
  </div>
</template>

<style scoped>
.leave {
  display: grid;
  gap: var(--space-3);
  justify-items: start;
}

.leave__ask {
  margin: 0;
  font-weight: 700;
}

.leave__actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-3);
}

.leave__button {
  min-block-size: var(--size-touch);
  padding: var(--space-2) var(--space-5);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-2);
  background: var(--color-surface);
  cursor: pointer;
}

.leave__button--confirm {
  border-color: var(--color-loss);
}
</style>
