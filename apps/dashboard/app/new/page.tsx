'use client'

import { useState, useEffect } from 'react'
import { createProject, type ProjectConfig } from '@/lib/relay'

type Step = 1 | 2 | 3 | 'done'

const TEMPLATE_ACCENTS: Record<string, string> = {
  general: 'var(--grape-600)',
  nps: 'var(--magenta)',
  csat: 'var(--amber)',
  bug: 'var(--cyan)',
}

const FORM_TEMPLATES = [
  { id: 'general', label: 'General', description: 'Open-ended title + description', schema: null },
  {
    id: 'nps', label: 'NPS', description: '0–10 score + open comment',
    schema: {
      title: 'How likely are you to recommend us?',
      fields: [
        { id: 'score', type: 'nps', label: 'Score', required: true, min: 0, max: 10 },
        { id: 'reason', type: 'textarea', label: "What's the main reason for your score?", required: false },
      ],
    },
  },
  {
    id: 'csat', label: 'CSAT', description: '1–5 stars + optional comment',
    schema: {
      title: 'How was your experience?',
      fields: [
        { id: 'rating', type: 'rating', label: 'Rating', required: true, min: 1, max: 5 },
        { id: 'comment', type: 'textarea', label: 'Anything to add?', required: false },
      ],
    },
  },
  {
    id: 'bug', label: 'Bug report', description: 'Steps to reproduce + expected/actual',
    schema: {
      title: 'Report a bug',
      fields: [
        { id: 'summary', type: 'text', label: 'Summary', required: true },
        { id: 'steps', type: 'textarea', label: 'Steps to reproduce', required: true },
        { id: 'expected', type: 'textarea', label: 'Expected behaviour', required: false },
        { id: 'actual', type: 'textarea', label: 'Actual behaviour', required: false },
      ],
    },
  },
]

