const RELAY_URL =
  process.env.NEXT_PUBLIC_RELAY_URL ??
  (process.env.NODE_ENV === 'development' ? 'http://localhost:8080' : 'https://relay.openfeedback.dev')

export const relayUrl = RELAY_URL

export interface ProjectConfig {
  name?: string
  enabled?: boolean
  pageRules?: {
    mode: 'all' | 'include' | 'exclude'
    patterns: string[]
  }
  feedbackCount?: number
  theme?: {
    primaryColor?: string
    buttonText?: string
    position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'
    shape?: 'pill' | 'square' | 'circle'
  }
  formSchema?: {
    title: string
    fields: Array<{
      id: string
      type: string
      label: string
      required?: boolean
      options?: string[]
      min?: number
      max?: number
    }>
    submitText?: string
  }
}

export async function createProject(data: {
  webhookUrl: string
  theme?: ProjectConfig['theme']
  formSchema?: ProjectConfig['formSchema']
}): Promise<{ projectId: string; secret: string }> {
  const res = await fetch(`${RELAY_URL}/v1/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { message?: string }).message ?? `Server error ${res.status}`)
  }
  return res.json()
}

export async function updateProject(
  projectId: string,
  secret: string,
  patch: Partial<{
    name: string
    webhookUrl: string
    enabled: boolean
    pageRules: ProjectConfig['pageRules']
    theme: ProjectConfig['theme']
    formSchema: ProjectConfig['formSchema']
  }>,
): Promise<void> {
  const res = await fetch(`${RELAY_URL}/v1/projects/${projectId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
    body: JSON.stringify(patch),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { message?: string }).message ?? `Server error ${res.status}`)
  }
}

export async function deleteProject(projectId: string, secret: string): Promise<void> {
  let res: Response
  try {
    res = await fetch(`${RELAY_URL}/v1/projects/${projectId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${secret}` },
    })
  } catch {
    throw new Error(`Could not reach the relay server at ${RELAY_URL}. Is it running?`)
  }
  if (res.status === 403) throw new Error('Invalid secret — cannot delete project.')
  if (res.status === 404) throw new Error('project not found (404)')
  if (!res.ok) throw new Error(`Server error ${res.status}`)
}

export async function getProjectConfig(projectId: string): Promise<ProjectConfig> {
  let res: Response
  try {
    res = await fetch(`${RELAY_URL}/v1/projects/${projectId}/config`)
  } catch {
    throw new Error(`Could not reach the relay server at ${RELAY_URL}. Is it running?`)
  }
  if (res.status === 404) throw new Error(`Project not found (it may have been lost if the server restarted — the in-memory store does not persist).`)
  if (!res.ok) throw new Error(`Server error ${res.status}`)
  return res.json()
}
