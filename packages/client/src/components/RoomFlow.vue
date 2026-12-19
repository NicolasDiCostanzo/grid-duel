<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { joinLink } from '../room/links';
import type { RoomConfig } from '../room/config';
import { useRoomMatch } from '../room/useRoomMatch';
import FriendRoomScreen from './FriendRoomScreen.vue';
import LeaveMatch from './LeaveMatch.vue';
import MatchScreen from './MatchScreen.vue';
import MoveCountdown from './MoveCountdown.vue';
import ResultScreen from './ResultScreen.vue';
import RoomErrorPanel from './RoomErrorPanel.vue';
import RoundEndPanel from './RoundEndPanel.vue';
import WaitingRoom from './WaitingRoom.vue';

const { room } = defineProps<{ room: RoomConfig }>();

const emit = defineEmits<{ exit: [] }>();

const { t } = useI18n();

const match = useRoomMatch({
  serverUrl: room.serverUrl,
  token: room.token,
  createSocket: room.createSocket,
});

function leave(): void {
  match.leaveRoom();
  emit('exit');
}
</script>

<template>
  <h1 v-if="match.phase.value !== 'over'" class="flow__title">
    {{ t('product.name') }}
  </h1>
  <p v-if="match.reconnecting.value" class="flow__notice" role="status">
    {{ t('room.reconnecting') }}
  </p>
  <FriendRoomScreen
    v-if="match.phase.value === 'idle'"
    :initial-code="room.joinCode ?? ''"
    @create="match.create"
    @join="match.join"
    @back="emit('exit')"
  />
  <RoomErrorPanel
    v-else-if="match.phase.value === 'error' && match.error.value"
    :code="match.error.value.code"
    @back="leave"
  />
  <template
    v-else-if="
      match.phase.value === 'connecting' || match.phase.value === 'waiting'
    "
  >
    <p v-if="match.phase.value === 'connecting'" role="status">
      {{ t('room.connecting') }}
    </p>
    <WaitingRoom
      v-else-if="match.code.value"
      :code="match.code.value"
      :link="joinLink(room.shareUrl, match.code.value)"
    />
    <button type="button" class="flow__leave" @click="leave">
      {{ t('room.menu') }}
    </button>
  </template>
  <ResultScreen
    v-else-if="match.phase.value === 'over' && match.result.value"
    :result="match.result.value"
    :rematch="false"
    @menu="leave"
  />
  <template v-else-if="match.view.value">
    <RoundEndPanel
      v-if="match.summary.value"
      :summary="match.summary.value"
      :gate="match.gate.value"
      @next="match.nextRound"
    />
    <p v-if="match.error.value" class="flow__notice" role="alert">
      {{ t(`room.errors['${match.error.value.code}']`) }}
    </p>
    <MoveCountdown
      v-if="!match.reconnecting.value"
      :ends-at="match.moveEndsAt.value"
    />
    <MoveCountdown
      v-if="!match.reconnecting.value && match.gate.value"
      :ends-at="match.gateEndsAt.value"
      message="roundEnd.countdown"
    />
    <MoveCountdown
      v-if="
        !match.reconnecting.value && match.opponentConnected.value === false
      "
      :ends-at="match.opponentReturnBy.value"
      message="match.opponentReturn"
    />
    <div :inert="match.reconnecting.value || match.gate.value !== null">
      <MatchScreen
        :view="match.view.value"
        :thinking="
          match.view.value.currentPlayer !== null &&
          match.view.value.currentPlayer !== match.view.value.player
        "
        :opponent-connected="match.opponentConnected.value"
        @play="match.play"
      />
    </div>
    <LeaveMatch :offline="match.reconnecting.value" @leave="leave" />
  </template>
</template>

<style scoped>
.flow__title {
  margin: 0;
  font-size: var(--font-size-title);
}

.flow__notice {
  margin: 0;
  color: var(--color-loss);
  font-weight: 700;
}

.flow__leave {
  justify-self: start;
  min-block-size: var(--size-touch);
  padding: var(--space-2) var(--space-5);
  border: 2px solid var(--color-border);
  border-radius: var(--radius-2);
  background: var(--color-surface);
  cursor: pointer;
}
</style>
