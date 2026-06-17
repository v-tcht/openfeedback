/** @jsxImportSource preact */
import { useState } from 'preact/hooks'
import { IconChevronRight } from '../icons'
import type { FeedbackEnvironment } from '../types'

interface Row {
  label: string
  value: string
}

function buildRows(env: FeedbackEnvironment): Row[] {
  const rows: Row[] = []
  const extra = env.extra ?? {}

  if (env.route) rows.push({ label: 'Route', value: env.route })
  if (env.viewport && env.screen) {
    rows.push({
      label: 'Display',
      value: `${env.viewport.width}×${env.viewport.height} (screen ${env.screen.width}×${env.screen.height})`,
    })
  }
  if (env.user_agent) rows.push({ label: 'Browser', value: env.user_agent })
  if (extra.timezone || extra.language) {
    rows.push({
      label: 'Locale',
      value: [extra.language, extra.timezone].filter(Boolean).join(' · '),
    })
  }
  if (env.app_version) rows.push({ label: 'Version', value: env.app_version })
  if (env.app_commit_sha) rows.push({ label: 'Commit', value: env.app_commit_sha })
  if (extra.recent_logs) {
    let count = 0
    try {
      count = (JSON.parse(extra.recent_logs) as unknown[]).length
    } catch {
      count = 0
    }
    rows.push({ label: 'Recent logs', value: `${count} captured` })
  }
  return rows
}

interface Props {
  environment: FeedbackEnvironment | null
}

export function ContextDisclosure({ environment }: Props) {
  const [open, setOpen] = useState(false)
  const rows = environment ? buildRows(environment) : []

  if (rows.length === 0) return null

  return (
    <div class="of-ctx">
      <button
        type="button"
        class={`of-ctx-toggle${open ? ' of-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <IconChevronRight />
        Technical context <span class="of-ctx-muted">({rows.length})</span>
      </button>
      {open && (
        <dl class="of-ctx-list">
          {rows.map((r, i) => (
            <div key={i} class="of-ctx-row">
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}
