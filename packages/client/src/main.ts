import { createApp } from 'vue';
import App from './App.vue';
import { getIdentity } from './identity/identity';
import { createAppI18n } from './i18n';
import { roomConfigFrom } from './room/config';
import { createWorkerBotRunner } from './solo/runners';
import './styles/tokens.css';
import './styles/base.css';

const i18n = createAppI18n();
document.title = i18n.global.t('product.name');

const token = getIdentity().current();
const room = roomConfigFrom({
  serverUrl: import.meta.env.VITE_SERVER_URL,
  token,
  location: window.location,
});

createApp(App, { options: { runner: createWorkerBotRunner() }, room })
  .use(i18n)
  .mount('#app');
