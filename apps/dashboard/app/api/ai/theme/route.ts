import { NextRequest, NextResponse } from 'next/server'
import { assertPublicUrl } from '@/lib/ssrf'
import { callAI } from '@/lib/ai'

const PROMPT = (title: string, h1: string, metaColor: string, colors: string) =>
  `You are configuring a feedback widget for a website. Propose a theme that fits its brand.

Website title: "${title}"
Main heading: "${h1}"
Theme-color meta: "${metaColor}"
Inline CSS colors found: ${colors || 'none'}

Return ONLY valid JSON matching this shape (no markdown, no explanation):
{
  "primaryColor": "<hex color>",
  "buttonText": "<max 20 chars, NOT the word Feedback, fits the brand voice>",
  "position": "bottom-right" | "bottom-left" | "top-right" | "top-left",
  "shape": "pill" | "square" | "circle"
}

For professional/enterprise sites choose corporate language (e.g. "Submit report", "Share input").
For casual/consumer sites choose warmer language (e.g. "Share thoughts", "Tell us more").
Never use the word "Feedback" literally.`

export async function POST(req: NextRequest) {
  const { siteUrl } = (await req.json()) as { siteUrl?: string }
  if (!siteUrl) return NextResponse.json({ error: 'siteUrl required' }, { status: 400 })

  try {
    await assertPublicUrl(siteUrl)
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 422 })
  }

  let html = ''
  try {
    const res = await fetch(siteUrl, {
      headers: { 'User-Agent': 'OpenFeedback/1.0' },
      signal: AbortSignal.timeout(5000),
    })
    html = await res.text()
  } catch {
    return NextResponse.json({ error: 'Could not fetch that URL' }, { status: 422 })
  }

  const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() ?? ''
  const metaColor = html.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["']/i)?.[1] ?? ''
  const h1 = html.match(/<h1[^>]*>([^<]*)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '').trim() ?? ''
  const inlineColors = [...html.matchAll(/(?:color|background)[^;:]*:\s*(#[0-9a-f]{3,6})/gi)]
    .map((m) => m[1].toLowerCase())
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 8)
    .join(', ')

  try {
    const text = await callAI(PROMPT(title, h1, metaColor, inlineColors))
    const data = JSON.parse(text)
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI request failed'
    const status = msg.includes('No AI provider') ? 503 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
