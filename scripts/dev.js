const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const processes = [];
let shuttingDown = false;

const isPortOpen = port =>
  new Promise(resolve => {
    const socket = net.createConnection({ host: '127.0.0.1', port });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });

const shutdown = (code = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  processes.forEach(child => {
    try {
      child.kill();
    } catch {}
  });
  process.exit(code);
};

const watchProcess = (label, child) => {
  processes.push(child);
  if (child.stdout) {
    child.stdout.on('data', chunk => process.stdout.write(`[${label}] ${chunk}`));
  }
  if (child.stderr) {
    child.stderr.on('data', chunk => process.stderr.write(`[${label}] ${chunk}`));
  }
  child.on('error', error => {
    console.error(`[CrisisMap ${label}] Process failed:`, error.message);
    shutdown(1);
  });
  child.on('exit', code => {
    if (!shuttingDown && code !== 0) shutdown(code || 1);
  });
};

const start = async () => {
  const childEnv = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };

  if (await isPortOpen(3001)) {
    console.log('[CrisisMap] Backend API already running on http://localhost:3001');
  } else {
    watchProcess(
      'API',
      spawn(process.execPath, ['index.js'], {
        cwd: path.join(projectRoot, 'server'),
        env: childEnv,
        stdio: ['ignore', 'pipe', 'pipe']
      })
    );
  }

  if (await isPortOpen(5173)) {
    console.log('[CrisisMap] Frontend Vite server already running on http://localhost:5173');
  } else {
    const viteBin = path.join(projectRoot, 'client', 'node_modules', 'vite', 'bin', 'vite.js');
    watchProcess(
      'WEB',
      spawn(process.execPath, [viteBin, '--port', '5173', '--host'], {
        cwd: path.join(projectRoot, 'client'),
        env: childEnv,
        stdio: ['ignore', 'pipe', 'pipe']
      })
    );
  }
};

start().catch(error => {
  console.error('[CrisisMap] Development launcher failed:', error.message);
  shutdown(1);
});

process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());
