<script setup lang="ts">
import App from '@game/client/src/App.vue';
import { getIdentity } from '@game/client/src/identity/identity';
import { roomConfigFrom } from '@game/client/src/room/config';
import { createWorkerBotRunner } from '@game/client/src/solo/runners';

const token = getIdentity().current();

const options = { runner: createWorkerBotRunner() };
const room = roomConfigFrom({
  serverUrl: import.meta.env.PUBLIC_SERVER_URL,
  token,
  location: window.location,
});
</script>

<template>
  <App :options="options" :room="room" />
</template>
