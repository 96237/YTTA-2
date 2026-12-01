import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProxyRequestUrl,
  formatDisplayHost,
  getFallbackEngineChain,
  isSafeHttpUrl,
  resolveOmniboxInput,
  resolveRelativeUrl,
} from './urlUtils';

test('resolveOmniboxInput resolves full URLs cleanly', () => {
  const res = resolveOmniboxInput('https://en.wikipedia.org/wiki/Main_Page', 'duckduckgo');
  assert.equal(res.kind, 'url');
  if (res.kind === 'url') {
    assert.equal(res.url, 'https://en.wikipedia.org/wiki/Main_Page');
    assert.equal(res.isSearch, false);
  }
});

test('resolveOmniboxInput prepends https:// to bare domains', () => {
  const res = resolveOmniboxInput('news.ycombinator.com', 'duckduckgo');
  assert.equal(res.kind, 'url');
  if (res.kind === 'url') {
    assert.equal(res.url, 'https://news.ycombinator.com/');
    assert.equal(res.isSearch, false);
  }
});

test('resolveOmniboxInput converts plain search queries into DuckDuckGo or Google searches', () => {
  const ddg = resolveOmniboxInput('webassembly proxy architecture', 'duckduckgo');
  assert.equal(ddg.kind, 'url');
  if (ddg.kind === 'url') {
    assert.equal(ddg.isSearch, true);
    assert.equal(
      ddg.url,
      'https://html.duckduckgo.com/html/?q=webassembly%20proxy%20architecture'
    );
  }

  const google = resolveOmniboxInput('webassembly proxy architecture', 'google');
  assert.equal(google.kind, 'url');
  if (google.kind === 'url') {
    assert.equal(google.isSearch, true);
    assert.equal(
      google.url,
      'https://www.google.com/search?q=webassembly%20proxy%20architecture'
    );
  }
});

test('resolveOmniboxInput blocks dangerous URI schemes', () => {
  const jsUrl = resolveOmniboxInput('javascript:alert(1)');
  assert.equal(jsUrl.kind, 'invalid');
  const dataUrl = resolveOmniboxInput('data:text/html,<h1>Hi</h1>');
  assert.equal(dataUrl.kind, 'invalid');
});

test('buildProxyRequestUrl constructs AllOrigins, CorsProxy.io, and Local Bridge URLs', () => {
  assert.equal(
    buildProxyRequestUrl('allorigins', 'https://example.com/a?b=1', 'desktop'),
    'https://api.allorigins.win/raw?url=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1'
  );
  assert.equal(
    buildProxyRequestUrl('corsproxy', 'https://example.com/a?b=1', 'desktop'),
    'https://corsproxy.io/?https%3A%2F%2Fexample.com%2Fa%3Fb%3D1'
  );
  assert.equal(
    buildProxyRequestUrl('local', 'https://example.com/a?b=1', 'mobile'),
    '/api/proxy?url=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1&profile=mobile'
  );
});

test('getFallbackEngineChain starts with selected engine and includes all fallbacks', () => {
  assert.deepEqual(getFallbackEngineChain('corsproxy'), ['corsproxy', 'allorigins', 'local']);
  assert.deepEqual(getFallbackEngineChain('allorigins'), ['allorigins', 'corsproxy', 'local']);
});

test('resolveRelativeUrl and isSafeHttpUrl validate schemes properly', () => {
  assert.equal(isSafeHttpUrl('https://archive.org'), true);
  assert.equal(isSafeHttpUrl('javascript:void(0)'), false);
  assert.equal(
    resolveRelativeUrl('/wiki/Proxy_server', 'https://en.wikipedia.org/wiki/Main_Page'),
    'https://en.wikipedia.org/wiki/Proxy_server'
  );
  assert.equal(resolveRelativeUrl('javascript:alert(1)', 'https://example.com'), null);
  assert.equal(formatDisplayHost('https://www.wikipedia.org/wiki/Test'), 'wikipedia.org');
});
