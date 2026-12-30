import { BlockList, isIP } from 'node:net'

// Address ranges an outside request must never reach: loopback, private networks,
// link-local (cloud metadata at 169.254.169.254), carrier NAT, multicast, reserved.
const blocked = new BlockList()
const v4 = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]
const v6 = [
  ['::', 128], ['::1', 128], ['100::', 64], ['2001::', 23], ['2001:db8::', 32],
  ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
]
for (const [net, prefix] of v4) blocked.addSubnet(net, prefix, 'ipv4')
for (const [net, prefix] of v6) blocked.addSubnet(net, prefix, 'ipv6')

// Pulls an embedded IPv4 address out of IPv4-mapped (::ffff:a.b.c.d), NAT64 (64:ff9b::)
// and 6to4 forms, which would otherwise sneak a private address past the IPv6 checks.
const embeddedV4 = address => {
  const lower = address.toLowerCase()
  const dotted = lower.match(/^(?:::ffff:|64:ff9b::|::)(\d+\.\d+\.\d+\.\d+)$/)
  if (dotted) return dotted[1]
  const hex = lower.match(/^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
  if (hex) {
    const hi = parseInt(hex[1], 16)
    const lo = parseInt(hex[2], 16)
    return [hi >> 8, hi & 255, lo >> 8, lo & 255].join('.')
  }
  const sixToFour = lower.match(/^2002:([0-9a-f]{1,4}):([0-9a-f]{1,4}):/)
  if (sixToFour) {
    const hi = parseInt(sixToFour[1], 16)
    const lo = parseInt(sixToFour[2], 16)
    return [hi >> 8, hi & 255, lo >> 8, lo & 255].join('.')
  }
  return null
}

export const isBlockedAddress = address => {
  const family = isIP(address)
  if (family === 4) return blocked.check(address, 'ipv4')
  if (family === 6) {
    const inner = embeddedV4(address)
    if (inner) return blocked.check(inner, 'ipv4')
    return blocked.check(address, 'ipv6')
  }
  return true // not an IP address at all: refuse
}

const blockedNames = /(^|\.)(localhost|local|internal|localdomain|home\.arpa)$/i

export class ProxyError extends Error {
  constructor(code, message, status = 400) {
    super(message)
    this.code = code
    this.status = status
  }
}

// Checks a URL's shape and every address its host name resolves to.
export const checkTarget = async (rawUrl, lookup) => {
  let url
  try {
    url = new URL(rawUrl)
  } catch {
    throw new ProxyError('invalid_url', 'That is not a valid URL.')
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new ProxyError('invalid_url', 'Only http and https URLs are supported.')
  }
  if (url.username || url.password) {
    throw new ProxyError('invalid_url', 'Put credentials in the auth fields, not in the URL.')
  }
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (blockedNames.test(host)) {
    throw new ProxyError('blocked_address', 'Filtable only calls public internet addresses.')
  }
  let addresses
  if (isIP(host)) {
    addresses = [host]
  } else {
    try {
      addresses = (await lookup(host)).map(entry => entry.address)
    } catch {
      throw new ProxyError('dns', `Filtable couldn't find a server called ${host}.`, 502)
    }
  }
  if (!addresses.length || addresses.some(isBlockedAddress)) {
    throw new ProxyError('blocked_address', 'Filtable only calls public internet addresses.')
  }
  return url
}
