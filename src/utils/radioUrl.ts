function isPrivateIpv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true; // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
  if (a === 169 && b === 254) return true; // link-local 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  return false;
}

/**
 * Returns false for localhost, .local/.localhost, loopback, link-local, private RFC1918,
 * CGNAT, and IPv6 ULA/link-local/loopback/IPv4-mapped-private hosts.
 */
export function isPublicHttpHostname(rawHostname: string): boolean {
  const host = (rawHostname || '').trim().toLowerCase().replace(/\.+$/, '');
  if (!host || /[\s@%]/.test(host)) return false;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false;
  }

  // IPv4 dotted-quad check (reject octal/leading-zero parts too)
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const rawParts = ipv4Match.slice(1);
    if (rawParts.some((p) => p.length > 1 && p.startsWith('0'))) return false;
    const octets = rawParts.map(Number) as [number, number, number, number];
    if (octets.some((n) => n > 255)) return false;
    return !isPrivateIpv4(octets);
  }

  // Reject single-integer, hex, or shorthand numeric IP representations (e.g. 2130706433, 0x7f.1, 0177.0.0.1)
  if (/^(?:0x[0-9a-f]+|\d+)(?:\.(?:0x[0-9a-f]+|\d+))*$/i.test(host)) {
    return false;
  }

  // IPv6 literal check (URL.hostname wraps IPv6 in brackets)
  if (host.startsWith('[') && host.endsWith(']')) {
    const ip6 = host.slice(1, -1);
    if (!ip6 || ip6.includes('%')) return false;
    if (ip6 === '::' || ip6 === '::1') return false;
    if (/^fe[89ab][0-9a-f]?:/i.test(ip6) || /^fe[89ab]:/i.test(ip6)) return false; // fe80::/10
    if (/^f[cd][0-9a-f]{2}:/i.test(ip6)) return false; // fc00::/7 ULA
    // IPv4-mapped IPv6 ::ffff:a.b.c.d or ::ffff:7f00:1
    const mappedDotted = /^::ffff:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/i.exec(ip6);
    if (mappedDotted) {
      const octets = mappedDotted.slice(1).map(Number) as [number, number, number, number];
      if (octets.some((n) => n > 255)) return false;
      return !isPrivateIpv4(octets);
    }
    const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(ip6);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      const octets: [number, number, number, number] = [
        (hi >> 8) & 0xff,
        hi & 0xff,
        (lo >> 8) & 0xff,
        lo & 0xff,
      ];
      return !isPrivateIpv4(octets);
    }
    if (/^::(0:)*0?$/i.test(ip6)) return false;
    return true;
  }

  // Reject single-label hostnames (intranet aliases like http://router or http://metadata)
  if (!host.includes('.')) return false;
  return true;
}

/**
 * Validates that a URL uses strictly http: or https:, carries no embedded credentials,
 * targets a public host (no loopback/private/link-local addresses), and is well-formed.
 */
export function sanitizeRadioUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    if (parsed.username || parsed.password) {
      return '';
    }
    if (!isPublicHttpHostname(parsed.hostname)) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}
