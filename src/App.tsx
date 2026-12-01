import { useCallback, useEffect, useRef, useState } from 'react';
import { BookmarkBar } from './components/BookmarkBar';
import { BrowserTopBar } from './components/BrowserTopBar';
import { BrowserViewport } from './components/BrowserViewport';
import {
  clearProxyCache,
  loadUrlWithFallback,
  ProxyLoadError,
} from './services/proxyClient';
import {
  DEFAULT_BOOKMARKS,
  PROXY_ENGINES,
  type BookmarkItem,
  type BrowserErrorInfo,
  type DeviceProfileId,
  type HistoryEntry,
  type ProxyEngineId,
  type SearchEngineId,
} from './types/browser';
import { formatDisplayHost, resolveOmniboxInput } from './utils/urlUtils';

const BOOKMARKS_STORAGE_KEY = 'prism_browser_bookmarks_v1';
const HISTORY_STORAGE_KEY = 'prism_browser_history_v1';

function loadStoredBookmarks(): BookmarkItem[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return DEFAULT_BOOKMARKS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BOOKMARKS;
  } catch {
    return DEFAULT_BOOKMARKS;
  }
}

function loadStoredHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [navStack, setNavStack] = useState<(string | null)[]>([null]);
  const [navIndex, setNavIndex] = useState<number>(0);

  const [renderedHtml, setRenderedHtml] = useState<string | null>(null);
  const [pageTitle, setPageTitle] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<BrowserErrorInfo | null>(null);

  const [proxyEngine, setProxyEngine] = useState<ProxyEngineId>('allorigins');
  const [attemptingEngine, setAttemptingEngine] = useState<ProxyEngineId>('allorigins');
  const [deviceProfile, setDeviceProfile] = useState<DeviceProfileId>('desktop');
  const [searchEngine, setSearchEngine] = useState<SearchEngineId>('duckduckgo');

  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(loadStoredBookmarks);
  const [history, setHistory] = useState<HistoryEntry[]>(loadStoredHistory);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const noticeTimeoutRef = useRef<number | null>(null);

  const activeUrl = navStack[navIndex] ?? null;

  const showNotice = useCallback((message: string) => {
    if (noticeTimeoutRef.current) {
      window.clearTimeout(noticeTimeoutRef.current);
    }
    setStatusNotice(message);
    noticeTimeoutRef.current = window.setTimeout(() => {
      setStatusNotice(null);
    }, 4000);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
    } catch {
      // Ignore storage quota errors
    }
  }, [bookmarks]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(-30)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const executeLoad = useCallback(
    async (
      targetUrl: string | null,
      engineToUse: ProxyEngineId,
      profileToUse: DeviceProfileId,
      options?: { bypassCache?: boolean; recordHistory?: boolean }
    ) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      if (targetUrl === null) {
        setIsLoading(false);
        setError(null);
        setRenderedHtml(null);
        setPageTitle(null);
        return;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;

      setIsLoading(true);
      setError(null);
      setAttemptingEngine(engineToUse);

      try {
        const result = await loadUrlWithFallback({
          targetUrl,
          preferredEngine: engineToUse,
          profile: profileToUse,
          bypassCache: options?.bypassCache ?? false,
          signal: controller.signal,
          onEngineAttempt: (attemptEngine) => {
            setAttemptingEngine(attemptEngine);
          },
        });

        if (controller.signal.aborted) return;

        setRenderedHtml(result.html);
        setPageTitle(result.title || formatDisplayHost(result.finalUrl));
        setError(null);

        if (result.fallbackUsed) {
          setProxyEngine(result.engineUsed);
          showNotice(
            `Switched to ${PROXY_ENGINES[result.engineUsed].shortLabel} automatically`
          );
        }

        if (options?.recordHistory !== false) {
          setHistory((prev) => [
            ...prev.filter((item) => item.url !== result.finalUrl).slice(-29),
            {
              url: result.finalUrl,
              title: result.title || formatDisplayHost(result.finalUrl),
              timestamp: Date.now(),
            },
          ]);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (err instanceof ProxyLoadError) {
          setError(err.info);
        } else {
          setError({
            url: targetUrl,
            title: 'Connection Error',
            message:
              err instanceof Error
                ? err.message
                : 'An unexpected error occurred while loading the page.',
            engineId: engineToUse,
            attemptedEngines: [engineToUse],
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [showNotice]
  );

  const navigateToUrl = useCallback(
    (url: string | null) => {
      if (url !== null && url === activeUrl && !error) {
        executeLoad(url, proxyEngine, deviceProfile, { bypassCache: true });
        return;
      }

      setNavStack((prev) => {
        const truncated = prev.slice(0, navIndex + 1);
        return [...truncated, url];
      });
      setNavIndex((prev) => prev + 1);
      executeLoad(url, proxyEngine, deviceProfile, { recordHistory: true });
    },
    [activeUrl, deviceProfile, error, executeLoad, navIndex, proxyEngine]
  );

  const handleOmniboxInput = useCallback(
    (rawInput: string) => {
      const resolution = resolveOmniboxInput(rawInput, searchEngine);
      if (resolution.kind === 'empty') {
        return;
      }
      if (resolution.kind === 'home') {
        navigateToUrl(null);
        return;
      }
      if (resolution.kind === 'invalid') {
        setError({
          url: rawInput,
          statusCode: 400,
          title: 'Blocked Address',
          message: resolution.reason,
          engineId: proxyEngine,
          attemptedEngines: [],
        });
        return;
      }
      navigateToUrl(resolution.url);
    },
    [navigateToUrl, proxyEngine, searchEngine]
  );

  const handleBack = useCallback(() => {
    if (navIndex <= 0) return;
    const nextIndex = navIndex - 1;
    const targetUrl = navStack[nextIndex] ?? null;
    setNavIndex(nextIndex);
    executeLoad(targetUrl, proxyEngine, deviceProfile, { recordHistory: false });
  }, [deviceProfile, executeLoad, navIndex, navStack, proxyEngine]);

  const handleForward = useCallback(() => {
    if (navIndex >= navStack.length - 1) return;
    const nextIndex = navIndex + 1;
    const targetUrl = navStack[nextIndex] ?? null;
    setNavIndex(nextIndex);
    executeLoad(targetUrl, proxyEngine, deviceProfile, { recordHistory: false });
  }, [deviceProfile, executeLoad, navIndex, navStack, proxyEngine]);

  const handleRefreshOrStop = useCallback(() => {
    if (isLoading) {
      abortControllerRef.current?.abort();
      setIsLoading(false);
      showNotice('Loading stopped');
      return;
    }
    if (activeUrl) {
      executeLoad(activeUrl, proxyEngine, deviceProfile, {
        bypassCache: true,
        recordHistory: false,
      });
    }
  }, [activeUrl, deviceProfile, executeLoad, isLoading, proxyEngine, showNotice]);

  const handleHome = useCallback(() => {
    if (activeUrl === null && !error && !isLoading) return;
    navigateToUrl(null);
  }, [activeUrl, error, isLoading, navigateToUrl]);

  const handleProxyEngineChange = useCallback(
    (nextEngine: ProxyEngineId) => {
      setProxyEngine(nextEngine);
      showNotice(`Proxy engine set to ${PROXY_ENGINES[nextEngine].shortLabel}`);
      if (activeUrl) {
        executeLoad(activeUrl, nextEngine, deviceProfile, {
          bypassCache: true,
          recordHistory: false,
        });
      }
    },
    [activeUrl, deviceProfile, executeLoad, showNotice]
  );

  const handleDeviceProfileChange = useCallback(
    (nextProfile: DeviceProfileId) => {
      setDeviceProfile(nextProfile);
      if (activeUrl) {
        executeLoad(activeUrl, proxyEngine, nextProfile, {
          bypassCache: false,
          recordHistory: false,
        });
      }
    },
    [activeUrl, executeLoad, proxyEngine]
  );

  const handleToggleBookmark = useCallback(() => {
    if (!activeUrl) return;
    const exists = bookmarks.some((bm) => bm.url === activeUrl);
    if (exists) {
      setBookmarks((prev) => prev.filter((bm) => bm.url !== activeUrl));
      showNotice('Bookmark removed');
    } else {
      const host = formatDisplayHost(activeUrl);
      const newBookmark: BookmarkItem = {
        id: `custom-${Date.now()}`,
        title: pageTitle && pageTitle.length <= 24 ? pageTitle : host,
        url: activeUrl,
        category: 'Saved',
        accentColor: '#38BDF8',
      };
      setBookmarks((prev) => [...prev, newBookmark]);
      showNotice(`Bookmarked ${newBookmark.title}`);
    }
  }, [activeUrl, bookmarks, pageTitle, showNotice]);

  const handleClearCache = useCallback(() => {
    clearProxyCache();
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
      sessionStorage.clear();
    } catch {
      // Ignore storage access restrictions
    }
    setNavStack([activeUrl]);
    setNavIndex(0);
    showNotice('Cache, cookies, and session history cleared');
    if (activeUrl) {
      executeLoad(activeUrl, proxyEngine, deviceProfile, {
        bypassCache: true,
        recordHistory: false,
      });
    }
  }, [activeUrl, deviceProfile, executeLoad, proxyEngine, showNotice]);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Fallback for sandboxed preview environments that block Fullscreen API
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  const handleTitleUpdate = useCallback((newTitle: string) => {
    const clean = newTitle.trim();
    if (clean) {
      setPageTitle(clean);
    }
  }, []);

  const isBookmarked = activeUrl
    ? bookmarks.some((bm) => bm.url === activeUrl)
    : false;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#0B0D12] text-slate-100">
      <BrowserTopBar
        currentUrl={activeUrl}
        isLoading={isLoading}
        canGoBack={navIndex > 0}
        canGoForward={navIndex < navStack.length - 1}
        proxyEngine={proxyEngine}
        deviceProfile={deviceProfile}
        searchEngine={searchEngine}
        isFullscreen={isFullscreen}
        isBookmarked={isBookmarked}
        onBack={handleBack}
        onForward={handleForward}
        onRefreshOrStop={handleRefreshOrStop}
        onHome={handleHome}
        onNavigateInput={handleOmniboxInput}
        onProxyEngineChange={handleProxyEngineChange}
        onDeviceProfileChange={handleDeviceProfileChange}
        onSearchEngineChange={setSearchEngine}
        onToggleBookmark={handleToggleBookmark}
        onClearCache={handleClearCache}
        onToggleFullscreen={handleToggleFullscreen}
      />

      {!isFullscreen && (
        <BookmarkBar
          bookmarks={bookmarks}
          activeUrl={activeUrl}
          onSelectBookmark={(url) => navigateToUrl(url)}
        />
      )}

      <BrowserViewport
        activeUrl={activeUrl}
        renderedHtml={renderedHtml}
        pageTitle={pageTitle}
        isLoading={isLoading}
        attemptingEngine={attemptingEngine}
        error={error}
        deviceProfile={deviceProfile}
        proxyEngine={proxyEngine}
        searchEngine={searchEngine}
        bookmarks={bookmarks}
        history={history}
        onNavigate={handleOmniboxInput}
        onIframeNavigate={(url) => navigateToUrl(url)}
        onTitleUpdate={handleTitleUpdate}
        onRetry={() =>
          activeUrl &&
          executeLoad(activeUrl, proxyEngine, deviceProfile, {
            bypassCache: true,
            recordHistory: false,
          })
        }
        onSwitchProxyAndRetry={(nextEngine) => {
          setProxyEngine(nextEngine);
          if (activeUrl) {
            executeLoad(activeUrl, nextEngine, deviceProfile, {
              bypassCache: true,
              recordHistory: false,
            });
          }
        }}
        onGoHome={handleHome}
        onSearchEngineChange={setSearchEngine}
      />

      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-[#181C26] border border-white/[0.12] text-xs font-medium text-slate-200 shadow-lg pointer-events-none whitespace-nowrap"
        >
          {statusNotice}
        </div>
      )}
    </div>
  );
}
