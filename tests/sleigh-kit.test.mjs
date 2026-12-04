import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(spec, ctx, next) {
  return next(spec.startsWith('/vendor/') ? new URL('../public'+spec,import.meta.url).href : spec,ctx);
}});
const {buildSleigh} = await import('../src/render/sleigh.js');
const {KIT_SOCKETS} = await import('../src/render/sleigh-kits.js');
const {PARTS,SLOTS} = await import('../src/domain/catalog.js');

function inspect(equipped) {
  const model=buildSleigh({equipped},{driver:false,batch:false});
  model.updateMatrixWorld(true);
  for(const slot of SLOTS){
    const socket=model.getObjectByName('Socket.'+slot);
    assert.ok(socket,'Missing '+slot+' mount');
    assert.deepEqual(socket.position.toArray(),KIT_SOCKETS[slot].origin);
    const id=equipped[slot]??'stock-'+slot;
    const variant=socket.children.find(p=>p.userData.partId===id);
    assert.ok(variant?.children.length>0,'Empty '+id);
    const mounts=KIT_SOCKETS[slot].feet;
    for(let i=0;i<mounts.length;i++){
      const fixed=socket.getObjectByName('Receiver.'+slot+'.'+i);
      const installed=variant.getObjectByName('Foot.'+slot+'.'+i);
      assert.ok(fixed && installed,'Unpaired '+id+' mounting foot '+i);
      const y=o=>o.matrixWorld.elements[13];
      assert.ok(Math.abs(y(fixed)-.011 - (y(installed)+.011))<1e-6,id+' receiver mating gap');
      for(const axis of [12,14]) assert.ok(Math.abs(fixed.matrixWorld.elements[axis]-installed.matrixWorld.elements[axis])<1e-6);
    }
  }
}
test('all 15 real interchangeable assemblies register at the five mounts',()=>{
 const profiles=[{},...Array.from({length:2},(_,i)=>Object.fromEntries(SLOTS.map(slot=>[slot,PARTS.filter(p=>p.slot===slot&&p.price>0)[i].id])))];
 for(const profile of profiles)inspect(profile);
});
test('mixed loadout fits with independent stock and upgraded mounts',()=>{
 inspect({drive:'longstride',runners:'carvers',gear:'quickrack'});
 inspect({harness:'snapline',booster:'afterglow'});
});

test('switching drive leaves the equipped booster assembly intact',()=>{
  const signature=drive=>{
    const vehicle=buildSleigh({equipped:{drive,booster:'afterglow'}},{driver:false,batch:false});
    const part=vehicle.getObjectByName('Part.afterglow');
    return part.children.map(piece=>[
      piece.name,piece.geometry.type,piece.geometry.attributes.position.count,...piece.position.toArray()
    ]);
  };
  assert.deepEqual(signature('stock-drive'),signature('quickstart'));
  assert.deepEqual(signature('stock-drive'),signature('longstride'));
});
