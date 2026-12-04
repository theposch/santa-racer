import assert from 'node:assert/strict';
import test from 'node:test';
import {createStageResolution} from '../src/render/stage-resolution.js';

function run(controller, count, milliseconds) {
  for (let i=0; i<count; i++) controller.sample(milliseconds);
  return controller.ratio;
}

test('keeps the original cap at 60 or 120 Hz and respects native pixel density',()=>{
  const high=createStageResolution(3,'balanced');
  assert.equal(high.ratio,1.25);
  assert.equal(run(high,1200,1000/60),1.25);
  assert.equal(run(high,1200,1000/120),1.25);
  assert.equal(createStageResolution(.8,'balanced').ratio,.8);
  assert.equal(createStageResolution(2,'performance').ratio,.85);
});

test('sustained slow rendering scales down, then respects both preset minima',()=>{
  for (const [preset,floor] of [['balanced',.70],['performance',.55]]) {
    const c=createStageResolution(3,preset);
    const initial=c.ratio;
    run(c,35,33.33);
    assert.equal(c.ratio,initial,'one slow burst should not lower quality');
    run(c,90,33.33);
    assert.ok(c.ratio<initial && c.ratio>=floor);
    assert.equal(run(c,1500,38),floor);
  }
});

test('a fast run restores resolution gradually, without oscillating around the frame budget',()=>{
  const c=createStageResolution(3,'balanced');
  run(c,800,45);
  const low=c.ratio;
  run(c,180,16.67);
  assert.equal(c.ratio,low,'recovery should take longer than a few seconds');
  run(c,280,16.67);
  assert.ok(c.ratio>low && c.ratio<1.25);
  const current=c.ratio;
  run(c,1200,19.9);
  assert.equal(c.ratio,current);
  assert.equal(run(c,3000,16.67),1.25);
});

test('loading, pause, invalid intervals and occasional long frames cannot reduce quality',()=>{
  const c=createStageResolution(2,'balanced');
  for(let i=0;i<8;i++){
    run(c,20,38);
    c.sample(0); // launch, countdown, or first frame after resume
    c.sample(2500);
    c.sample(NaN);
    run(c,120,16.67);
    c.sample(98);
  }
  assert.equal(c.ratio,1.25);
  assert.equal(run(createStageResolution(.51,'performance'),500,55),.51);
});

test('a minority of slow frames does not lower sharpness on an otherwise smooth stage',()=>{
  const c=createStageResolution(2,'balanced');
  for(let i=0;i<480;i++) c.sample(i%11===0?37:16.67);
  assert.equal(c.ratio,1.25);
});
