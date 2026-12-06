<script setup lang="ts">
import App from '@game/client/src/App.vue';
import { getIdentity } from '@game/client/src/identity/identity';
import { createWorkerBotRunner } from '@game/client/src/solo/runners';

getIdentity().current();

const options = { runner: createWorkerBotRunner() };
</script>

<template>
  <App :options="options" />
</template>
