const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
for(const file of ['src/App.tsx','app.js']) {
 test(file+' isolates stale votes, login and database sync without deleting other data',()=>{
  const code=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const data=new Map(Object.entries({
   cp_votes:JSON.stringify({eliminate:9,permit:4,undecided:12}),
   cp_vote_ledger:JSON.stringify({'Lot 1':'eliminate'}),
   'vote_Lot 1':JSON.stringify('eliminate'),
   cp_user:JSON.stringify({name:'Previous Administrator'}),
   cp_db_api_base_url:JSON.stringify('https://old.example.test'),
   cp_last_db_sync_at:JSON.stringify('old'),
   cp_last_shared_refresh_cursor:JSON.stringify('old'),
   cp_owner_activity:JSON.stringify({'Lot 1':{name:'Resident',commented:true,voteChoice:'eliminate',votedAt:'old'}}),
   cp_user_directory:JSON.stringify([{name:'Resident'}]),
   cp_primary_voter_registry:JSON.stringify({'Lot 1':{name:'Resident'}}),
   cp_comments:JSON.stringify([{text:'preserve'}])
  }));
  const original=new Map(data);
  const storage={get length(){return data.size},key:i=>[...data.keys()][i]??null,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
  const start=code.indexOf('const RESET_STORAGE_PREFIX')>=0?code.indexOf('const RESET_STORAGE_PREFIX'):code.indexOf('var RESET_STORAGE_PREFIX');
  const end=code.indexOf('todayLabel =',start);
  const definitions=code.slice(start,code.lastIndexOf('\n',end));
  const context=vm.createContext({localStorage:storage});
  vm.runInContext(definitions+'\nthis.store=store;',context);
  const store=context.store;
  for(const k of ['cp_votes','cp_vote_ledger','vote_Lot 1','cp_user','cp_db_api_base_url','cp_last_db_sync_at','cp_last_shared_refresh_cursor']){
   assert.equal(store.get(k),null,k); assert.ok(!store.keys().includes(k),k);
  }
  assert.deepEqual(JSON.parse(store.raw('cp_owner_activity')),{'Lot 1':{name:'Resident',commented:true}});
  for(const k of ['cp_user_directory','cp_primary_voter_registry','cp_comments']) assert.equal(store.raw(k),original.get(k));
  store.set('vote_Lot 1','permit');assert.equal(store.get('vote_Lot 1'),'permit');assert.ok(store.keys().includes('vote_Lot 1'));
  store.set('cp_vote_ledger',{'Lot 1':'permit'});assert.deepEqual(JSON.parse(store.raw('cp_vote_ledger')),{'Lot 1':'permit'});
  store.set('cp_user',{name:'New Login'});assert.equal(store.get('cp_user').name,'New Login');
  store.del('vote_Lot 1');assert.equal(store.get('vote_Lot 1'),null);
  for(const [k,v] of original)assert.equal(data.get(k),v,k);
  assert.ok(code.includes('return computeVoteTotalsFromLedger(savedLedger, initialLotLabels);'));
  assert.ok(!code.includes('undecided: initialLotLabels.length'));
  assert.ok(code.includes('communityportal-login-name'));
 });
}
