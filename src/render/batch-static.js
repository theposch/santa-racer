import * as T from '/santa-racer/vendor/three.module.js';

// Preserve the authored normals while batching hundreds of little fittings for mobile.
export function batchStatic(group) {
  group.updateMatrixWorld(true);
  const batches = new Map(),
    sources = new Set();
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    const geom = obj.geometry,
      position = geom.getAttribute('position'),
      normal = geom.getAttribute('normal');
    const key = obj.material,
      batch = batches.get(key) || { positions: [], normals: [], uvs: [], indices: [] };
    batches.set(key, batch);
    const offset = batch.positions.length / 3,
      matrix = obj.matrixWorld,
      nm = new T.Matrix3().getNormalMatrix(matrix),
      p = new T.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix);
      batch.positions.push(p.x, p.y, p.z);
    }
    for (let i = 0; i < normal.count; i++) {
      p.fromBufferAttribute(normal, i).applyNormalMatrix(nm);
      batch.normals.push(p.x, p.y, p.z);
    }
    for (let i = 0; i < position.count; i++) {
      if(geom.userData.authoredUV && geom.attributes.uv) {
        batch.uvs.push(geom.attributes.uv.getX(i),geom.attributes.uv.getY(i));
        continue;
      }
      const j = (offset + i) * 3,
        x = batch.positions[j],
        y = batch.positions[j + 1],
        z = batch.positions[j + 2];
      const nx = Math.abs(batch.normals[j]),
        ny = Math.abs(batch.normals[j + 1]),
        nz = Math.abs(batch.normals[j + 2]);
      if (ny > nx && ny > nz) batch.uvs.push(z * 0.9, x * 0.9);
      else if (nz > nx) batch.uvs.push(x * 0.9, y * 0.9);
      else batch.uvs.push(z * 0.9, y * 0.9);
    }
    const index = geom.getIndex();
    for (let i = 0; i < (index?.count ?? position.count); i++)
      batch.indices.push(offset + (index?.getX(i) ?? i));
    sources.add(geom);
  });
  group.clear();
  for (const [material, { positions, normals, uvs, indices }] of batches) {
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geom.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geom.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeBoundingSphere();
    const obj = new T.Mesh(geom, material);
    obj.castShadow = true;
    obj.receiveShadow = true;
    group.add(obj);
  }
  sources.forEach((geom) => geom.dispose());
  return group;
}
