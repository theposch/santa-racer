// A privacy-masked renderer name is common on mobile; preserve hardware WebGL in that case.
export function isSoftwareGPU(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) || '';
  return /swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver/i.test(renderer);
}
