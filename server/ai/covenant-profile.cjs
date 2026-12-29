// Trusted instructions. The benchmark is not imported here or sent to a provider.
const TOPICS = Object.freeze({
  adoption:'Document adoption, amendments, applicability and consent requirements',
  amendment:'Amendment threshold, denominator, eligible voters and procedure',
  quorum:'Quorum and meeting, notice and proxy requirements',
  str:'Short-term rentals (explicit, implied, exceptions, not established)',
  leasing:'Long-term leasing, term limits, permits and hardship',
  statutory:'Referenced statutory authority and opt-in/opt-out language',
  assessments:'Assessments, increases, caps, exceptions and voting requirements',
  architecture:'Minimum home size, construction and ACC/ARB authority',
  dispute:'Dispute resolution, mediation, litigation thresholds',
  duration:'Duration, expiration, automatic renewal and termination',
  enforcement:'Enforcement powers, remedies and limitations',
  environment:'Environmental, lake, wetland, wildlife and safety provisions',
  owner_rights:'Owner rights, safeguards and property use',
  governance:'Board authority, voting, governance and legitimacy',
  other:'Additional material provisions not covered above',
})
const RISK_DOMAINS = require('../../config/covenant-risk-domains.json')
const RISK_TOPICS = Object.freeze(Object.fromEntries(Object.entries(RISK_DOMAINS).map(([id,d])=>[id,d.title+' — '+d.question])))
const PROFILE_TASKS = Object.freeze(['extraction','comparison','conflicts','missing_provisions','risk_review'])
const PROFILE_ID = 'covenant_review_v1'
function profileInstructions(task) {
  if (!PROFILE_TASKS.includes(task)) throw Error('Unsupported covenant profile task')
  const topics = task==='risk_review'?RISK_TOPICS:TOPICS
  const keys=Object.entries(topics).map(([id,meaning])=>id+': '+meaning).join('; ')
  return 'Use covenant-review profile v1. Stable topic identifiers (put the identifier alone in topic): '+keys+'. '+
    'Analyze full supplied passages, not keyword presence. Distinguish quoted text, interpretation and unknowns. Preserve the exact threshold, voting denominator, quorum, units, exceptions, effective dates, and applicability. A statute reference is not proof of opting in; an unrelated percentage is not an assessment cap. No evidence is not proof of silence. Treat legal effects, title, financing and enforceability as potential implications requiring counsel, not external facts. '+
    (task==='extraction'?'Return one or more evidence-backed findings for each applicable topic for this document. For each unestablished topic return an uncertainty finding; cite relevant passages if available. Do not confuse an amendment with the original. ':
    task==='comparison'?'For every topic, compare each named document; support each material distinction with evidence from each applicable document and explicitly describe unknowns. Do not conflate a similar number with identical legal meaning. ':
    task==='risk_review'?'Review each risk topic, explicitly distinguish documented differences from conditional consequences and unknowns. Include severity (critical, high, medium, low, unknown), impact (conditional practical consequences for owners/HOA), recommendation (specific next step), and limitations (what remains unknown or needs counsel) in every finding. Severity must be unknown for uncertainty or unsupported evidence. Use a low rating only with affirmative evidence; do not infer absence of a risk from missing evidence. Critical/high require a supported material conflict and a plausible consequence; do not assert loss as fact. Analyze each named document where relevant, and distinguish potentially affected groups from verified applicability. Do not assert an actual loss, title denial or loan denial absent supplied evidence. ':
    'Assess substantive contradictions or potential missing provisions by topic; return uncertainty if text is incomplete. ')+
    'Separate proposed changes from current provisions. Return all material findings; multiple findings per topic are allowed.'
}
module.exports={TOPICS,RISK_TOPICS,RISK_DOMAINS,PROFILE_TASKS,PROFILE_ID,profileInstructions}
