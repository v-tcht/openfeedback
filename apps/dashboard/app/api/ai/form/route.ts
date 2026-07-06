import { NextRequest, NextResponse } from 'next/server'
import { callAI } from '@/lib/ai'

const PROMPT = (description: string) => `You are configuring a feedback widget. The user described what they want to collect:
"${description}"

Return ONLY valid JSON matching this shape (no markdown, no explanation):
{
  "title": "<modal header, e.g. 'How are we doing?'>",
  "fields": [
    {
      "id": "<snake_case>",
      "type": "text" | "textarea" | "rating" | "nps" | "select" | "boolean",
      "label": "<concise, actionable label>",
      "required": true | false,
      "options": ["..."],  // only for type=select
      "min": 0,            // only for nps (0) or rating (1)
      "max": 10            // only for nps (10) or rating (5)
    }
  ],
  "submitText": "<e.g. Send, Submit, Rate>"
}

Rules:
- Use 2–4 fields maximum.
- Prefer specific, actionable labels (not generic "Comments").
- For NPS: use type=nps, min=0, max=10.
- For star rating: use type=rating, min=1, max=5.
- If the user mentions "recommend" or "score", use NPS.
- submitText should match the form's tone.`

export async function POST(req: NextRequest) {
  const { description } = (await req.json()) as { description?: string }
  if (!description?.trim()) return NextResponse.json({ error: 'description required' }, { status: 400 })

  try {
    const text = await callAI(PROMPT(description))
    const data = JSON.parse(text)
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI request failed'
    const status = msg.includes('No AI provider') ? 503 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
