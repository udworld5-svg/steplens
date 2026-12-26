// Start `vite preview` for scripts that need the production build.
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

export async function startPreview(port = 4173) {
  const child = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    stdio: 'ignore',
    detached: false,
  });
  const url = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return { url, stop: () => child.kill('SIGTERM') };
    } catch {
      /* not ready yet */
    }
    await sleep(500);
  }
  child.kill('SIGTERM');
  throw new Error('Preview server did not start on ' + url + '. Run `npm run build` first.');
}
