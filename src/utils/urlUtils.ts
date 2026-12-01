import type { DeviceProfileId, ProxyEngineId, SearchEngineId } from '../types/browser';

export type OmniboxResolution =
  | { kind: 'empty' }
  | { kind: 'home' }
  | { kind: 'invalid'; reason: string }
  | { kind: 'url'; url: string; isSearch: boolean; query?: string };

const BLOCKED_SCHEMES = ['javascript:', 'data:', 'vbscript:', 'file:', 'blob:'];

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildSearchUrl(query: string, engine: SearchEngineId): string {
  const encoded = encodeURIComponent(query.trim());
  if (engine === 'google') {
    return `https://www.google.com/search?q=${encoded}`;
  }
  return `https://html.duckduckgo.com/html/?q=${encoded}`;
}

export function resolveOmniboxInput(
  rawInput: string,
  searchEngine: SearchEngineId = 'duckduckgo'
): OmniboxResolution {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { kind: 'empty' };
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'about:home' || lower === 'prism://home' || lower === 'home') {
    return { kind: 'home' };
  }

  for (const scheme of BLOCKED_SCHEMES) {
    if (lower.startsWith(scheme)) {
      return {
        kind: 'invalid',
        reason: `The "${scheme}" protocol is blocked inside the sandboxed browser.`,
      };
    }
  }

  if (lower.startsWith('http://') || lower.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { kind: 'invalid', reason: 'Only HTTP and HTTPS protocols are supported.' };
      }
      return { kind: 'url', url: parsed.toString(), isSearch: false };
    } catch {
      return { kind: 'invalid', reason: 'The entered URL is malformed.' };
    }
  }

  // Check if input looks like a domain / host (no whitespace, has dot or port, valid hostname characters)
  const hasWhitespace = /\s/.test(trimmed);
  const looksLikeHost =
    !hasWhitespace &&
    (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+([/:?#].*)?$/.test(trimmed) ||
      /^localhost(:\d+)?([/?#].*)?$/i.test(trimmed));

  if (looksLikeHost) {
    try {
      const candidate = new URL(`https://${trimmed}`);
      return { kind: 'url', url: candidate.toString(), isSearch: false };
    } catch {
      // Fall through to search if URL parsing rejects it
    }
  }

  return {
    kind: 'url',
    url: buildSearchUrl(trimmed, searchEngine),
    isSearch: true,
    query: trimmed,
  };
}

export function buildProxyRequestUrl(
  engine: ProxyEngineId,
  targetUrl: string,
  profile: DeviceProfileId
): string {
  switch (engine) {
    case 'allorigins':
      return `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`;
    case 'corsproxy':
      return `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;
    case 'local':
      return `/api/proxy?url=${encodeURIComponent(targetUrl)}&profile=${encodeURIComponent(profile)}`;
  }
}

export function getFallbackEngineChain(primary: ProxyEngineId): ProxyEngineId[] {
  const all: ProxyEngineId[] = ['allorigins', 'corsproxy', 'local'];
  return [primary, ...all.filter((engine) => engine !== primary)];
}

export function formatDisplayHost(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function resolveRelativeUrl(href: string, baseUrl: string): string | null {
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('#')) {
    return null;
  }

  const lower = trimmed.toLowerCase();
  for (const scheme of BLOCKED_SCHEMES) {
    if (lower.startsWith(scheme)) {
      return null;
    }
  }

  if (lower.startsWith('mailto:') || lower.startsWith('tel:')) {
    return null;
  }

  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}
