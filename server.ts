import dns from 'node:dns/promises';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { DEVICE_PROFILES, type DeviceProfileId } from './src/types/browser';
import { isPrivateOrReservedIp, validateExternalTargetUrl } from './src/utils/ssrfGuard';

const PORT = 3000;
const MAX_REDIRECTS = 5;
const REQUEST_TIMEOUT_MS = 12000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024; // 5MB

async function assertPublicDns(hostname: string): Promise<void> {
  const cleanHost = hostname.replace(/^\[|\]$/g, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(cleanHost) || cleanHost.includes(':')) {
    if (isPrivateOrReservedIp(cleanHost)) {
      throw new Error('Blocked private or loopback IP address.');
    }
    return;
  }

  const records = await dns.lookup(cleanHost, { all: true });
  if (!records.length) {
    throw new Error('DNS lookup returned no addresses.');
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Target domain resolved to a restricted internal IP address.');
    }
  }
}

async function fetchWithSafeRedirects(
  initialUrl: string,
  userAgent: string,
  signal: AbortSignal
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const validated = validateExternalTargetUrl(currentUrl);
    if (!validated.ok) {
      throw new Error(validated.reason);
    }

    await assertPublicDns(validated.url.hostname);

    const response = await fetch(validated.url.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal,
      headers: {
        'User-Agent': userAgent,
        Accept:
          'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': 'no-cache',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return { response, finalUrl: validated.url.toString() };
      }
      currentUrl = new URL(location, validated.url).toString();
      continue;
    }

    return { response, finalUrl: validated.url.toString() };
  }

  throw new Error('Too many redirects while loading target URL.');
}

async function readResponseTextWithLimit(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    return '';
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Remote page exceeded the 5MB size limit.');
      }
      chunks.push(value);
    }
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

async function startServer() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const rawProfile = typeof req.query.profile === 'string' ? req.query.profile : 'desktop';
    const profileId: DeviceProfileId =
      rawProfile === 'mobile' || rawProfile === 'tablet' ? rawProfile : 'desktop';

    const validated = validateExternalTargetUrl(rawUrl);
    if (!validated.ok) {
      res.status(400).json({ ok: false, status: 400, message: validated.reason });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const userAgent = DEVICE_PROFILES[profileId].userAgent;
      const { response, finalUrl } = await fetchWithSafeRedirects(
        validated.url.toString(),
        userAgent,
        controller.signal
      );

      const contentType = response.headers.get('content-type') || 'text/html; charset=utf-8';
      const text = await readResponseTextWithLimit(response, MAX_RESPONSE_BYTES);

      if (!response.ok && !text.trim()) {
        res.status(response.status).json({
          ok: false,
          status: response.status,
          message: `Upstream server returned HTTP ${response.status} ${response.statusText || ''}`.trim(),
        });
        return;
      }

      res.status(200).json({
        ok: true,
        status: response.status,
        finalUrl,
        contentType,
        content: text,
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const message = isAbort
        ? 'The upstream website took too long to respond (timeout).'
        : err instanceof Error
          ? err.message
          : 'Failed to reach upstream target.';
      res.status(502).json({
        ok: false,
        status: isAbort ? 504 : 502,
        message,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Prism Virtual Browser server listening on http://localhost:${PORT}`);
  });
}

startServer();
