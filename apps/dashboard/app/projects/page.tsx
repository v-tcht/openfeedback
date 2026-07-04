'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { getProjectConfig, type ProjectConfig } from '@/lib/relay'

interface ProjectMeta {
  webhookUrl: string
  createdAt: string
}

interface ProjectEntry {
  id: string
  secret: string
  meta: ProjectMeta | null
  config: ProjectConfig | null
  loading: boolean
}

function loadFromStorage(): ProjectEntry[] {
  const entries: ProjectEntry[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith('of_secret_')) continue
    const id = key.slice('of_secret_'.length)
    const secret = localStorage.getItem(key) ?? ''
    const rawMeta = localStorage.getItem(`of_project_meta_${id}`)
    const meta: ProjectMeta | null = rawMeta ? JSON.parse(rawMeta) : null
    entries.push({ id, secret, meta, config: null, loading: true })
  }
  return entries.sort((a, b) => {
    const ta = a.meta?.createdAt ?? ''
    const tb = b.meta?.createdAt ?? ''
    return tb.localeCompare(ta)
  })
}

function FeedbackBadge({ count }: { count: number }) {
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: '10px 18px',
      background: count > 0 ? 'var(--grape-050)' : 'var(--paper-deep)',
      border: '2px solid var(--ink-900)', borderRadius: 'var(--radius-md)',
      boxShadow: '2px 2px 0 var(--ink-900)',
      minWidth: 68,
    }}>
      <span style={{
        fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 26,
        color: count > 0 ? 'var(--grape-600)' : 'var(--ink-300)', lineHeight: 1,
      }}>{count}</span>
      <span style={{ fontFamily: 'var(--font-pixel)', fontSize: 9, letterSpacing: '.06em', color: 'var(--ink-500)', marginTop: 4 }}>
        RESPONSES
      </span>
    </div>
  )
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectEntry[]>([])
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    const entries = loadFromStorage()
    setProjects(entries)
    setMounted(true)

    entries.forEach((entry, i) => {
      getProjectConfig(entry.id)
        .then((config) => {
          setProjects((prev) => prev.map((p, j) => j === i ? { ...p, config, loading: false } : p))
        })
        .catch(() => {
          setProjects((prev) => prev.map((p, j) => j === i ? { ...p, loading: false } : p))
        })
    })
  }, [])

  if (!mounted) return null

  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: '40px 20px 60px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <div>
          <h1 style={{
            fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 28,
            color: 'var(--ink-900)', margin: 0, letterSpacing: '-0.02em',
          }}>
            My projects
          </h1>
          <p style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--ink-500)', margin: '4px 0 0' }}>
            {projects.length} project{projects.length !== 1 ? 's' : ''} stored in this browser
          </p>
        </div>
        <Link href="/new" className="ds-btn ds-btn-primary ds-btn-sm">
          New project →
        </Link>
      </div>

      {projects.length === 0 ? (
        <div style={{
          textAlign: 'center', padding: '48px 24px',
          border: '2px dashed var(--paper-line)', borderRadius: 'var(--radius-lg)',
          color: 'var(--ink-500)',
        }}>
          <p style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 16, margin: '0 0 12px' }}>
            No projects yet
          </p>
          <p style={{ fontSize: 14, margin: '0 0 20px' }}>
            Create your first feedback widget in about a minute.
          </p>
          <Link href="/new" className="ds-btn ds-btn-primary">
            Create a project →
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      )}

      <p style={{ marginTop: 32, fontSize: 12, color: 'var(--ink-300)', fontFamily: 'var(--font-mono)' }}>
        Projects are stored in this browser&apos;s localStorage. Opening a different browser or device requires entering the project ID manually at /projects/[id].
      </p>
    </main>
  )
}

function ProjectCard({ project: p }: { project: ProjectEntry }) {
  const createdAt = p.meta?.createdAt
    ? new Date(p.meta.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : null

  const webhookHost = (() => {
    try { return new URL(p.meta?.webhookUrl ?? '').hostname } catch { return p.meta?.webhookUrl ?? '' }
  })()

  return (
    <div style={{
      display: 'flex', alignItems: 'stretch', gap: 0,
      background: 'var(--white)',
      border: '2px solid var(--ink-900)', borderRadius: 'var(--radius-lg)',
      boxShadow: 'var(--shadow-sticker)',
      overflow: 'hidden',
    }}>
      {/* Left content */}
      <div style={{ flex: 1, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{
            fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 14,
            color: 'var(--ink-900)', letterSpacing: '-.01em',
          }}>
            {p.id}
          </span>
          {p.config?.formSchema?.title && (
            <span className="ds-badge" style={{ fontSize: 9 }}>
              {p.config.formSchema.title}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {webhookHost && (
            <span style={{ fontSize: 12, color: 'var(--ink-500)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontFamily: 'var(--font-pixel)', fontSize: 8, color: 'var(--ink-300)' }}>WEBHOOK</span>
              {webhookHost}
            </span>
          )}
          {createdAt && (
            <span style={{ fontSize: 12, color: 'var(--ink-500)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ fontFamily: 'var(--font-pixel)', fontSize: 8, color: 'var(--ink-300)' }}>CREATED</span>
              {createdAt}
            </span>
          )}
        </div>
        <div style={{ marginTop: 4 }}>
          <Link
            href={`/projects/${p.id}`}
            className="ds-btn ds-btn-ghost ds-btn-sm"
            style={{ paddingLeft: 0 }}
          >
            Settings →
          </Link>
        </div>
      </div>

      {/* Right: feedback count */}
      <div style={{
        display: 'flex', alignItems: 'center', padding: '16px',
        borderLeft: '2px solid var(--paper-line)',
        background: 'var(--paper)',
      }}>
        {p.loading ? (
          <div style={{
            minWidth: 68, textAlign: 'center',
            fontFamily: 'var(--font-pixel)', fontSize: 9,
            color: 'var(--ink-300)', letterSpacing: '.06em',
          }}>
            LOADING…
          </div>
        ) : (
          <FeedbackBadge count={p.config?.feedbackCount ?? 0} />
        )}
      </div>
    </div>
  )
}
