// Construct an evidence-linked overview from existing extraction findings.
// No additional provider request, inferred legal conclusion, or keyword-only text.
function buildExecutiveSummary(doc, findings, complete) {
  const unavailable = reason => ({state:'not_assessed',reason});
  if (!complete) return unavailable('A complete source-backed review is required.');
  const providers = new Map();
  for (const f of findings) {
    if (f.kind !== 'observation' || typeof f.provider !== 'string' || typeof f.analysis !== 'string') continue;
    const text = f.analysis.trim().replace(/\s+/g,' ');
    const evidence = Array.isArray(f.evidence) ? f.evidence : [];
    if (!text || !evidence.length || !evidence.every(e => e.document === doc.title && Number.isInteger(e.page) && e.page >= 1 && e.page <= doc.pageCount && e.sourceId === doc.id+'-p'+e.page && typeof e.quote === 'string' && e.quote.trim())) continue;
    const citations = [...new Map(evidence.map(e=>[e.sourceId,{page:e.page,section:e.section||'',sourceId:e.sourceId}])).values()];
    const group = providers.get(f.provider) || [];
    if (!group.some(x=>x.text===text)) group.push({text,citations});
    providers.set(f.provider,group);
  }
  const candidates=[];
  for (const [provider,group] of providers) {
    let words=0;
    const segments=[];
    for (const segment of group) {
      const count=segment.text.split(/\s+/).length;
      if (words+count>200) continue;
      segments.push(segment);words+=count;
    }
    if(words>=100) candidates.push({state:'available',provider,segments,wordCount:words});
  }
  // Keep models separate: a displayed overview is not an assertion of consensus.
  return candidates.sort((a,b)=>b.wordCount-a.wordCount||a.provider.localeCompare(b.provider))[0] || unavailable('Insufficient source-supported findings for a 100–200 word overview.');
}
module.exports={buildExecutiveSummary};
