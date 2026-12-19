<script setup lang="ts">
import { onBeforeUnmount, onMounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { secondsLeft } from '../match/countdown';

const TICK_MS = 250;

const { endsAt, message = 'match.timeLeft' } = defineProps<{
  endsAt: number | null;
  message?: string;
}>();

const { t } = useI18n();

const now = shallowRef(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;

onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now();
  }, TICK_MS);
});

onBeforeUnmount(() => clearInterval(timer));
</script>

<template>
  <p v-if="endsAt !== null" class="countdown" role="timer">
    {{ t(message, { seconds: secondsLeft(endsAt, now) }) }}
  </p>
</template>

<style scoped>
.countdown {
  margin: 0;
  color: var(--color-muted);
  font-variant-numeric: tabular-nums;
}
</style>
