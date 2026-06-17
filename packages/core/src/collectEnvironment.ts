import { getRecentLogs } from './errorBuffer'
import type { FeedbackEnvironment, FeedbackIdentity, OpenFeedbackConfig } from './types'

/**
 * Collect the generic browser environment for a feedback report. App-specific
 * collection (map state, app store, filters) is intentionally dropped — the
 * widget is framework- and app-agnostic. Build markers come from config.
 */
export function collectEnvironment(config: OpenFeedbackConfig): FeedbackEnvironment {
  const extra: Record<string, string> = {
    language: navigator.language,
    platform: navigator.platform,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }

  if (config.enableLogs !== false) {
    const logs = getRecentLogs()
    if (logs.length) {
      extra.recent_logs = JSON.stringify(
        logs.map((l) => ({
          ts: new Date(l.ts).toISOString(),
          level: l.level,
          message: l.message.slice(0, 500),
          stack: l.stack?.slice(0, 1000),
        })),
      )
    }
  }

  return {
    user_agent: navigator.userAgent,
    url: window.location.href,
    route: window.location.pathname + window.location.search,
    app_version: config.appVersion,
    app_commit_sha: config.appCommit,
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      device_pixel_ratio: window.devicePixelRatio,
    },
    screen: {
      width: window.screen.width,
      height: window.screen.height,
    },
    extra,
  }
}

export function collectIdentity(config: OpenFeedbackConfig): FeedbackIdentity {
  const user = config.user
  if (!user) return {}
  return {
    userName: user.name || undefined,
    userEmail: user.email || undefined,
  }
}
