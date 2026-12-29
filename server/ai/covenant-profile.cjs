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
const RISK_TOPICS = Object.freeze({
  title_sales:'Title and property-sale uncertainty',
  financing:'Mortgage financing and lender review',
  str_enforcement:'Rental enforcement consistency',
  enforcement_validity:'Applicability and enforcement challenges',
  assessment_exposure:'Assessment exposure and owner safeguards',
  expiration_renewal:'Duration, expiration and renewal uncertainty',
  safety_policy:'Safety and environmental governance gaps',
  governance_legitimacy:'Governance, voting and legitimacy',
  other:'Additional material risk identified in supplied evidence',
})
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
    task==='risk_review'?'Review each risk topic, explicitly distinguish documented differences from conditional consequences and unknowns. Include severity (critical, high, medium, low, unknown) in every finding. Do not assert an actual loss, title denial or loan denial absent supplied evidence. ':
    'Assess substantive contradictions or potential missing provisions by topic; return uncertainty if text is incomplete. ')+
    'Separate proposed changes from current provisions. Return all material findings; multiple findings per topic are allowed.'
}
module.exports={TOPICS,RISK_TOPICS,PROFILE_TASKS,PROFILE_ID,profileInstructions}
