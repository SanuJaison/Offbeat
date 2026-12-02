function isLocalHost(host) {
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
}

export function resolveApiUrl(value, { platform, location } = {}) {
  const configured = value?.replace(/\/+$/, '');
  if (platform === 'web' && location && isLocalHost(location.hostname)) {
    if (!configured) return `${location.protocol}//${location.hostname}:4000/api`;
    try {
      const url = new URL(configured);
      // Native development may use a LAN hostname. Match the preview hostname
      // while respecting its explicitly configured API port and path.
      if (isLocalHost(url.hostname)) { url.hostname = location.hostname; return url.href.replace(/\/+$/, ''); }
    } catch { /* request handling reports an invalid configured URL */ }
  }
  return configured || 'http://localhost:4000/api';
}
