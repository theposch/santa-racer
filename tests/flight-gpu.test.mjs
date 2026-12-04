import assert from 'node:assert/strict';
import test from 'node:test';
import {isSoftwareGPU} from '../src/render/flight-gpu.js';

test('selects the lightweight scene only for identifiable software graphics',()=>{
 const gpu=name=>({getExtension:()=>({UNMASKED_RENDERER_WEBGL:5}),getParameter:()=>name});
 for(const name of ['ANGLE (Google, Vulkan SwiftShader Device (Subzero))','Mesa llvmpipe','Microsoft Basic Render Driver','softpipe']) assert.equal(isSoftwareGPU(gpu(name)),true);
 for(const name of ['Apple A15 GPU','Adreno (TM) 730','Mali-G78','ANGLE (Intel Iris Xe, D3D11)']) assert.equal(isSoftwareGPU(gpu(name)),false);
 assert.equal(isSoftwareGPU({getExtension:()=>null,getParameter:()=> 'WebKit WebGL'}),false);
});
