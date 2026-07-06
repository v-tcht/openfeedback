export type AIProvider = 'openai' | 'anthropic' | null

export function detectProvider(): AIProvider {
  if (process.env.OPENAI_API_KEY) return 'openai'
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic'
  return null
}

/**
 * Send a JSON-mode prompt to whichever LLM provider is configured.
 * Returns the raw text content of the response (always valid JSON when
 * the prompt instructs the model to respond only in JSON).
 * Throws with a user-readable message if no provider is configured or the
 * API call fails.
 */
export async function callAI(prompt: string): Promise<string> {
  const provider = detectProvider()
  if (!provider) {
    throw new Error(
      'No AI provider configured. Set OPENAI_API_KEY or ANTHROPIC_API_KEY in your .env.local.',
    )
  }

  if (provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'gpt-4.1-mini',
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
      }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({})) as { error?: { message?: string } }
      throw new Error(err.error?.message ?? `OpenAI error ${res.status}`)
    }
    const data = await res.json() as { choices: Array<{ message: { content: string } }> }
    return data.choices[0]?.message?.content ?? '{}'
  }

  // Anthropic — Claude models respond reliably to JSON-only instructions via system prompt
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      system: 'Respond ONLY with valid JSON. No markdown fences, no explanation.',
      messages: [{ role: 'user', content: prompt }],
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: { message?: string } }
    throw new Error(err.error?.message ?? `Anthropic error ${res.status}`)
  }
  const data = await res.json() as { content: Array<{ text: string }> }
  return data.content[0]?.text ?? '{}'
}
