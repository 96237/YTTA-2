import { DEVICE_PROFILES, type DeviceProfileId } from '../types/browser';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function extractTitleFromHtml(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) {
    return null;
  }
  const rawTitle = match[1]
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!rawTitle) {
    return null;
  }
  return rawTitle
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function buildBridgeScript(targetUrl: string, profile: DeviceProfileId): string {
  const profileConfig = DEVICE_PROFILES[profile];
  const serializedUrl = JSON.stringify(targetUrl);
  const serializedUa = JSON.stringify(profileConfig.userAgent);
  const serializedPlatform = JSON.stringify(profileConfig.platform);

  return `<script data-prism-bridge="1">
(function () {
  var BASE_URL = ${serializedUrl};
  var SPOOF_UA = ${serializedUa};
  var SPOOF_PLATFORM = ${serializedPlatform};

  try {
    Object.defineProperty(navigator, 'userAgent', {
      get: function () { return SPOOF_UA; },
      configurable: true
    });
    Object.defineProperty(navigator, 'platform', {
      get: function () { return SPOOF_PLATFORM; },
      configurable: true
    });
  } catch (e) {}

  function isHttpUrl(url) {
    return /^https?:\\/\\//i.test(url);
  }

  function resolveHref(rawHref) {
    if (!rawHref) return null;
    var trimmed = String(rawHref).trim();
    if (!trimmed || trimmed.charAt(0) === '#') return null;
    if (/^(javascript|data|vbscript|mailto|tel|blob):/i.test(trimmed)) return null;
    try {
      var resolved = new URL(trimmed, BASE_URL).toString();
      return isHttpUrl(resolved) ? resolved : null;
    } catch (err) {
      return null;
    }
  }

  document.addEventListener('click', function (event) {
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var target = event.target;
    if (!target || !target.closest) return;
    var anchor = target.closest('a[href]');
    if (!anchor) return;
    var rawHref = anchor.getAttribute('href');
    if (!rawHref) return;
    if (rawHref.charAt(0) === '#') {
      return;
    }
    var resolved = resolveHref(rawHref);
    if (resolved) {
      event.preventDefault();
      event.stopPropagation();
      window.parent.postMessage({ type: 'PRISM_NAVIGATE', url: resolved }, '*');
    }
  }, true);

  document.addEventListener('submit', function (event) {
    var form = event.target;
    if (!form || form.tagName !== 'FORM') return;
    var method = (form.getAttribute('method') || 'GET').toUpperCase();
    var actionAttr = form.getAttribute('action') || BASE_URL;
    var actionUrl = resolveHref(actionAttr) || BASE_URL;
    if (method === 'GET') {
      try {
        var urlObj = new URL(actionUrl);
        var formData = new FormData(form);
        formData.forEach(function (value, key) {
          if (typeof value === 'string') {
            urlObj.searchParams.set(key, value);
          }
        });
        event.preventDefault();
        window.parent.postMessage({ type: 'PRISM_NAVIGATE', url: urlObj.toString() }, '*');
      } catch (err) {}
    }
  }, true);

  if (document.title) {
    window.parent.postMessage({ type: 'PRISM_TITLE', title: document.title }, '*');
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      if (document.title) {
        window.parent.postMessage({ type: 'PRISM_TITLE', title: document.title }, '*');
      }
    });
  }
})();
</script>`;
}

export function wrapPlainTextAsHtml(
  content: string,
  targetUrl: string,
  contentType: string
): string {
  let formatted = content;
  if (contentType.includes('json')) {
    try {
      formatted = JSON.stringify(JSON.parse(content), null, 2);
    } catch {
      formatted = content;
    }
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtmlText(targetUrl)}</title>
  <style>
    body {
      margin: 0;
      padding: 24px;
      background: #0f131b;
      color: #e2e8f0;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
      line-height: 1.6;
    }
    .header {
      padding-bottom: 12px;
      margin-bottom: 16px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.2);
      color: #94a3b8;
      font-size: 12px;
    }
    pre {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-word;
    }
  </style>
</head>
<body>
  <div class="header">${escapeHtmlText(targetUrl)} · ${escapeHtmlText(contentType || 'text/plain')}</div>
  <pre>${escapeHtmlText(formatted)}</pre>
</body>
</html>`;
}

export function rewriteHtmlForSandbox(
  rawHtml: string,
  targetUrl: string,
  profile: DeviceProfileId
): string {
  let html = rawHtml;

  // Remove meta CSP or X-Frame-Options tags that interfere with sandboxed rendering
  html = html.replace(
    /<meta[^>]+http-equiv\s*=\s*["']?(?:Content-Security-Policy|X-Frame-Options)["']?[^>]*>/gi,
    ''
  );

  // Strip existing <base> tags so our resolved target URL base takes precedence
  html = html.replace(/<base\b[^>]*>/gi, '');

  const baseTag = `<base href="${escapeHtmlAttr(targetUrl)}" target="_self" />`;
  const bridgeScript = buildBridgeScript(targetUrl, profile);
  const viewportTag =
    profile === 'mobile'
      ? '<meta name="viewport" content="width=390, initial-scale=1.0" />'
      : profile === 'tablet'
        ? '<meta name="viewport" content="width=768, initial-scale=1.0" />'
        : '';

  if (/<head\b[^>]*>/i.test(html)) {
    html = html.replace(/<head\b([^>]*)>/i, `<head$1>\n${baseTag}${viewportTag ? `\n${viewportTag}` : ''}`);
  } else if (/<html\b[^>]*>/i.test(html)) {
    html = html.replace(/<html\b([^>]*)>/i, `<html$1>\n<head>${baseTag}${viewportTag}</head>`);
  } else {
    html = `<!doctype html><html><head>${baseTag}${viewportTag}</head><body>${html}</body></html>`;
  }

  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${bridgeScript}\n</body>`);
  } else {
    html = `${html}\n${bridgeScript}`;
  }

  return html;
}
