const basic = [
  ['Top speed', 'topSpeed', 'km/h', 0, 340],
  ['Acceleration', 'acceleration', 'm/s²', 1, 21, 3.6],
  ['Boost duration', 'boostSeconds', 's', 1, 5],
];
const bySlot = {
  drive: ['Boost thrust', 'boostSpeed', 'km/h', 0, 160],
  runners: ['Turn response', 'turn', '×', 2, 1.5],
  booster: ['Boost thrust', 'boostSpeed', 'km/h', 0, 160],
  harness: ['Wind stability', 'windResistance', '×', 2, 2],
  gear: ['Release delay', 'releaseDelay', 's', 2, 0.3],
};
export function statGauges(fitted, preview, slot) {
  return [...basic, bySlot[slot] ?? bySlot.drive].map(([name, key, unit, digits, max, divisor = 1]) => {
    const value = preview[key] / divisor,
      difference = Number(((preview[key] - fitted[key]) / divisor).toFixed(digits));
    return {
      name,
      unit,
      value: value.toFixed(digits),
      fraction: Math.min(1, value / max),
      delta: difference ? (difference > 0 ? '+' : '') + difference.toFixed(digits) : '',
      improved: key === 'releaseDelay' ? difference < 0 : difference > 0,
    };
  });
}
export function drawGauge({ name, value, delta, improved, unit, fraction }) {
  const change = delta ? `<em class="${improved ? 'gr-gain' : 'gr-loss'}">${delta}</em>` : '';
  return `<div class="gr-gauge"><div><span>${name}</span><strong>${change} ${value} <small>${unit}</small></strong></div><i style="--gr-fill:${Math.round(fraction * 100)}%"></i></div>`;
}
