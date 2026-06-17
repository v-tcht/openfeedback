import type { FeedbackIssue, FeedbackSubmitArgs } from './types'

interface FeedbackApiResponse {
  id: string
  screenshots: string[]
}

/**
 * Build the multipart FormData and POST it to `${endpoint}/v1/feedback`,
 * authenticated with the publishable project key via the X-Project-Key
 * header (not a bearer token — the key is safe to ship in the browser).
 */
export async function submitFeedback(args: FeedbackSubmitArgs): Promise<FeedbackIssue> {
  const form = new FormData()
  form.append('title', args.title)
  form.append('description', args.description)
  if (args.userName) form.append('user_name', args.userName)
  if (args.userEmail) form.append('user_email', args.userEmail)
  form.append('environment', JSON.stringify(args.environment))
  for (const file of args.screenshots) {
    form.append('screenshots', file, file.name)
  }

  const endpoint = args.endpoint.replace(/\/+$/, '')
  // Do NOT set Content-Type manually: the browser must add the multipart
  // boundary itself.
  const res = await fetch(`${endpoint}/v1/feedback`, {
    method: 'POST',
    headers: { 'X-Project-Key': args.projectKey },
    body: form,
  })

  if (!res.ok) {
    let message = `Feedback submission failed (${res.status})`
    try {
      const body = (await res.json()) as { message?: string; error?: string }
      message = body.message || body.error || message
    } catch {
      // non-JSON error body — keep the status-based message
    }
    throw new Error(message)
  }

  const data = (await res.json()) as FeedbackApiResponse
  return {
    id: data.id,
    screenshots: data.screenshots ?? [],
  }
}
