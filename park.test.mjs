import test from 'node:test';
import assert from 'node:assert/strict';
import {syncPark} from './park-server.mjs';
import {stations} from './public/park.js';

const walk=(id)=>({x:stations[id].x,z:stations[id].z,yaw:0,height:0,action:id});
const room=()=>({tokens:['a','b'],midnight:5000000});

for(const id of Object.keys(stations)){
  test(id+' requires both players at the same stop, departs once and returns',()=>{
    const r=room();
    assert.equal(syncPark(r,0,walk(id),10000).trip,null);
    assert.equal(syncPark(r,1,{action:id},10100).trip,null);
    const first=syncPark(r,1,walk(id),10200).trip;
    assert.deepEqual(first,{id,start:11400});
    assert.deepEqual(syncPark(r,0,walk(id),10300).trip,first);
    assert.equal(syncPark(r,0,{},11400+stations[id].duration).trip,null);
  });
}
test('flying clears readiness and synchronizes altitude',()=>{
  const r=room();
  syncPark(r,0,walk('wheel'),10000);
  const airborne=syncPark(r,0,{...walk('wheel'),height:17},10100);
  assert.equal(airborne.people[0].height,17);
  assert.equal(airborne.people[0].ready,null);
  assert.equal(syncPark(r,1,walk('wheel'),10200).trip,null);
});
test('offline partner cannot be pulled onto a ride',()=>{
  const r=room();
  syncPark(r,1,walk('train'),10000);
  assert.equal(syncPark(r,0,walk('train'),20000).trip,null);
});
test('midnight show overrides a trip and releases both players',()=>{
  const r=room();
  syncPark(r,0,walk('wheel'),r.midnight-3000);
  syncPark(r,1,walk('wheel'),r.midnight-2000);
  assert.deepEqual(syncPark(r,1,{},r.midnight+30).trip,{id:'show',start:r.midnight});
  assert.equal(syncPark(r,0,{},r.midnight+13000).trip,null);
});
test('wheel keeps rotating across laps and lets either rider exit together',()=>{
  const r=room();
  syncPark(r,0,walk('wheel'),10000);
  const ride=syncPark(r,1,walk('wheel'),10100).trip;
  for(let t=11100;t<97000;t+=1000){
    assert.deepEqual(syncPark(r,0,{},t).trip,ride);
    assert.deepEqual(syncPark(r,1,{},t).trip,ride);
  }
  assert.deepEqual(syncPark(r,1,{action:'exit',tripStart:ride.start-1},98000).trip,ride);
  assert.equal(syncPark(r,1,{action:'exit',tripStart:ride.start},99000).trip,null);
  assert.equal(syncPark(r,0,{},99100).trip,null);
});
