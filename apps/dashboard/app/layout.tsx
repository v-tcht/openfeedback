import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'OpenFeedback',
  description: 'Add feedback to your site in minutes',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <header className="ds-topbar">
          <div className="ds-logo-mark" />
          <a href="/" className="ds-wordmark">
            Open<b>Feedback</b>
          </a>
          <nav style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 20 }}>
            <a
              href="/projects"
              style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 13, color: 'var(--ink-500)', textDecoration: 'none' }}
            >
              Projects
            </a>
            <a
              href="https://github.com/openfeedback/openfeedback"
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: 13, color: 'var(--ink-500)', textDecoration: 'none' }}
            >
              GitHub
            </a>
            <a href="/new" className="ds-btn ds-btn-primary ds-btn-sm">
              New project →
            </a>
          </nav>
        </header>
        {children}
      </body>
    </html>
  )
}
