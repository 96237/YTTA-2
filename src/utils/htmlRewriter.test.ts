import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractTitleFromHtml,
  rewriteHtmlForSandbox,
  wrapPlainTextAsHtml,
} from './htmlRewriter';

test('extractTitleFromHtml extracts and decodes title text', () => {
  const html = '<html><head><title>Hacker News &amp; Tech</title></head><body></body></html>';
  assert.equal(extractTitleFromHtml(html), 'Hacker News & Tech');
  assert.equal(extractTitleFromHtml('<html><body>No title</body></html>'), null);
});

test('rewriteHtmlForSandbox injects base tag, strips CSP meta, and embeds bridge script', () => {
  const raw = `<!doctype html>
  <html>
    <head>
      <meta http-equiv="Content-Security-Policy" content="default-src 'self'">
      <base href="https://old.example.com/">
      <title>Test Site</title>
    </head>
    <body><a href="/about">About</a></body>
  </html>`;

  const rewritten = rewriteHtmlForSandbox(raw, 'https://example.org/docs', 'mobile');
  assert.equal(rewritten.includes('Content-Security-Policy'), false);
  assert.equal(rewritten.includes('old.example.com'), false);
  assert.equal(rewritten.includes('<base href="https://example.org/docs" target="_self" />'), true);
  assert.equal(rewritten.includes('data-prism-bridge="1"'), true);
  assert.equal(rewritten.includes('iPhone'), true);
  assert.equal(rewritten.includes('width=390'), true);
});

test('wrapPlainTextAsHtml safely escapes HTML entities and formats JSON', () => {
  const html = wrapPlainTextAsHtml('{"hello":"<script>alert(1)</script>"}', 'https://api.example.com', 'application/json');
  assert.equal(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true);
  assert.equal(html.includes('<script>alert(1)</script>'), false);
});
