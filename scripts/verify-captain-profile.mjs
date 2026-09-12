import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanName, voyageNames, shipLabel } from '../src/captain-profile.js';
import { loadAuth, saveAuth, loadTabAuth, saveTabAuth, AUTH_KEY } from '../src/identity.js';
import { snapshotSave, acceptSave } from '../src/save.js';
import { resumeSnapshot } from '../src/voyage-checkpoint.js';

assert.equal(cleanName(null),null); assert.equal(cleanName({}),null);
assert.equal(cleanName('  L’Étoile\u0000 < >  '),'LÉtoile');
assert.equal(cleanName('Rose   Finch',24),'Rose Finch');
assert.equal(cleanName('x'.repeat(60),24).length,24);
assert.equal(voyageNames(null,null).shipName,'The Sea Rover');
assert.deepEqual(voyageNames({captainName:'Rose',shipName:'Silver Gull'},{name:'Different',shipName:'Other'}),{captainName:'Rose',shipName:'Silver Gull'});
assert(shipLabel('<b>Star</b>',{name:'Brig',guns:4},'Black Flag').includes('Brig'));
assert(!shipLabel('<b>Star</b>',{name:'Brig',guns:4},'Black Flag').includes('<'));
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)};};
const shared=storage(),tabA=storage(),tabB=storage();
const a={acct:'alpha',token:'a-token',name:'Rose',shipName:'Silver Gull'};
const b={acct:'beta',token:'b-token',name:'Jack',shipName:'Red Kite'};
saveTabAuth(shared,tabA,a); assert.equal(loadAuth(shared).shipName,'Silver Gull');
saveTabAuth(shared,tabB,b);
assert.equal(loadTabAuth(shared,tabA).acct,'alpha','other tab cannot redirect this captain');
assert.equal(loadTabAuth(shared,tabB).acct,'beta');
assert.equal(loadTabAuth(shared,storage()).acct,'beta','new tab inherits latest player');
saveTabAuth(shared,tabA,null); saveAuth(shared,b);
assert.equal(loadTabAuth(shared,tabA),null,'explicit signed-out tab stays signed out');
assert.equal(loadTabAuth(shared,tabB).acct,'beta');
for(const acct of ['','../guest','a'.repeat(81)]) {
  shared.setItem(AUTH_KEY,JSON.stringify({...a,acct})); assert.equal(loadAuth(shared),null);
}
const ship={x:1,z:2,yaw:0,trim:.5};
const checkpoint=snapshotSave(ship,2,{captainName:'Rose',shipName:'Silver Gull'});
const save=acceptSave(snapshotSave(ship,5,{captainName:'Rose',shipName:'Silver Gull',checkpoint,checkpointReturn:true}));
assert.deepEqual(voyageNames(resumeSnapshot(save),b),{captainName:'Rose',shipName:'Silver Gull'});
for(const file of ['src/captain-profile.js','src/title.js','src/identity.js'])
  assert(readFileSync(file,'utf8').split('\n').length<=300);
console.log('Captain profile: safe bounded names, saved identity, checkpoint names and independent tab logins passed.');
