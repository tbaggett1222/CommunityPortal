import React, { useEffect, useRef, useState } from 'react';

type Mode = 'standard' | 'byok' | 'platform';
type Settings = { mode: Mode; provider: string | null; model: string | null; monthlyBudgetCents: number };
type Option = { provider: string; model: string; billing: ('byok' | 'platform')[] };
type Config = { version: number; settings: Settings; options: Option[]; maxMonthlyBudgetCents: number };
type Api = {
  getConfig(): Promise<Config>;
  saveConfig(value: { settings: Settings; expectedVersion: number }): Promise<{ version: number; settings: Settings }>;
  replaceCredential(value: { provider: string; apiKey: string }): Promise<{ status: string }>;
  removeCredential(value: { provider: string }): Promise<{ status: string }>;
  testConnection(value: { expectedVersion: number }): Promise<{ status: string }>;
};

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
  const keyInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    api.getConfig().then(result => {
      if (active) { setConfig(result); setDraft(result.settings); setBusy(false); }
    }).catch(() => { if (active) { setError('Secure support configuration is unavailable.'); setBusy(false); } });
    return () => { active = false; if (keyInput.current) keyInput.current.value = ''; };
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
    setReplaceOpen(false); setDraft(next); setStatus(''); setError('');
  }
  async function perform(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setStatus(''); setError('');
    try { await work(); } catch { setError('Support action failed. Check permissions and configuration, then refresh before retrying.'); }
    finally { setBusy(false); }
  }

  if (!config) return <section aria-label="AI support settings"><h2>AI Support Settings</h2><p role="status">{busy ? 'Loading configuration…' : error}</p></section>;
  const field: React.CSSProperties = { display: 'grid', gap: 6, marginBottom: 14, minWidth: 0 };
  const input: React.CSSProperties = { padding: '10px 12px', minHeight: 44, minWidth: 0, maxWidth: '100%', fontSize: 16, boxSizing: 'border-box' };
  const button: React.CSSProperties = { minHeight: 44, padding: '8px 14px', fontSize: 16 };
  return <section aria-label="AI support settings" style={{ maxWidth: 680 }}>
    <h2>AI Support Settings</h2>
    <p>Choose how this HOA pays for advisory AI support. Standard knowledge-base guidance does not require a paid AI account.</p>
    <label style={field}>Support plan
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
      <p>Portal budget is separate from provider billing. Set external provider spending controls as well.</p>
    </>}
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      <button style={button} type="button" disabled={busy || !dirty || !valid} onClick={() => perform(async () => {
        const saved = await api.saveConfig({ settings: draft, expectedVersion: config.version });
        setConfig({ ...config, ...saved }); setDraft(saved.settings); setStatus('Support settings saved.');
      })}>Save support settings</button>
      <button style={button} type="button" disabled={busy || dirty || draft.mode === 'standard'} onClick={() => perform(async () => {
        const result = await api.testConnection({ expectedVersion: config.version });
        setStatus(statuses[result.status] || 'Connection status unavailable.');
      })}>Test connection</button>
    </div>
    {draft.mode === 'byok' && !dirty && draft.provider && <fieldset style={{ marginTop: 16, minWidth: 0 }}>
      <legend>HOA support API credential</legend>
      <p>The secret is write-only. It is never displayed or saved in this browser.</p>
      <button style={button} type="button" disabled={busy} onClick={() => setReplaceOpen(!replaceOpen)}>{replaceOpen ? 'Cancel replacement' : 'Add or replace API key'}</button>
      {replaceOpen && <form onSubmit={event => {
        event.preventDefault();
        const value = keyInput.current?.value || '';
        if (keyInput.current) keyInput.current.value = '';
        setReplaceOpen(false);
        void perform(async () => { await api.replaceCredential({ provider: draft.provider!, apiKey: value }); setStatus('Support credential saved. Test connection before use.'); });
      }}>
        <label style={field}>New API key<input ref={keyInput} style={input} type="password" autoComplete="new-password" required minLength={16} maxLength={4096}/></label>
        <button style={button} type="submit" disabled={busy}>Save credential securely</button>
      </form>}
      <button style={button} type="button" disabled={busy} onClick={() => {
        if (window.confirm('Remove this HOA’s support credential? You can enter a replacement later.')) {
          void perform(async () => { await api.removeCredential({ provider: draft.provider! }); setStatus('Support credential removed.'); });
        }
      }}>Remove credential</button>
    </fieldset>}
    <p role="status" aria-live="polite">{status}</p>
    {error && <p role="alert">{error}</p>}
  </section>;
}
