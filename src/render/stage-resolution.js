// Sample wall-clock intervals across an entire second. A single texture upload
// or browser scheduling hitch should not resize the drawing buffer and bloom targets.
export function createStageResolution(deviceRatio, preset) {
  const performanceMode = preset === 'performance';
  const nativeRatio = Number.isFinite(deviceRatio) && deviceRatio > 0 ? deviceRatio : 1;
  const maximum = Math.min(nativeRatio, performanceMode ? .85 : 1.25);
  const minimum = Math.min(maximum, performanceMode ? .55 : .70);
  let ratio = maximum;
  let elapsed = 0, frames = 0, slow = 0, fast = 0;
  let slowWindows = 0, fastWindows = 0;

  function clearWindow() {
    elapsed = frames = slow = fast = 0;
  }
  return {
    get ratio() { return ratio; },
    sample(frameMs) {
      if (!(frameMs > 0 && frameMs <= 450)) {
        // Loading, a hidden tab, or first frame after resume breaks the streak.
        clearWindow();
        slowWindows = fastWindows = 0;
        return ratio;
      }
      elapsed += frameMs;
      frames++;
      if (frameMs > 22) slow++;
      if (frameMs < 18.5) fast++;
      if (elapsed < 1000 || frames < 8) return ratio;
      slowWindows = slow >= frames * .35 ? slowWindows + 1 : 0;
      fastWindows = fast >= frames * .90 ? fastWindows + 1 : 0;
      clearWindow();
      // Downshift after two poor windows; only reclaim quality after six healthy ones.
      if (slowWindows >= 2) {
        ratio = Math.max(minimum, Math.round((ratio - .15) * 100) / 100);
        slowWindows = 0;
      } else if (fastWindows >= 6) {
        ratio = Math.min(maximum, Math.round((ratio + .15) * 100) / 100);
        fastWindows = 0;
      }
      return ratio;
    },
  };
}
