import {
  PROXY_ENGINES,
  type BrowserErrorInfo,
  type DeviceProfileId,
  type ProxyEngineId,
  type ProxyFetchResult,
} from '../types/browser';
import {
  extractTitleFromHtml,
  rewriteHtmlForSandbox,
  wrapPlainTextAsHtml,
} from '../utils/htmlRewriter';
import { validateExternalTargetUrl } from '../utils/ssrfGuard';
import { buildProxyRequestUrl, getFallbackEngineChain } from '../utils/urlUtils';

interface CachedPageEntry {
  html: string;
  finalUrl: string;
  title: string | null;
  engineUsed: ProxyEngineId;
  contentType: string;
  cachedAt: number;
}

const pageCache = new Map<string, CachedPageEntry>();
const PROXY_TIMEOUT_MS = 10000;

function getCacheKey(url: string, profile: DeviceProfileId): string {
  return `${profile}::${url}`;
}

export function clearProxyCache(): void {
  pageCache.clear();
}

export function getProxyCacheSize(): number {
  return pageCache.size;
}

interface SingleEnginePayload {
  content: string;
  finalUrl: string;
  contentType: string;
  status: number;
}

async function fetchSingleEngine(
  targetUrl: string,
  engine: ProxyEngineId,
  profile: DeviceProfileId,
  externalSignal?: AbortSignal
): Promise<SingleEnginePayload> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), PROXY_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const requestUrl = buildProxyRequestUrl(engine, targetUrl, profile);
    const response = await fetch(requestUrl, {
      method: 'GET',
      signal: controller.signal,
    });

    if (engine === 'local') {
      const json = (await response.json()) as {
        ok: boolean;
        status?: number;
        finalUrl?: string;
        contentType?: string;
        content?: string;
        message?: string;
      };
      if (!json.ok || typeof json.content !== 'string') {
        throw new Error(json.message || `Built-in relay failed with status ${json.status ?? response.status}`);
      }
      if (!json.content.trim()) {
        throw new Error('Received an empty response body.');
      }
      return {
        content: json.content,
        finalUrl: json.finalUrl || targetUrl,
        contentType: json.contentType || 'text/html',
        status: json.status || 200,
      };
    }

    if (!response.ok) {
      throw new Error(`${PROXY_ENGINES[engine].name} returned HTTP ${response.status}`);
    }

    const contentType = response.headers.get('content-type') || 'text/html';
    const text = await response.text();
    if (!text || !text.trim()) {
      throw new Error(`${PROXY_ENGINES[engine].name} returned an empty response.`);
    }

    return {
      content: text,
      finalUrl: targetUrl,
      contentType,
      status: response.status,
    };
  } finally {
    window.clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export class ProxyLoadError extends Error {
  public readonly info: BrowserErrorInfo;

  constructor(info: BrowserErrorInfo) {
    super(info.message);
    this.name = 'ProxyLoadError';
    this.info = info;
  }
}

export interface LoadUrlOptions {
  targetUrl: string;
  preferredEngine: ProxyEngineId;
  profile: DeviceProfileId;
  bypassCache?: boolean;
  signal?: AbortSignal;
  onEngineAttempt?: (engine: ProxyEngineId, attemptIndex: number) => void;
}

export async function loadUrlWithFallback({
  targetUrl,
  preferredEngine,
  profile,
  bypassCache = false,
  signal,
  onEngineAttempt,
}: LoadUrlOptions): Promise<ProxyFetchResult> {
  const validated = validateExternalTargetUrl(targetUrl);
  if (!validated.ok) {
    throw new ProxyLoadError({
      url: targetUrl,
      statusCode: 400,
      title: 'Restricted Destination',
      message: validated.reason,
      engineId: preferredEngine,
      attemptedEngines: [],
    });
  }

  const normalizedUrl = validated.url.toString();
  const cacheKey = getCacheKey(normalizedUrl, profile);

  if (!bypassCache) {
    const cached = pageCache.get(cacheKey);
    if (cached) {
      return {
        html: cached.html,
        finalUrl: cached.finalUrl,
        title: cached.title,
        engineUsed: cached.engineUsed,
        fallbackUsed: false,
        fromCache: true,
        contentType: cached.contentType,
      };
    }
  }

  const chain = getFallbackEngineChain(preferredEngine);
  const errors: string[] = [];
  const attemptedEngines: ProxyEngineId[] = [];

  for (let i = 0; i < chain.length; i += 1) {
    const engine = chain[i];
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    attemptedEngines.push(engine);
    onEngineAttempt?.(engine, i);

    try {
      const payload = await fetchSingleEngine(normalizedUrl, engine, profile, signal);
      const lowerType = payload.contentType.toLowerCase();
      const looksHtml =
        lowerType.includes('html') ||
        lowerType.includes('xhtml') ||
        /^\s*<!doctype|^\s*<html/i.test(payload.content);

      const renderedHtml = looksHtml
        ? rewriteHtmlForSandbox(payload.content, payload.finalUrl, profile)
        : wrapPlainTextAsHtml(payload.content, payload.finalUrl, payload.contentType);

      const title = extractTitleFromHtml(renderedHtml);

      pageCache.set(cacheKey, {
        html: renderedHtml,
        finalUrl: payload.finalUrl,
        title,
        engineUsed: engine,
        contentType: payload.contentType,
        cachedAt: Date.now(),
      });

      return {
        html: renderedHtml,
        finalUrl: payload.finalUrl,
        title,
        engineUsed: engine,
        fallbackUsed: engine !== preferredEngine,
        fromCache: false,
        contentType: payload.contentType,
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError' && signal?.aborted) {
        throw err;
      }
      const msg = err instanceof Error ? err.message : 'Connection failed';
      errors.push(`${PROXY_ENGINES[engine].shortLabel}: ${msg}`);
    }
  }

  throw new ProxyLoadError({
    url: normalizedUrl,
    statusCode: 502,
    title: 'Unable to Reach Website',
    message:
      errors.length > 0
        ? `${errors[0]}. Fallback bridges were also unable to load this site.`
        : 'All configured proxy bridges failed to load this destination.',
    engineId: preferredEngine,
    attemptedEngines,
  });
}
