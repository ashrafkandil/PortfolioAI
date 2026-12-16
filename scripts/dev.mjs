import net from 'node:net';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

function configuredPort() {
  if (process.env.PORT) return Number(process.env.PORT);
  try {
    const line = fs.readFileSync('.env', 'utf8').match(/^\s*PORT\s*=\s*['"]?([^\r\n'"]+)/m);
    if (line) return Number(line[1].trim());
  } catch {
    // The .env file is optional.
  }
  return 3001;
}

function configuredWebPort() {
  if (process.env.VITE_PORT) return Number(process.env.VITE_PORT);
  try {
    const line = fs.readFileSync('.env', 'utf8').match(/^\s*VITE_PORT\s*=\s*['"]?([^\r\n'"]+)/m);
    if (line) return Number(line[1].trim());
  } catch {
    // The .env file is optional.
  }
  return 5173;
}

function portIsAvailable(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    const finish = (available) => {
      socket.destroy();
      resolve(available);
    };
    socket.setTimeout(400);
    socket.once('connect', () => finish(false));
    socket.once('timeout', () => finish(true));
    socket.once('error', () => finish(true));
  });
}

const requestedPort = configuredPort();
let apiPort = requestedPort;
while (apiPort < requestedPort + 100 && !(await portIsAvailable(apiPort))) apiPort += 1;
if (apiPort >= requestedPort + 100) throw new Error(`No free API port found near ${requestedPort}.`);

const requestedWebPort = configuredWebPort();
let webPort = requestedWebPort;
while (webPort < requestedWebPort + 100 && !(await portIsAvailable(webPort))) webPort += 1;
if (webPort >= requestedWebPort + 100) throw new Error(`No free Vite port found near ${requestedWebPort}.`);

if (apiPort !== requestedPort) {
  console.log(`API port ${requestedPort} is occupied; using ${apiPort} for this dev session.`);
}

if (webPort !== requestedWebPort) {
  console.log(`Vite port ${requestedWebPort} is occupied; using ${webPort} for this dev session.`);
}

const childEnv = { ...process.env, PORT: String(apiPort), VITE_PORT: String(webPort) };
const children = [
  spawn(process.execPath, ['--env-file-if-exists=.env', 'server/index.js'], {
    env: childEnv,
    stdio: 'inherit',
  }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], {
    env: childEnv,
    stdio: 'inherit',
  }),
];

let stopping = false;
function stop(signal = 'SIGTERM') {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill(signal);
}

process.once('SIGINT', () => stop('SIGINT'));
process.once('SIGTERM', () => stop('SIGTERM'));

let exitCode = 0;
for (const child of children) {
  child.once('error', (error) => {
    console.error(error);
    exitCode = 1;
    stop();
  });
  child.once('exit', (code) => {
    if (!stopping) {
      exitCode = code ?? 1;
      stop();
    }
  });
}

await new Promise((resolve) => {
  for (const child of children) child.once('exit', resolve);
});
process.exitCode = exitCode;
