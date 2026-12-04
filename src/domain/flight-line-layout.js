// Positions use the same signed lane and altitude coordinates as the flight controls.
function leg(id, name, distance, fastX, fastY, wideX, wideY, halfWidth = 5.8, halfHeight = 4.8) {
  return {
    id,
    name,
    distance,
    fast: { lateral: fastX, altitude: fastY, halfWidth, halfHeight },
    wide: { lateral: wideX, altitude: wideY, halfWidth: 10.4, halfHeight: 7.8 },
  };
}

export const LINE_LAYOUT = [
  leg('intake', 'Battersea entry', 350, -0.5, 0.37, 0.27, 0.46, 7.0, 5.9),
  leg('river-skim', 'River skim', 650, 0.48, 0.16, -0.37, 0.52, 6.5, 4.8),
  leg('pullout', 'Bridge exit', 975, -0.46, 0.59, 0.42, 0.38),
  leg('ferry-entry', 'Ferry slalom', 1760, 0.54, 0.49, -0.33, 0.44),
  leg('ferry-apex', 'Inside buoy', 1980, -0.42, 0.27, 0.4, 0.5),
  leg('ferry-exit', 'Wharf exit', 2230, 0.51, 0.42, -0.36, 0.53),
  leg('west-approach', 'Embankment dip', 2600, -0.49, 0.24, 0.4, 0.46),
  leg('parliament', 'Parliament sweep', 4330, -0.48, 0.33, 0.36, 0.52),
  leg('south-apex', 'South Bank switchback', 4580, 0.47, 0.24, -0.4, 0.49),
  leg('south-exit', 'South Bank rise', 4880, 0.57, 0.64, -0.28, 0.42),
  leg('printing-house', 'Printing House turn', 5900, -0.53, 0.56, 0.33, 0.43),
  leg('cathedral', 'Cathedral approach', 7140, 0.52, 0.66, -0.34, 0.45),
  leg('roof-entry', 'Roof ridge', 8300, -0.53, 0.63, 0.33, 0.48),
  leg('roof-exit', 'Roof chicane', 8580, 0.55, 0.5, -0.36, 0.68),
  leg('wharf-dive', 'Wharf dive', 9970, -0.47, 0.26, 0.43, 0.57),
  leg('tower-entry', 'Tower slalom', 10250, 0.54, 0.32, -0.38, 0.51),
  leg('tower-exit', 'Cable turn', 10560, -0.53, 0.49, 0.36, 0.38),
  leg('basin', 'Dock basin', 11810, -0.48, 0.28, 0.38, 0.53),
  leg('basin-exit', 'Crane alley', 12160, 0.54, 0.56, -0.32, 0.39),
  leg('home-straight', 'Home straight', 13700, -0.5, 0.27, 0.4, 0.5, 6.3, 5.1),
];

export function nearFlightLine(distance, margin) {
  return LINE_LAYOUT.some((line) => Math.abs(line.distance - distance) < margin);
}