export default function NewProjectPage() {
  const [step, setStep] = useState<Step>(1)
  const [aiProvider, setAiProvider] = useState<'openai' | 'anthropic' | null | 'loading'>('loading')

  const [webhookUrl, setWebhookUrl] = useState('')
  const [webhookTested, setWebhookTested] = useState(false)
  const [webhookTesting, setWebhookTesting] = useState(false)

  const [selectedTemplate, setSelectedTemplate] = useState('general')
  const [customDescription, setCustomDescription] = useState('')
  const [formSchema, setFormSchema] = useState<ProjectConfig['formSchema'] | null>(null)
  const [aiFormLoading, setAiFormLoading] = useState(false)

  const [siteUrl, setSiteUrl] = useState('')
  const [theme, setTheme] = useState<ProjectConfig['theme']>({
    primaryColor: '#4f46e5',
    buttonText: 'Feedback',
    position: 'bottom-right',
    shape: 'pill',
  })
  const [aiThemeLoading, setAiThemeLoading] = useState(false)

  const [creating, setCreating] = useState(false)
  const [result, setResult] = useState<{ projectId: string; secret: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Check which AI provider (if any) is configured server-side
  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d: { provider: 'openai' | 'anthropic' | null }) => setAiProvider(d.provider))
      .catch(() => setAiProvider(null))
  }, [])

  async function testWebhook() {
    setWebhookTesting(true)
    setError(null)
    try {
      await fetch('/api/webhook-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl }),
      })
      setWebhookTested(true)
    } catch {
      setError('Could not reach that URL. Check it and try again.')
    } finally {
      setWebhookTesting(false)
    }
  }

  async function fetchAiForm() {
    if (!customDescription.trim()) return
    setAiFormLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/ai/form', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: customDescription }),
      })
      if (!res.ok) throw new Error('AI request failed')
      const data = await res.json()
      setFormSchema(data)
    } catch {
      setError('Could not generate form. Try again or pick a template.')
    } finally {
      setAiFormLoading(false)
    }
  }

  async function fetchAiTheme() {
    if (!siteUrl.trim()) return
    setAiThemeLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/ai/theme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteUrl }),
      })
      if (!res.ok) throw new Error('AI request failed')
      const data = await res.json()
      setTheme((prev) => ({ ...prev, ...data }))
    } catch {
      setError('Could not analyse that URL. You can still set the theme manually.')
    } finally {
      setAiThemeLoading(false)
    }
  }

  async function finish() {
    setCreating(true)
    setError(null)
    const tpl = FORM_TEMPLATES.find((t) => t.id === selectedTemplate)
    const resolvedSchema = formSchema ?? tpl?.schema ?? undefined
    try {
      const res = await createProject({
        webhookUrl,
        theme: theme ?? undefined,
        formSchema: resolvedSchema ?? undefined,
      })
      setResult(res)
      setStep('done')
      localStorage.setItem(`of_secret_${res.projectId}`, res.secret)
      localStorage.setItem(`of_project_meta_${res.projectId}`, JSON.stringify({
        webhookUrl,
        createdAt: new Date().toISOString(),
      }))
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Something went wrong.'
      const relayUrl = process.env.NEXT_PUBLIC_RELAY_URL ?? 'https://relay.openfeedback.dev'
      setError(
        msg === 'Failed to fetch'
          ? `Could not reach the relay server at ${relayUrl}. Make sure the Go server is running (cd server && go run cmd/server/main.go) and NEXT_PUBLIC_RELAY_URL is set to its address.`
          : msg
      )
    } finally {
      setCreating(false)
    }
  }

  const snippetScript = result
    ? `<script src="https://cdn.jsdelivr.net/npm/@openfeedback/core@1/dist/loader.js"></script>\n<script>OpenFeedback('init', { projectId: '${result.projectId}' })</script>`
    : ''

  const snippetNpm = result
    ? `import { createFeedbackWidget } from '@openfeedback/core'\ncreateFeedbackWidget({ projectId: '${result.projectId}' })`
    : ''

  const stepIndex = step === 'done' ? 4 : (step as number)
  const btnRadius = theme?.shape === 'square' ? '8px' : theme?.shape === 'circle' ? '50%' : '999px'

  return (
    <main style={{ maxWidth: 600, margin: '0 auto', padding: '40px 20px 60px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
        <h1 style={{
          fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 30,
          color: 'var(--ink-900)', margin: 0, letterSpacing: '-0.02em',
        }}>
          New project
        </h1>
        <span className="ds-badge ds-badge-grape">WIZARD</span>
      </div>
      <p style={{ color: 'var(--ink-500)', fontSize: 14, margin: '0 0 28px' }}>
        Configure your feedback widget in three steps.
      </p>

      {/* Error */}
      {error && (
        <div className="ds-callout ds-callout-error" style={{ marginBottom: 20 }}>
          <div>
            <div className="ds-callout-title">Something went wrong</div>
            <div style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</div>
          </div>
        </div>
      )}

      {/* Stepper */}
      {step !== 'done' && (
        <div className="ds-stepper" style={{ marginBottom: 28 }}>
          {(['Webhook', 'Form', 'Design'] as const).map((label, i) => {
            const idx = i + 1
            const state = stepIndex > idx ? 'done' : stepIndex === idx ? 'active' : 'pending'
            return (
              <div key={label} className="ds-step" style={{ flex: idx < 3 ? 1 : undefined }}>
                <div className={`ds-step-circle ${state}`}>
                  {state === 'done' ? '✓' : idx}
                </div>
                <span className={`ds-step-label ${state}`}>{label}</span>
                {idx < 3 && <div className={`ds-step-line ${state === 'done' ? 'done' : ''}`} />}
              </div>
            )
          })}
        </div>
      )}

      {/* ── Step 1: Webhook ── */}
      <StepCard
        index={1} title="Webhook"
        active={step === 1}
        done={step !== 1 && step !== 'done'}
      >
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0, color: 'var(--ink-500)', fontSize: 14 }}>
              Where should feedback go? Slack, Discord, or any HTTP webhook.
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
              <div className="ds-field" style={{ flex: 1 }}>
                <label className="ds-label" htmlFor="webhookUrl">Webhook URL</label>
                <input
                  id="webhookUrl"
                  type="url"
                  className="ds-input"
                  placeholder="https://hooks.slack.com/services/…"
                  value={webhookUrl}
                  onChange={(e) => { setWebhookUrl(e.target.value); setWebhookTested(false) }}
                />
              </div>
              <button
                type="button"
                className="ds-btn ds-btn-secondary ds-btn-sm"
                disabled={!webhookUrl || webhookTesting}
                onClick={testWebhook}
                style={{ marginBottom: 0 }}
              >
                {webhookTesting ? '…' : 'Test'}
              </button>
            </div>
            {webhookTested && (
              <div className="ds-callout ds-callout-success">
                <div>
                  <div className="ds-callout-title">Test message sent.</div>
                  <div style={{ color: 'var(--ink-700)', fontSize: 13 }}>Check your channel — it should be there now.</div>
                </div>
              </div>
            )}
            <button
              type="button"
              className="ds-btn ds-btn-primary ds-btn-full"
              disabled={!webhookUrl}
              onClick={() => setStep(2)}
            >
              Continue →
            </button>
          </div>
        )}
      </StepCard>

      {/* ── Step 2: Form ── */}
      <StepCard
        index={2} title="Form"
        active={step === 2}
        done={step === 3 || step === 'done'}
      >
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0, color: 'var(--ink-500)', fontSize: 14 }}>
              What do you want to collect?
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {FORM_TEMPLATES.map((tpl) => {
                const isSelected = selectedTemplate === tpl.id && !formSchema
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`ds-template-card ${isSelected ? 'selected' : ''}`}
                    style={{ borderTop: `5px solid ${isSelected ? TEMPLATE_ACCENTS[tpl.id] : 'var(--ink-900)'}` }}
                    onClick={() => { setSelectedTemplate(tpl.id); setFormSchema(null) }}
                  >
                    <div className="ds-template-title">{tpl.label}</div>
                    <div className="ds-template-desc">{tpl.description}</div>
                  </button>
                )
              })}
            </div>
            {aiProvider === null && (
              <div className="ds-callout ds-callout-tip" style={{ fontSize: 13 }}>
                <div>
                  <div className="ds-callout-title">AI features disabled</div>
                  Set <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>OPENAI_API_KEY</code> or{' '}
                  <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>ANTHROPIC_API_KEY</code> in your{' '}
                  <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>.env.local</code> to enable AI form generation and theme proposals.
                </div>
              </div>
            )}
            <div className="ds-field">
              <label className="ds-label">Or describe what you want — Pip will build it</label>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                <input
                  type="text"
                  className="ds-input"
                  style={{ flex: 1 }}
                  placeholder="Monthly satisfaction survey with an open comment"
                  value={customDescription}
                  onChange={(e) => setCustomDescription(e.target.value)}
                  disabled={aiProvider === null}
                />
                <button
                  type="button"
                  className="ds-btn ds-btn-secondary ds-btn-sm"
                  disabled={!customDescription.trim() || aiFormLoading || aiProvider === null}
                  title={aiProvider === null ? 'Set OPENAI_API_KEY or ANTHROPIC_API_KEY to enable' : undefined}
                  onClick={fetchAiForm}
                >
                  {aiFormLoading ? '…' : 'AI →'}
                </button>
              </div>
              {formSchema && (
                <div className="ds-callout ds-callout-success" style={{ marginTop: 8 }}>
                  <div className="ds-callout-title">Custom form generated: {formSchema.title}</div>
                </div>
              )}
            </div>
            <button
              type="button"
              className="ds-btn ds-btn-primary ds-btn-full"
              onClick={() => setStep(3)}
            >
              Continue →
            </button>
          </div>
        )}
      </StepCard>

      {/* ── Step 3: Design ── */}
      <StepCard
        index={3} title="Design"
        active={step === 3}
        done={step === 'done'}
      >
        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ margin: 0, color: 'var(--ink-500)', fontSize: 14 }}>
              Enter your site URL for an AI-proposed theme, or set it manually.
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
              <div className="ds-field" style={{ flex: 1 }}>
                <label className="ds-label" htmlFor="siteUrl">Your site URL</label>
                <input
                  id="siteUrl"
                  type="url"
                  className="ds-input"
                  placeholder="https://yoursite.com"
                  value={siteUrl}
                  onChange={(e) => setSiteUrl(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="ds-btn ds-btn-secondary ds-btn-sm"
                disabled={!siteUrl.trim() || aiThemeLoading || aiProvider === null}
                title={aiProvider === null ? 'Set OPENAI_API_KEY or ANTHROPIC_API_KEY to enable' : undefined}
                onClick={fetchAiTheme}
              >
                {aiThemeLoading ? '…' : 'Propose'}
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="ds-field">
                <label className="ds-label">Button colour</label>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    type="color"
                    value={theme?.primaryColor ?? '#4f46e5'}
                    onChange={(e) => setTheme((t) => ({ ...t, primaryColor: e.target.value }))}
                    style={{
                      width: 38, height: 38, padding: 2, cursor: 'pointer',
                      border: '2px solid var(--ink-900)', borderRadius: 'var(--radius-sm)',
                    }}
                  />
                  <input
                    type="text"
                    className="ds-input ds-input-mono"
                    value={theme?.primaryColor ?? '#4f46e5'}
                    onChange={(e) => setTheme((t) => ({ ...t, primaryColor: e.target.value }))}
                    style={{ flex: 1 }}
                  />
                </div>
              </div>
              <div className="ds-field">
                <label className="ds-label">Button text</label>
                <input
                  type="text"
                  className="ds-input"
                  value={theme?.buttonText ?? 'Feedback'}
                  onChange={(e) => setTheme((t) => ({ ...t, buttonText: e.target.value }))}
                  maxLength={24}
                />
              </div>
              <div className="ds-field">
                <label className="ds-label">Position</label>
                <select
                  className="ds-input ds-select"
                  value={theme?.position ?? 'bottom-right'}
                  onChange={(e) =>
                    setTheme((t) => ({
                      ...t,
                      position: e.target.value as 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left',
                    }))
                  }
                >
                  <option value="bottom-right">Bottom right</option>
                  <option value="bottom-left">Bottom left</option>
                  <option value="top-right">Top right</option>
                  <option value="top-left">Top left</option>
                </select>
              </div>
              <div className="ds-field">
                <label className="ds-label">Shape</label>
                <select
                  className="ds-input ds-select"
                  value={theme?.shape ?? 'pill'}
                  onChange={(e) =>
                    setTheme((t) => ({ ...t, shape: e.target.value as 'pill' | 'square' | 'circle' }))
                  }
                >
                  <option value="pill">Pill</option>
                  <option value="square">Square</option>
                  <option value="circle">Circle</option>
                </select>
              </div>
            </div>
            {/* Live preview */}
            <div className="ds-preview">
              <span className="ds-preview-label">PREVIEW</span>
              <button
                type="button"
                style={{
                  position: 'absolute',
                  bottom: (theme?.position ?? 'bottom-right').startsWith('bottom') ? 12 : 'auto',
                  top: (theme?.position ?? 'bottom-right').startsWith('top') ? 12 : 'auto',
                  right: (theme?.position ?? 'bottom-right').endsWith('right') ? 12 : 'auto',
                  left: (theme?.position ?? 'bottom-right').endsWith('left') ? 12 : 'auto',
                  display: 'inline-flex', alignItems: 'center', gap: 7,
                  padding: theme?.shape === 'circle' ? '10px' : '9px 16px',
                  background: theme?.primaryColor ?? '#4f46e5',
                  color: '#fff',
                  fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13,
                  border: '2px solid var(--ink-900)', borderRadius: btnRadius,
                  cursor: 'default',
                  boxShadow: 'var(--shadow-sticker)',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="13" y2="13"/>
                </svg>
                {theme?.shape !== 'circle' && (theme?.buttonText || 'Feedback')}
              </button>
            </div>
            <button
              type="button"
              className="ds-btn ds-btn-primary ds-btn-full"
              disabled={creating}
              onClick={finish}
            >
              {creating ? 'Creating…' : 'Create project →'}
            </button>
          </div>
        )}
      </StepCard>

      {/* ── Done ── */}
      {step === 'done' && result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="ds-callout ds-callout-success">
            <div>
              <div className="ds-callout-title">Project created!</div>
              <div style={{ color: 'var(--ink-700)', fontSize: 13 }}>Save your secret — it&apos;s shown only once.</div>
            </div>
          </div>
          <div>
            <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 8 }}>PROJECT ID</span>
            <CodeBlock filename="id" code={result.projectId} />
          </div>
          <div>
            <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 8 }}>SECRET — SAVE THIS NOW</span>
            <CodeBlock filename="secret" code={result.secret} />
          </div>
          <div>
            <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 8 }}>INSTALL SNIPPET</span>
            <CodeBlock filename="index.html" code={snippetScript} multiline />
          </div>
          <div>
            <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 8 }}>NPM / ESM</span>
            <CodeBlock filename="app.ts" code={snippetNpm} multiline />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <a href={`/projects/${result.projectId}`} className="ds-btn ds-btn-primary" style={{ flex: 1, justifyContent: 'center' }}>
              Open project →
            </a>
            <a href="/projects" className="ds-btn ds-btn-secondary" style={{ flex: 1, justifyContent: 'center' }}>
              All projects
            </a>
          </div>
        </div>
      )}
    </main>
  )
}

