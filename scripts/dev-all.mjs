import { spawn } from 'node:child_process';

const SERVER_PORT = 8787;
const SERVER_URL = `http://localhost:${SERVER_PORT}`;

const run = (script, env, args = []) =>
  spawn('npm', ['run', script, '--', ...args], {
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });

const children = [
  run('dev:server', { WRANGLER_SEND_METRICS: 'false' }, [
    '--port',
    String(SERVER_PORT),
  ]),
  run('dev', { VITE_SERVER_URL: SERVER_URL }),
];

const stop = (code) => {
  children.forEach((child) => child.kill());
  process.exit(code);
};

children.forEach((child) => child.on('exit', (code) => stop(code ?? 1)));
['SIGINT', 'SIGTERM'].forEach((signal) => process.on(signal, () => stop(0)));
