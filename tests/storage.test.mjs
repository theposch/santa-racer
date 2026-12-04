import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserStore,createGarage} from '../src/domain/index.js';

test('an initially denied database open selects one persistent fallback for the session', async t=>{
  const storage = new Map();
  let opens=0;
  for(const [name,value] of Object.entries({
    indexedDB:{
      open() {
        opens++;
        const request = {error:new DOMException('Database access denied','SecurityError')};
        queueMicrotask(()=>request.onerror());
        return request;
      }
    },
    localStorage:{
      getItem:key=>storage.get(key)??null,
      setItem:(key,value)=>storage.set(key,value)
    }
  })){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>old?Object.defineProperty(globalThis,name,old):delete globalThis[name]);
  }
  const garage=createGarage(createBrowserStore());
  await Promise.all([garage.loadProfile(),garage.loadProfile()]);
  await garage.setFinish('trim','silver');
  assert.equal((await garage.loadProfile()).finishes.trim,'silver');
  assert.equal(opens,1);
  const reopened=createGarage(createBrowserStore());
  assert.equal((await reopened.loadProfile()).finishes.trim,'silver');
  assert.equal(opens,1);
});
