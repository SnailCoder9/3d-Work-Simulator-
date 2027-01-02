// An installed app is often resumed rather than reopened: look for a new version each time, and reload if there is one.
navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' });

const FILES = [location.pathname, 'update.js', 'electricity.js', 'src/layout.js', 'src/circuit.js', 'src/solver.js', 'src/sense.js', 'src/intro.js', 'src/mission.js'];
const version = async () => (await Promise.all(FILES.map(async (file) => {
  const response = await fetch(file, { method: 'HEAD', cache: 'no-store' });
  if (!response.ok) throw new Error(file);
  return response.headers.get('etag') || response.headers.get('last-modified');
}))).join();

let running = version().catch(() => null);
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  try {
    const [before, now] = [await running, await version()];
    if (before && before !== now) location.reload();
    running = Promise.resolve(now);
  } catch { /* no network: keep playing */ }
});
