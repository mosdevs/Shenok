type ApiAddressOptions = {
  configuredUrl?: string;
  platform: string;
  expoHostUri?: string | null;
  browserHostname?: string;
};

function authorityForHost(hostname: string): string {
  return hostname.includes(':') && !hostname.startsWith('[') ? `[${hostname}]` : hostname;
}

export function resolveApiBaseUrl({ configuredUrl, platform, expoHostUri, browserHostname }: ApiAddressOptions): string {
  if (configuredUrl?.trim()) return configuredUrl.trim().replace(/\/+$/, '');
  if (platform === 'web' && browserHostname) return `http://${authorityForHost(browserHostname)}:5080`;
  if (expoHostUri) {
    try {
      const host = new URL(expoHostUri.includes('://') ? expoHostUri : `http://${expoHostUri}`).hostname;
      // Metro's localhost forwarding does not forward the Gateway port.
      if (platform === 'android' && isLoopback(host)) return 'http://10.0.2.2:5080';
      // A Metro tunnel does not expose the Gateway. It needs an explicit API URL.
      if (host && !host.endsWith('.exp.direct')) return `http://${authorityForHost(host)}:5080`;
    } catch { /* Fall back to the simulator address if Metro has no usable host. */ }
  }
  return platform === 'android' ? 'http://10.0.2.2:5080' : 'http://localhost:5080';
}

function isLoopback(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1' || hostname === '0.0.0.0';
}

export function resolveMediaUrl(value: string, apiBaseUrl: string): string {
  if (!value) return value;
  try {
    const base = new URL(`${apiBaseUrl}/`);
    const media = new URL(value, base);
    // Local development may advertise localhost in a signed playback URL. Its
    // path and query are preserved; only the unreachable authority is replaced.
    if (isLoopback(media.hostname) && !isLoopback(base.hostname) && /^https?:$/.test(media.protocol)) {
      media.hostname = base.hostname;
      if (media.pathname.startsWith('/audio/') || media.pathname.startsWith(`${base.pathname}audio/`)) {
        media.protocol = base.protocol;
        media.host = base.host;
      }
    }
    return media.toString();
  } catch {
    return value;
  }
}
