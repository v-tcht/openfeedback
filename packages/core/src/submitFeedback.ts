import type { FeedbackIssue, FeedbackSubmitArgs } from './types'

const DEFAULT_RELAY = 'https://relay.openfeedback.dev'

interface FeedbackApiResponse {
  id: string
  screenshots: string[]
}

export async function submitFeedback(args: FeedbackSubmitArgs): Promise<FeedbackIssue> {
  if (!args.projectId && !args.endpoint) {
    throw new Error('OpenFeedback: either projectId or endpoint must be configured')
  }

  const form = new FormData()

  if (args.projectId) {
    // SaaS mode: projectId + relay
    form.append('project_id', args.projectId)
    if (args.formData) {
      form.append('form_data', JSON.stringify(args.formData))
    } else {
      // Use !== undefined so an empty string still reaches the server
      if (args.title !== undefined) form.append('title', args.title)
      if (args.description !== undefined) form.append('description', args.description)
    }
  } else {
    // Legacy mode: title + description required
    form.append('title', args.title ?? '')
    form.append('description', args.description ?? '')
  }

  if (args.userName) form.append('user_name', args.userName)
  if (args.userEmail) form.append('user_email', args.userEmail)
  form.append('environment', JSON.stringify(args.environment))
  for (const file of args.screenshots) {
    form.append('screenshots', file, file.name)
  }

  const headers: Record<string, string> = {}
  let feedbackUrl: string
  if (args.projectId) {
    feedbackUrl = `${args.relayUrl ?? DEFAULT_RELAY}/v1/projects/${args.projectId}/feedback`
  } else {
    feedbackUrl = `${args.endpoint!.replace(/\/+$/, '')}/v1/feedback`
    if (args.projectKey) headers['X-Project-Key'] = args.projectKey
  }

  const res = await fetch(feedbackUrl, {
    method: 'POST',
    headers,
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
