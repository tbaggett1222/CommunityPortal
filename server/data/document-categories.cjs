// Stable document types; no client-provided classification grants access.
const CATEGORIES=Object.freeze({
 ccr:'governance',bylaws:'governance',rules:'governance',acc_guidelines:'governance',building_requirements:'governance',
 board_minutes:'internal',meeting_notices:'internal',policies:'internal',correspondence:'internal',
 acc_application:'restricted',owner_record:'restricted',legal_correspondence:'restricted',
 contractor_invoice:'finance',tax:'finance',financial_statement:'finance',budget:'finance',assessment_record:'finance',
 maintenance:'operations',contract:'operations',insurance:'operations',inspection:'operations',reserve_study:'operations',
 other:'restricted'
})
function category(value){if(typeof value!=='string'||!Object.hasOwn(CATEGORIES,value))throw Error('Invalid document category');return value}
async function canAccessDocument({authorize,actor,tenantId,category:kind,operation}){
 category(kind)
 if(!['read','write'].includes(operation)||!actor||!tenantId||typeof authorize!=='function')return false
 // All originals are private by default. Separate verified publication workflow required for residents.
 if(!await authorize({actor,tenantId,action:'documents.'+operation}))return false
 const group=CATEGORIES[kind]
 return await authorize({actor,tenantId,action:'documents.'+group+'.'+operation})===true
}
module.exports={CATEGORIES,category,canAccessDocument}
