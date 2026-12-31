// Tenant-scoped policy foundation, not mounted in the static preview.
// Repository and membership/module authorization must come from the trusted server.
const KEYS=['structure','assessment','comparison','consolidation']
const ACTIONS=Object.freeze({'governance.assess':'assessment','governance.compare':'comparison','governance.consolidate':'consolidation'})
function defaultGovernance(){return {structure:'single',assessment:true,comparison:false,consolidation:false}}
function validateGovernance(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==KEYS.length||
    !KEYS.every(k=>Object.hasOwn(value,k))||!['single','multiple'].includes(value.structure)||
    KEYS.slice(1).some(k=>typeof value[k]!=='boolean')||value.comparison&&value.structure!=='multiple'||
    value.consolidation&&!value.comparison)throw Error('Invalid governance settings')
 return Object.fromEntries(KEYS.map(k=>[k,value[k]]))
}
function createGovernancePolicy({authorize,repositoryForTenant,loadGoverningDocumentIds}){
 if([authorize,repositoryForTenant,loadGoverningDocumentIds].some(f=>typeof f!=='function'))throw Error('Trusted governance dependencies required')
 async function context(actor,tenantId,action){
  if(!actor||typeof tenantId!=='string'||!tenantId||!await authorize({actor,tenantId,action}))throw Error('Not authorized')
  const repo=await repositoryForTenant(tenantId)
  if(repo?.tenantId!==tenantId)throw Error('Tenant placement mismatch')
  return repo
 }
 async function count(actor,tenantId){
  // Only trusted, selected governing-document IDs; exclude duplicate versions and drafts.
  const ids=await loadGoverningDocumentIds({actor,tenantId})
  if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!id.trim()))throw Error('Governing records unavailable')
  return new Set(ids).size
 }
 return {
  async save({actor,tenantId,settings,expectedVersion}){
   const repo=await context(actor,tenantId,'modules.configure')
   if(!Number.isSafeInteger(expectedVersion)||expectedVersion<0)throw Error('Expected version required')
   const valid=validateGovernance(settings)
   if(valid.comparison&&await count(actor,tenantId)<2)throw Error('Two distinct governing documents required')
   return repo.saveGovernance(valid,expectedVersion)
  },
  async allowed({actor,tenantId,action}){
   if(!Object.hasOwn(ACTIONS,action))return false
   try{
    const repo=await context(actor,tenantId,action)
    if(!await authorize({actor,tenantId,action:'unity.read'}))return false
    const saved=await repo.getGovernance()
    const valid=saved?validateGovernance(saved.settings):defaultGovernance()
    const key=ACTIONS[action]
    if(!valid[key])return false
    const n=await count(actor,tenantId)
    return key==='assessment'?n>=1:n>=2
   }catch{return false}
  }
 }
}
module.exports={defaultGovernance,validateGovernance,createGovernancePolicy}
