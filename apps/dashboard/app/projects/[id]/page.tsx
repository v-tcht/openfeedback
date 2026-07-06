'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { updateProject, deleteProject, getProjectConfig, relayUrl, type ProjectConfig } from '@/lib/relay'
import { use } from 'react'

/* ── Form templates (mirrored from wizard) ──────────────────────────────── */
const TEMPLATE_ACCENTS: Record<string, string> = {
  general: 'var(--grape-600)',
  nps: 'var(--magenta)',
  csat: 'var(--amber)',
  bug: 'var(--cyan)',
  custom: 'var(--ink-300)',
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

function detectTemplate(schema: ProjectConfig['formSchema'] | undefined): string {
  if (!schema) return 'general'
  for (const tpl of FORM_TEMPLATES) {
    if (tpl.schema && tpl.schema.title === schema.title) return tpl.id
  }
  return 'custom'
}

/* ── CodeBlock ──────────────────────────────────────────────────────────── */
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

/* ── Form field preview ─────────────────────────────────────────────────── */
function FieldPreview({ field }: { field: NonNullable<ProjectConfig['formSchema']>['fields'][number] }) {
  const base: React.CSSProperties = {
    fontFamily: 'var(--font-body)', fontSize: 13,
    border: '1.5px solid var(--ink-200)', borderRadius: 6,
    padding: '6px 10px', background: '#fff', color: 'var(--ink-900)',
    width: '100%', boxSizing: 'border-box',
  }
  if (field.type === 'nps') {
    return (
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {Array.from({ length: 11 }, (_, i) => (
          <span key={i} style={{
            width: 28, height: 28, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            border: '1.5px solid var(--ink-200)', borderRadius: 4, fontSize: 12,
            fontFamily: 'var(--font-mono)', color: 'var(--ink-500)',
          }}>{i}</span>
        ))}
      </div>
    )
  }
  if (field.type === 'rating') {
    return (
      <div style={{ display: 'flex', gap: 6 }}>
        {Array.from({ length: field.max ?? 5 }, (_, i) => (
          <span key={i} style={{ fontSize: 22, color: 'var(--ink-200)' }}>★</span>
        ))}
      </div>
    )
  }
  if (field.type === 'textarea') {
    return <textarea disabled style={{ ...base, height: 60, resize: 'none', opacity: 0.6 }} placeholder={field.label} />
  }
  return <input disabled type="text" style={{ ...base, opacity: 0.6 }} placeholder={field.label} />
}

/* ── Page ───────────────────────────────────────────────────────────────── */
export default function ProjectSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()

  const [secret, setSecret] = useState('')
  const [config, setConfig] = useState<ProjectConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [configWarning, setConfigWarning] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const [name, setName] = useState('')
  const [webhookUrl, setWebhookUrl] = useState('')
  const [primaryColor, setPrimaryColor] = useState('#4f46e5')
  const [buttonText, setButtonText] = useState('Feedback')
  const [position, setPosition] = useState<'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'>('bottom-right')
  const [shape, setShape] = useState<'pill' | 'square' | 'circle'>('pill')

  const [enabled, setEnabled] = useState(true)
  const [pageRulesMode, setPageRulesMode] = useState<'all' | 'include' | 'exclude'>('all')
  const [pageRulesPatterns, setPageRulesPatterns] = useState<string[]>([])
  const [newPattern, setNewPattern] = useState('')

  const [selectedTemplate, setSelectedTemplate] = useState('general')
  const [formSchema, setFormSchema] = useState<ProjectConfig['formSchema'] | null>(null)
  const [customDescription, setCustomDescription] = useState('')
  const [aiFormLoading, setAiFormLoading] = useState(false)
  const [aiProvider, setAiProvider] = useState<'openai' | 'anthropic' | null | 'loading'>('loading')

  useEffect(() => {
    const stored = localStorage.getItem(`of_secret_${id}`) ?? ''
    setSecret(stored)
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((d: { provider: 'openai' | 'anthropic' | null }) => setAiProvider(d.provider))
      .catch(() => setAiProvider(null))
    getProjectConfig(id)
      .then((cfg) => {
        setConfig(cfg)
        if (cfg.name) setName(cfg.name)
        if (cfg.theme?.primaryColor) setPrimaryColor(cfg.theme.primaryColor)
        if (cfg.theme?.buttonText) setButtonText(cfg.theme.buttonText)
        if (cfg.theme?.position) setPosition(cfg.theme.position)
        if (cfg.theme?.shape) setShape(cfg.theme.shape)
        if (cfg.enabled !== undefined) setEnabled(cfg.enabled)
        if (cfg.pageRules) {
          setPageRulesMode(cfg.pageRules.mode)
          setPageRulesPatterns(cfg.pageRules.patterns ?? [])
        }
        if (cfg.formSchema) {
          setFormSchema(cfg.formSchema)
          setSelectedTemplate(detectTemplate(cfg.formSchema))
        }
      })
      .catch((e: unknown) => {
        setConfigWarning(e instanceof Error ? e.message : 'Could not load project config.')
      })
      .finally(() => setLoading(false))
  }, [id])

  function addPattern() {
    const p = newPattern.trim()
    if (!p || pageRulesPatterns.includes(p)) return
    setPageRulesPatterns((ps) => [...ps, p])
    setNewPattern('')
  }

  async function save() {
    if (!secret) { setError('Enter your project secret to save changes.'); return }
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      const schema = formSchema ?? (selectedTemplate === 'general' ? null : FORM_TEMPLATES.find(t => t.id === selectedTemplate)?.schema ?? null)
      await updateProject(id, secret, {
        name: name.trim() || undefined,
        webhookUrl: webhookUrl || undefined,
        enabled,
        pageRules: { mode: pageRulesMode, patterns: pageRulesPatterns },
        theme: { primaryColor, buttonText, position, shape },
        formSchema: schema ?? undefined,
      })
      localStorage.setItem(`of_secret_${id}`, secret)
      if (name.trim()) localStorage.setItem(`of_project_meta_${id}`, JSON.stringify({ name: name.trim() }))
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!secret) { setError('Enter your project secret to delete.'); return }
    setDeleting(true)
    setError(null)
    try {
      await deleteProject(id, secret)
    } catch (e) {
      const msg = e instanceof Error ? e.message : ''
      // 404 means already gone server-side — still clean up locally
      if (!msg.includes('404') && !msg.includes('not found')) {
        setError(msg || 'Delete failed.')
        setDeleting(false)
        setConfirmDelete(false)
        return
      }
    }
    localStorage.removeItem(`of_secret_${id}`)
    localStorage.removeItem(`of_project_meta_${id}`)
    router.push('/projects')
  }

  async function fetchAiForm() {
    if (!customDescription.trim()) return
    setAiFormLoading(true)
    try {
      const res = await fetch('/api/ai/form', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: customDescription }),
      })
      const data = await res.json() as { schema?: ProjectConfig['formSchema']; error?: string }
      if (data.schema) {
        setFormSchema(data.schema)
        setSelectedTemplate('custom')
      }
    } catch { /* silent */ }
    setAiFormLoading(false)
  }

  const btnRadius = shape === 'square' ? '8px' : shape === 'circle' ? '50%' : '999px'
  const activeSchema: ProjectConfig['formSchema'] | null =
    formSchema ??
    (selectedTemplate === 'general' ? null : (FORM_TEMPLATES.find(t => t.id === selectedTemplate)?.schema ?? null))

  if (loading) {
    return (
      <main style={{ maxWidth: 600, margin: '0 auto', padding: '40px 20px' }}>
        <p style={{ color: 'var(--ink-400)', fontFamily: 'var(--font-mono)', fontSize: 13 }}>Loading…</p>
      </main>
    )
  }

  return (
    <main style={{ maxWidth: 600, margin: '0 auto', padding: '40px 20px 60px', display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <a href="/projects" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-400)', textDecoration: 'none' }}>
            ← All projects
          </a>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Project"
              style={{
                fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 24,
                color: 'var(--ink-900)', border: 'none', background: 'transparent',
                outline: 'none', padding: 0, letterSpacing: '-0.02em', width: '100%',
              }}
            />
          </div>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-500)', margin: '2px 0 0' }}>
            {id}
          </p>
        </div>
        {config !== null && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            padding: '10px 18px', flexShrink: 0,
            background: (config.feedbackCount ?? 0) > 0 ? 'var(--grape-050)' : 'var(--paper-deep)',
            border: '2px solid var(--ink-900)', borderRadius: 'var(--radius-md)',
            boxShadow: '2px 2px 0 var(--ink-900)',
          }}>
            <span style={{
              fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 32,
              color: (config.feedbackCount ?? 0) > 0 ? 'var(--grape-600)' : 'var(--ink-300)', lineHeight: 1,
            }}>
              {config.feedbackCount ?? 0}
            </span>
            <span style={{ fontFamily: 'var(--font-pixel)', fontSize: 9, letterSpacing: '.06em', color: 'var(--ink-500)', marginTop: 4 }}>
              RESPONSES
            </span>
          </div>
        )}
      </div>

      {/* Alerts */}
      {configWarning && (
        <div className="ds-callout ds-callout-tip">
          <div>
            <div className="ds-callout-title">Could not load config from relay</div>
            <div style={{ fontSize: 13, marginTop: 2 }}>{configWarning}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-500)', marginTop: 6, fontFamily: 'var(--font-mono)' }}>
              Relay: {relayUrl}
            </div>
          </div>
        </div>
      )}
      {error && (
        <div className="ds-callout ds-callout-error">
          <div>
            <div className="ds-callout-title">Error</div>
            <div style={{ color: 'var(--danger)', fontSize: 13 }}>{error}</div>
          </div>
        </div>
      )}
      {saved && (
        <div className="ds-callout ds-callout-success">
          <div className="ds-callout-title">Changes saved.</div>
        </div>
      )}

      {/* Authentication */}
      <div className="ds-card">
        <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 12 }}>SECRET</span>
        <div className="ds-field">
          <label className="ds-label" htmlFor="secret">Project secret</label>
          <input
            id="secret"
            type="password"
            className="ds-input ds-input-mono"
            placeholder="sk_live_…"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
          />
          <span className="ds-hint">Required to save changes. Stored only in your browser.</span>
        </div>
      </div>

      {/* Status toggle */}
      <div className="ds-card">
        <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 12 }}>STATUS</span>
        <button
          type="button"
          onClick={() => setEnabled((e) => !e)}
          style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'transparent', border: 'none', cursor: 'pointer', padding: 0 }}
        >
          <div style={{
            width: 44, height: 24, borderRadius: 999,
            background: enabled ? 'var(--grape-600)' : 'var(--ink-200)',
            border: '2px solid var(--ink-900)', boxShadow: '2px 2px 0 var(--ink-900)',
            position: 'relative', transition: 'background 120ms',
            flexShrink: 0,
          }}>
            <div style={{
              position: 'absolute', top: 2,
              left: enabled ? 20 : 2,
              width: 16, height: 16, borderRadius: 999,
              background: '#fff', border: '1.5px solid var(--ink-900)',
              transition: 'left 120ms cubic-bezier(0.2,0.9,0.3,1.2)',
            }} />
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: 'var(--ink-900)' }}>
              {enabled ? 'Widget active' : 'Widget disabled'}
            </div>
            <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--ink-500)', marginTop: 1 }}>
              {enabled ? 'Visible on your site' : 'Hidden everywhere — no snippet changes needed'}
            </div>
          </div>
        </button>
      </div>

      {/* Webhook */}
      <div className="ds-card">
        <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 12 }}>WEBHOOK</span>
        <div className="ds-field">
          <label className="ds-label" htmlFor="webhookUrl">Webhook URL</label>
          <input
            id="webhookUrl"
            type="url"
            className="ds-input"
            placeholder="Leave blank to keep existing"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
          />
        </div>
      </div>

      {/* Form type */}
      <div className="ds-card">
        <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 12 }}>FORM TYPE</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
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
        {formSchema && selectedTemplate === 'custom' && (
          <div className="ds-callout ds-callout-success" style={{ marginBottom: 12 }}>
            <div className="ds-callout-title">Custom form: {formSchema.title}</div>
          </div>
        )}
        {aiProvider === null && (
          <div className="ds-callout ds-callout-tip" style={{ marginBottom: 12, fontSize: 13 }}>
            <div>
              <div className="ds-callout-title">AI features disabled</div>
              Set <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>OPENAI_API_KEY</code> or{' '}
              <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>ANTHROPIC_API_KEY</code> to enable AI form generation.
            </div>
          </div>
        )}
        <div className="ds-field">
          <label className="ds-label">Or describe a custom form — Pip will build it</label>
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <input
              type="text"
              className="ds-input"
              style={{ flex: 1 }}
              placeholder="Monthly satisfaction survey with a comment"
              value={customDescription}
              onChange={(e) => setCustomDescription(e.target.value)}
              disabled={aiProvider === null || aiProvider === 'loading'}
            />
            <button
              type="button"
              className="ds-btn ds-btn-secondary ds-btn-sm"
              disabled={!customDescription.trim() || aiFormLoading || aiProvider === null || aiProvider === 'loading'}
              onClick={fetchAiForm}
            >
              {aiFormLoading ? '…' : 'AI →'}
            </button>
          </div>
        </div>
      </div>

      {/* Page rules */}
      <div className="ds-card">
        <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 12 }}>PAGE RULES</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ds-field">
            <label className="ds-label">Show widget on</label>
            <select
              className="ds-input ds-select"
              value={pageRulesMode}
              onChange={(e) => setPageRulesMode(e.target.value as typeof pageRulesMode)}
            >
              <option value="all">All pages</option>
              <option value="include">Only matching pages</option>
              <option value="exclude">All pages except matching</option>
            </select>
          </div>
          {pageRulesMode !== 'all' && (
            <>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="ds-input ds-input-mono"
                  style={{ flex: 1 }}
                  placeholder="/blog/* or /pricing"
                  value={newPattern}
                  onChange={(e) => setNewPattern(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPattern() } }}
                />
                <button
                  type="button"
                  className="ds-btn ds-btn-secondary ds-btn-sm"
                  disabled={!newPattern.trim()}
                  onClick={addPattern}
                >
                  Add
                </button>
              </div>
              {pageRulesPatterns.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {pageRulesPatterns.map((pattern, i) => (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '6px 10px', background: 'var(--paper-deep)',
                      border: '2px solid var(--ink-900)', borderRadius: 'var(--radius-md)',
                      fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-700)',
                    }}>
                      <span>{pattern}</span>
                      <button
                        type="button"
                        onClick={() => setPageRulesPatterns((ps) => ps.filter((_, j) => j !== i))}
                        style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--ink-400)', fontSize: 16, lineHeight: 1, padding: '0 2px' }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 12, color: 'var(--ink-400)', fontFamily: 'var(--font-mono)', margin: 0 }}>
                  No patterns yet — widget will {pageRulesMode === 'include' ? 'be hidden everywhere' : 'show everywhere'}.
                </p>
              )}
              <p style={{ fontSize: 12, color: 'var(--ink-500)', margin: 0 }}>
                Use <code style={{ fontFamily: 'var(--font-mono)' }}>*</code> as a wildcard (e.g. <code style={{ fontFamily: 'var(--font-mono)' }}>/blog/*</code>).
                Matched against the URL path only.
              </p>
            </>
          )}
        </div>
      </div>

      {/* Theme + Preview */}
      <div className="ds-card">
        <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 12 }}>THEME</span>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 16 }}>
          <div className="ds-field">
            <label className="ds-label">Button colour</label>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                style={{ width: 38, height: 38, padding: 2, cursor: 'pointer', border: '2px solid var(--ink-900)', borderRadius: 'var(--radius-sm)' }}
              />
              <input
                type="text"
                className="ds-input ds-input-mono"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                style={{ flex: 1 }}
              />
            </div>
          </div>
          <div className="ds-field">
            <label className="ds-label">Button text</label>
            <input
              type="text"
              className="ds-input"
              value={buttonText}
              onChange={(e) => setButtonText(e.target.value)}
              maxLength={24}
            />
          </div>
          <div className="ds-field">
            <label className="ds-label">Position</label>
            <select className="ds-input ds-select" value={position} onChange={(e) => setPosition(e.target.value as typeof position)}>
              <option value="bottom-right">Bottom right</option>
              <option value="bottom-left">Bottom left</option>
              <option value="top-right">Top right</option>
              <option value="top-left">Top left</option>
            </select>
          </div>
          <div className="ds-field">
            <label className="ds-label">Shape</label>
            <select className="ds-input ds-select" value={shape} onChange={(e) => setShape(e.target.value as typeof shape)}>
              <option value="pill">Pill</option>
              <option value="square">Square</option>
              <option value="circle">Circle</option>
            </select>
          </div>
        </div>

        {/* Live preview: button + form panel */}
        <div className="ds-preview" style={{ height: 'auto', minHeight: 96 }}>
          <span className="ds-preview-label">PREVIEW</span>
          <div style={{
            position: 'absolute',
            bottom: position.startsWith('bottom') ? 12 : 'auto',
            top: position.startsWith('top') ? 12 : 'auto',
            right: position.endsWith('right') ? 12 : 'auto',
            left: position.endsWith('left') ? 12 : 'auto',
          }}>
            <button
              type="button"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7,
                padding: shape === 'circle' ? '10px' : '9px 16px',
                background: primaryColor, color: '#fff',
                fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13,
                border: '2px solid var(--ink-900)', borderRadius: btnRadius,
                cursor: 'default', boxShadow: 'var(--shadow-sticker)',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><line x1="9" y1="9" x2="15" y2="9"/><line x1="9" y1="13" x2="13" y2="13"/>
              </svg>
              {shape !== 'circle' && buttonText}
            </button>
          </div>
        </div>

        {/* Form panel mockup */}
        <div style={{
          marginTop: 10, border: '2px solid var(--ink-900)', borderRadius: 'var(--radius-md)',
          background: '#fff', overflow: 'hidden', boxShadow: 'var(--shadow-sticker)',
        }}>
          <div style={{
            background: primaryColor, padding: '12px 16px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: '#fff' }}>
              {activeSchema?.title ?? 'Feedback'}
            </span>
            <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: 18, lineHeight: 1, cursor: 'default' }}>×</span>
          </div>
          <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {activeSchema
              ? activeSchema.fields.map((f) => (
                <div key={f.id}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 12, color: 'var(--ink-700)', marginBottom: 4 }}>
                    {f.label}{f.required && <span style={{ color: 'var(--danger)', marginLeft: 2 }}>*</span>}
                  </div>
                  <FieldPreview field={f} />
                </div>
              ))
              : (
                <>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 12, color: 'var(--ink-700)', marginBottom: 4 }}>
                      Title <span style={{ color: 'var(--danger)', marginLeft: 2 }}>*</span>
                    </div>
                    <input disabled type="text" style={{ fontFamily: 'var(--font-body)', fontSize: 13, border: '1.5px solid var(--ink-200)', borderRadius: 6, padding: '6px 10px', background: '#fff', width: '100%', boxSizing: 'border-box', opacity: 0.6 }} placeholder="Short summary" />
                  </div>
                  <div>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 12, color: 'var(--ink-700)', marginBottom: 4 }}>
                      Description <span style={{ color: 'var(--danger)', marginLeft: 2 }}>*</span>
                    </div>
                    <textarea disabled style={{ fontFamily: 'var(--font-body)', fontSize: 13, border: '1.5px solid var(--ink-200)', borderRadius: 6, padding: '6px 10px', background: '#fff', width: '100%', boxSizing: 'border-box', height: 60, resize: 'none', opacity: 0.6 }} placeholder="Tell us more…" />
                  </div>
                </>
              )
            }
            <button
              type="button"
              style={{
                background: primaryColor, color: '#fff', border: '2px solid var(--ink-900)',
                borderRadius: btnRadius, padding: '8px 16px', cursor: 'default',
                fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13,
                boxShadow: 'var(--shadow-sticker)',
              }}
            >
              Send feedback
            </button>
          </div>
        </div>
      </div>

      {/* Save */}
      <button
        type="button"
        className="ds-btn ds-btn-primary ds-btn-full"
        disabled={saving}
        onClick={save}
      >
        {saving ? 'Saving…' : 'Save changes →'}
      </button>

      {/* Install snippet */}
      <div>
        <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 10 }}>INSTALL SNIPPET</span>
        <CodeBlock
          filename="index.html"
          code={`<script src="https://cdn.jsdelivr.net/npm/@openfeedback/core@1/dist/loader.js"></script>\n<script>OpenFeedback('init', { projectId: '${id}' })</script>`}
          multiline
        />
      </div>

      {/* Danger zone */}
      <div className="ds-card" style={{ borderColor: 'var(--danger)', boxShadow: '3px 3px 0 var(--danger)' }}>
        <span className="ds-label-pixel" style={{ display: 'block', marginBottom: 8, color: 'var(--danger)' }}>DANGER ZONE</span>
        <p style={{ fontSize: 13, color: 'var(--ink-500)', margin: '0 0 14px' }}>
          Permanently delete this project and all its settings. This cannot be undone.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            className="ds-btn ds-btn-sm"
            style={{ background: 'var(--danger-100)', color: 'var(--danger)', border: '2px solid var(--danger)', boxShadow: '2px 2px 0 var(--danger)' }}
            onClick={() => setConfirmDelete(true)}
          >
            Delete project
          </button>
        ) : (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: 'var(--ink-700)' }}>Are you sure?</span>
            <button
              type="button"
              className="ds-btn ds-btn-sm"
              style={{ background: 'var(--danger)', color: '#fff', border: '2px solid var(--danger)', boxShadow: '2px 2px 0 #a01010' }}
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? 'Deleting…' : 'Yes, delete'}
            </button>
            <button
              type="button"
              className="ds-btn ds-btn-secondary ds-btn-sm"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