function StepCard({
  index, title, active, done, children,
}: {
  index: number; title: string; active: boolean; done: boolean; children: React.ReactNode
}) {
  const headState = done ? 'done' : active ? '' : 'pending'
  return (
    <div className="ds-step-card">
      <div className={`ds-step-card-head ${headState}`}>
        <div className={`ds-step-circle ${done ? 'done' : active ? 'active' : 'pending'}`}>
          {done ? '✓' : index}
        </div>
        <span style={{
          fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14,
          color: active ? 'var(--ink-900)' : done ? 'var(--ink-500)' : 'var(--ink-300)',
        }}>
          {title}
        </span>
      </div>
      {active && <div className="ds-step-card-body">{children}</div>}
    </div>
  )
}

function CodeBlock({ code, filename, multiline = false }: { code: string; filename?: string; multiline?: boolean }) {
  function copy() { navigator.clipboard.writeText(code) }
  return (
    <div className="ds-codeblock">
      <div className="ds-codeblock-bar">
        <div className="ds-codeblock-dots">
          <div className="ds-codeblock-dot" />
          <div className="ds-codeblock-dot" />
          <div className="ds-codeblock-dot" />
        </div>
        {filename && <span className="ds-codeblock-filename">{filename}</span>}
        <button type="button" className="ds-codeblock-copy" onClick={copy}>COPY</button>
      </div>
      <pre className="ds-codeblock-pre" style={{ whiteSpace: multiline ? 'pre' : 'nowrap' }}>
        {code}
      </pre>
    </div>
  )
}
