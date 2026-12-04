function lineOutcome(event, elapsed, hold) {
  if (!event || elapsed < event.time || elapsed - event.time > hold) return null;
  const kmh = Math.round(Math.abs(event.speedChange || 0));
  if (event.result === 'fast') {
    const gain = Math.round(event.charge || 0);
    return {
      kind: 'fast',
      icon: 'check',
      label: 'SPRINT LINE',
      text: gain > 0 ? '+' + gain + '% boost' : 'Clean exit',
    };
  }
  if (event.result === 'wide') {
    return { kind: 'wide', icon: 'check', label: 'WIDE LINE', text: 'Clean exit' };
  }
  if (event.result === 'miss' && event.timePenalty > 0) {
    return {
      kind: 'bypass',
      icon: 'clock',
      label: 'BYPASSED',
      text: '+' + event.timePenalty.toFixed(2) + ' s',
    };
  }
  if (event.result === 'graze') {
    return {
      kind: 'graze',
      icon: 'clip',
      label: 'GATE CLIPPED',
      text: kmh ? '−' + kmh + ' km/h' : 'Lost speed',
    };
  }
  return null;
}

export function courseCall(state, lines) {
  const line = lines[state.flightLineIndex];
  const distance = line ? line.distance - state.distance : Infinity;
  const nextTurnIsClose = distance < (state.speed / 3.6) * 4;
  const outcome = lineOutcome(state.lastFlightLine, state.elapsed, nextTurnIsClose ? 0.7 : 1.4);
  if (outcome) return outcome;
  if (!line) return null;
  const lead = Math.max(360, Math.min(680, (state.speed / 3.6) * 6.3));
  if (distance < 0 || distance > lead) return null;
  const dx = line.fast.lateral - line.wide.lateral;
  const dy = line.fast.altitude - line.wide.altitude;
  const side = Math.abs(dx) > 0.13 ? (dx < 0 ? 'left' : 'right') : '';
  const height = Math.abs(dy) > 0.12 ? (dy > 0 ? 'high' : 'low') : '';
  const opposite = { left: 'right', right: 'left', high: 'low', low: 'high' };
  const fast = [height, side].filter(Boolean).join(' ');
  const wide = opposite[side || height] || 'outside';
  return {
    kind: 'fork',
    icon:
      side === 'left' ? 'forkLeft' : side === 'right' ? 'forkRight' : height === 'high' ? 'climb' : 'descend',
    label: 'FORK · ' + Math.ceil(distance / 20) * 20 + ' M',
    text: 'Sprint ' + (fast || 'inside') + ' · wide ' + wide,
  };
}

export function fastLineRecord(summary) {
  const lines = summary.flightLines;
  if (!lines) return null;
  const total = lines.fast + lines.wide + lines.graze + lines.miss;
  return total > 0 ? lines.fast + ' / ' + total : null;
}
