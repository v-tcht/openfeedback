import dns from 'dns/promises'

const PRIVATE_PATTERNS = [
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\./,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i,
]

function isPrivateIp(ip: string): boolean {
  return PRIVATE_PATTERNS.some((re) => re.test(ip))
}

/**
 * Throws if the URL points to an internal/private host.
 * Call before server-side fetch() of any user-supplied URL.
 */
export async function assertPublicUrl(raw: string): Promise<void> {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error('Invalid URL')
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('URL must use http or https')
  }

  const host = url.hostname.toLowerCase()

  if (host === 'localhost') throw new Error('URL resolves to a private address')
  if (isPrivateIp(host)) throw new Error('URL resolves to a private address')

  // For hostnames (not bare IPs), resolve and check all returned addresses
  const isBarIp = /^[\d.]+$/.test(host) || host.includes(':')
  if (!isBarIp) {
    let records: { address: string; family: number }[]
    try {
      records = await dns.lookup(host, { all: true })
    } catch {
      throw new Error('Could not resolve hostname')
    }
    for (const { address } of records) {
      if (isPrivateIp(address)) throw new Error('URL resolves to a private address')
    }
  }
}
