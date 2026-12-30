import React, { useEffect, useRef, useState } from 'react';

import { SUPPORT_TOPICS } from '../lib/support-api.mjs';
import type { Advisory, Api, Config, Mode, Settings } from '../lib/support-api.mjs';

const STANDARD: Settings = { mode: 'standard', provider: null, model: null, monthlyBudgetCents: 0 };
const labels: Record<string, string> = { grok: 'Grok', openai: 'ChatGPT (OpenAI)', claude: 'Claude', gemini: 'Gemini' };
const statuses: Record<string, string> = {
  metadata_visible: 'Model metadata is accessible. Live AI generation and billing are not verified.',
  credential_unavailable: 'No usable support credential is configured.',
  access_denied: 'The provider rejected access.',
  model_not_found: 'The provider did not find this model.',
  rate_limited: 'The provider rate-limited the check.',
  provider_unavailable: 'The provider could not be reached.',
  unsupported: 'Metadata testing is not supported for this model.',
  unverified_response: 'The provider response could not be verified.',
  generation_not_listed: 'The provider did not list generation capability.',
};

// Standalone component: mount only after the authenticated support API is available.
// It never stores credentials in React state, storage, URLs or configuration records.
export function SupportSettings({ api }: { api: Api }) {
  const [config, setConfig] = useState<Config | null>(null);
  const [draft, setDraft] = useState<Settings>(STANDARD);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [metadataReady, setMetadataReady] = useState(false);
  const [topic, setTopic] = useState('database');
  const [consent, setConsent] = useState(false);
  const [advisory, setAdvisory] = useState<Advisory | null>(null);
  const actionLock = useRef(false);
  const mounted = useRef(true);
  const keyInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true; mounted.current = true;
    api.getConfig().then(result => {
      if (active) { setConfig(result); setDraft(result.settings); setBusy(false); }
    }).catch(() => { if (active) { setError('Secure support configuration is unavailable.'); setBusy(false); } });
    return () => { active = false; mounted.current = false; if (keyInput.current) keyInput.current.value = ''; };
  }, [api]);

  const choices = config?.options.filter(row => draft.mode !== 'standard' && row.billing.includes(draft.mode)) || [];
  const providers = [...new Set(choices.map(row => row.provider))];
  const models = choices.filter(row => row.provider === draft.provider);
  const dirty = !!config && JSON.stringify(draft) !== JSON.stringify(config.settings);
  const valid = draft.mode === 'standard' || (
    models.some(row => row.model === draft.model) && Number.isSafeInteger(draft.monthlyBudgetCents) &&
    draft.monthlyBudgetCents > 0 && draft.monthlyBudgetCents <= (config?.maxMonthlyBudgetCents || 0)
  );
  function change(next: Settings) {
    if (keyInput.current) keyInput.current.value = '';
    setReplaceOpen(false); setDraft(next); setStatus(''); setError(''); setMetadataReady(false); setConsent(false); setAdvisory(null);
  }
  async function perform(work: () => Promise<void>) {
    if (busy || actionLock.current) return;
    actionLock.current = true;
    setBusy(true); setStatus(''); setError('');
    try { await work(); } catch { setError('Support action failed. Check permissions and configuration, then refresh before retrying.'); }
    finally { actionLock.current = false; if (mounted.current) setBusy(false); }
  }

  if (!config) return <section aria-label="AI support settings"><h2>AI Support Settings</h2><p role="status">{busy ? 'Loading secure configuration…' : error}</p></section>;
  const field: React.CSSProperties = { display: 'grid', gap: 6, marginBottom: 14, minWidth: 0 };
  const input: React.CSSProperties = { padding: '10px 12px', minHeight: 44, minWidth: 0, maxWidth: '100%', fontSize: 16, boxSizing: 'border-box' };
  const button: React.CSSProperties = { minHeight: 44, padding: '8px 14px', fontSize: 16, borderRadius: 6, border: '1px solid #1c4434', background: '#fff', color: '#1c4434' };
  const primary = { ...button, background: '#1c4434', color: '#fff' };
  const panel: React.CSSProperties = { border: '1px solid #d1d5db', borderRadius: 10, padding: 16, marginTop: 16, minWidth: 0 };
  const planLabel = draft.mode === 'byok' ? 'Your HOA pays the provider' : draft.mode === 'platform' ? 'Platform-managed billing' : 'No AI charges';
  async function refresh() {
    await perform(async () => {
      const next = await api.getConfig(); setConfig(next); change(next.settings); setStatus('Configuration refreshed.');
    });
  }
  return <section aria-label="AI support settings" style={{ maxWidth: 680 }}>
    <h2>AI Support Settings</h2>
    <p>Standard guidance is available without an AI account. Configure live advisory support for this HOA below.</p>
    <div style={{ ...panel, marginTop: 0, background: '#f3f7f4' }}>
      <strong>{config.settings.mode === 'standard' ? 'Standard support' : 'Saved AI configuration'}</strong>
      <p style={{ marginBottom: 0 }}>{config.generationEnabled ? 'Backend generation is eligible for testing. A valid key, authorization and budget are still required.' : 'Live generation is not enabled by the backend. You can configure settings and test model access when approved.'}</p>
    </div>
    <label style={{...field,marginTop:16}}>Support plan
      <select style={input} disabled={busy} value={draft.mode} onChange={event => {
        const mode = event.target.value as Mode;
        if (mode === 'standard') return change(STANDARD);
        const options = config.options.filter(row => row.billing.includes(mode));
        const first = options.find(row => row.provider === 'grok') || options[0];
        change({ mode, provider: first?.provider || null, model: first?.model || null, monthlyBudgetCents: Math.min(config.maxMonthlyBudgetCents, draft.monthlyBudgetCents || 1000) });
      }}>
        <option value="standard">Standard guidance (no AI charges)</option>
        <option value="byok" disabled={!config.options.some(row => row.billing.includes('byok'))}>HOA-managed AI account</option>
        <option value="platform" disabled={!config.options.some(row => row.billing.includes('platform'))}>Platform-managed premium support</option>
      </select>
    </label>
    {draft.mode !== 'standard' && <>
      <label style={field}>AI provider
        <select style={input} disabled={busy} value={draft.provider || ''} onChange={event => {
          const provider = event.target.value;
          change({ ...draft, provider, model: choices.find(row => row.provider === provider)?.model || null });
        }}>
          <option value="" disabled>Select an approved provider</option>
          {providers.map(provider => <option key={provider} value={provider}>{labels[provider] || provider}</option>)}
        </select>
      </label>
      <label style={field}>Approved model
        <select style={input} disabled={busy} value={draft.model || ''} onChange={event => change({ ...draft, model: event.target.value })}>
          <option value="" disabled>Select a model</option>
          {models.map(row => <option key={row.model} value={row.model}>{row.model}</option>)}
        </select>
      </label>
      <label style={field}>Monthly support budget (USD)
        <input style={input} disabled={busy} type="number" min="0.01" step="0.01" max={config.maxMonthlyBudgetCents / 100} value={draft.monthlyBudgetCents / 100}
          onChange={event => change({ ...draft, monthlyBudgetCents: Math.round(Number(event.target.value) * 100) })}/>
      </label>
      <p>{planLabel}. The portal reservation limit is not a provider invoice or spending guarantee. Set external provider spending controls too.</p>
    </>}
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <button style={primary} type="button" disabled={busy || !dirty || !valid} onClick={() => perform(async () => {
        const saved = await api.saveConfig({ settings: draft, expectedVersion: config.version });
        setConfig({ ...config, ...saved }); setDraft(saved.settings); setMetadataReady(false); setConsent(false); setAdvisory(null); setStatus('Support settings saved.');
      })}>Save support settings</button>
      <button style={button} type="button" disabled={busy || dirty || draft.mode === 'standard'} onClick={() => perform(async () => {
        setMetadataReady(false); setConsent(false); setAdvisory(null);
        const result = await api.testConnection({ expectedVersion: config.version });
        setMetadataReady(result.status === 'metadata_visible');
        setStatus(statuses[result.status] || 'Connection status unavailable.');
      })}>Test connection</button>
      <button style={button} type="button" disabled={busy} onClick={refresh}>Refresh settings</button>
    </div>
    {draft.mode === 'byok' && !dirty && draft.provider && <fieldset style={panel}>
      <legend>HOA support API credential</legend>
      <p>The secret is write-only. It is never displayed or saved in this browser.</p>
      <button style={button} type="button" disabled={busy} onClick={() => setReplaceOpen(!replaceOpen)}>{replaceOpen ? 'Cancel replacement' : 'Add or replace API key'}</button>
      {replaceOpen && <form onSubmit={event => {
        event.preventDefault();
        const value = keyInput.current?.value || '';
        if (keyInput.current) keyInput.current.value = '';
        setReplaceOpen(false); setMetadataReady(false); setConsent(false); setAdvisory(null);
        void perform(async () => { await api.replaceCredential({ provider: draft.provider!, apiKey: value }); setStatus('Support credential saved. Test connection before use.'); });
      }}>
        <label style={field}>New API key<input ref={keyInput} style={input} type="password" autoComplete="new-password" required minLength={16} maxLength={4096}/></label>
        <button style={button} type="submit" disabled={busy}>Save credential securely</button>
      </form>}
      <button style={button} type="button" disabled={busy} onClick={() => {
        if (window.confirm('Remove this HOA’s support credential? You can enter a replacement later.')) {
          setMetadataReady(false); setConsent(false); setAdvisory(null);
          void perform(async () => { await api.removeCredential({ provider: draft.provider! }); setStatus('Support credential removed.'); });
        }
      }}>Remove credential</button>
    </fieldset>}
    {draft.mode !== 'standard' && !dirty && <section style={panel} aria-label="Live AI guidance">
      <h3 style={{marginTop:0}}>Live AI guidance</h3>
      <p>{metadataReady ? 'Model access verified in this session. Generation has not been verified.' : 'Test connection successfully before requesting guidance.'}</p>
      {!config.generationEnabled && <p role="status">Generation is disabled by the backend.</p>}
      <label style={field}>Support topic
        <select style={input} disabled={busy} value={topic} onChange={e=>{setTopic(e.target.value);setConsent(false);setAdvisory(null);}}>
          {SUPPORT_TOPICS.map(([id,title])=><option key={id} value={id}>{title}</option>)}
        </select>
      </label>
      <label style={{display:'flex',alignItems:'flex-start',gap:8,marginBottom:12}}>
        <input type="checkbox" checked={consent} disabled={busy || !metadataReady || !config.generationEnabled} onChange={e=>setConsent(e.target.checked)}/>
        <span>I approve sending the built-in support guide to {labels[draft.provider || ''] || draft.provider}. This may incur provider charges. No private HOA records or live logs are sent.</span>
      </label>
      <button style={primary} type="button" disabled={busy || !metadataReady || !config.generationEnabled || !consent} onClick={() => {
        setConsent(false); setAdvisory(null);
        void perform(async()=>{const response=await api.run({topic,approvedProvider:draft.provider!,expectedVersion:config.version});setAdvisory(response);setStatus(response.status==='ready_for_review'?'Advisory response received. Review before applying.':'Live support did not return a complete response. Check configuration and usage before retrying.');});
      }}>Request AI guidance</button>
      {advisory && <div aria-live="polite">
        <h4>{advisory.status==='ready_for_review'?'Advisory response':'Incomplete response'}</h4>
        {advisory.findings.map((finding,i)=><article key={i} style={{borderTop:'1px solid #d1d5db',paddingTop:8,overflowWrap:'anywhere'}}>
          <strong>{finding.topic}</strong><p>{finding.analysis}</p>
          {finding.evidence.map((e,j)=><blockquote key={j} style={{marginLeft:12,borderLeft:'3px solid #c9d7ce',paddingLeft:10}}><p>{e.quote}</p><small>{e.document} · {e.section}, passage {e.page}</small></blockquote>)}
        </article>)}
        <p>Advisory only. This response cannot change settings or execute commands.</p>
      </div>}
    </section>}
    <p role="status" aria-live="polite">{status}</p>
    {error && <p role="alert">{error}</p>}
  </section>;
}
