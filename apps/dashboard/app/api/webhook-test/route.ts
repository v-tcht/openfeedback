import { NextRequest, NextResponse } from 'next/server'
import { assertPublicUrl } from '@/lib/ssrf'

export async function POST(req: NextRequest) {
  const { webhookUrl } = (await req.json()) as { webhookUrl?: string }
  if (!webhookUrl) return NextResponse.json({ error: 'webhookUrl required' }, { status: 400 })

  try {
    await assertPublicUrl(webhookUrl)
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 422 })
  }

  try {
    const isSlack = webhookUrl.includes('hooks.slack.com')
    const isDiscord = webhookUrl.includes('discord.com/api/webhooks')

    let body: string
    if (isSlack) {
      body = JSON.stringify({ text: '👋 OpenFeedback webhook test — everything is connected!' })
    } else if (isDiscord) {
      body = JSON.stringify({ content: '👋 OpenFeedback webhook test — everything is connected!' })
    } else {
      body = JSON.stringify({ test: true, message: 'OpenFeedback webhook test' })
    }

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal: AbortSignal.timeout(5000),
    })

    if (!res.ok) {
      return NextResponse.json({ error: `Webhook returned ${res.status}` }, { status: 422 })
    }
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'Could not reach webhook URL' }, { status: 422 })
  }
}
