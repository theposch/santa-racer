export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const centiseconds = Math.floor(Math.max(0, seconds) * 100 + 0.00001);
  const minutes = Math.floor(centiseconds / 6000);
  const wholeSeconds = String(Math.floor(centiseconds / 100) % 60).padStart(2, '0');
  const fraction = String(centiseconds % 100).padStart(2, '0');
  return `${minutes}:${wholeSeconds}.${fraction}`;
}
