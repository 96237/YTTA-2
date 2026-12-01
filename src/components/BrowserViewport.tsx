import React, { useEffect, useRef } from 'react';
import {
  DEVICE_PROFILES,
  PROXY_ENGINES,
  type BookmarkItem,
  type BrowserErrorInfo,
  type DeviceProfileId,
  type HistoryEntry,
  type ProxyEngineId,
  type SearchEngineId,
} from '../types/browser';
import { isSafeHttpUrl } from '../utils/urlUtils';
import { ErrorViewport } from './ErrorViewport';
import { StartPage } from './StartPage';

interface BrowserViewportProps {
  activeUrl: string | null;
  renderedHtml: string | null;
  pageTitle: string | null;
  isLoading: boolean;
  attemptingEngine: ProxyEngineId;
  error: BrowserErrorInfo | null;
  deviceProfile: DeviceProfileId;
  proxyEngine: ProxyEngineId;
  searchEngine: SearchEngineId;
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  onNavigate: (rawInput: string) => void;
  onIframeNavigate: (url: string) => void;
  onTitleUpdate: (title: string) => void;
  onRetry: () => void;
  onSwitchProxyAndRetry: (nextEngine: ProxyEngineId) => void;
  onGoHome: () => void;
  onSearchEngineChange: (engine: SearchEngineId) => void;
}

export const BrowserViewport: React.FC<BrowserViewportProps> = ({
  activeUrl,
  renderedHtml,
  pageTitle,
  isLoading,
  attemptingEngine,
  error,
  deviceProfile,
  proxyEngine,
  searchEngine,
  bookmarks,
  history,
  onNavigate,
  onIframeNavigate,
  onTitleUpdate,
  onRetry,
  onSwitchProxyAndRetry,
  onGoHome,
  onSearchEngineChange,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) {
        return;
      }
      const data = event.data;
      if (!data || typeof data !== 'object') {
        return;
      }

      if (data.type === 'PRISM_NAVIGATE' && typeof data.url === 'string') {
        if (isSafeHttpUrl(data.url)) {
          onIframeNavigate(data.url);
        }
      } else if (data.type === 'PRISM_TITLE' && typeof data.title === 'string') {
        onTitleUpdate(data.title);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onIframeNavigate, onTitleUpdate]);

  if (activeUrl === null && !isLoading && !error) {
    return (
      <main className="flex-1 min-h-0 relative bg-[#0B0D12]">
        <StartPage
          bookmarks={bookmarks}
          history={history}
          proxyEngine={proxyEngine}
          deviceProfile={deviceProfile}
          searchEngine={searchEngine}
          onNavigate={onNavigate}
          onSearchEngineChange={onSearchEngineChange}
        />
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex-1 min-h-0 relative bg-[#0B0D12]">
        <ErrorViewport
          error={error}
          onRetry={onRetry}
          onSwitchProxyAndRetry={onSwitchProxyAndRetry}
          onGoHome={onGoHome}
        />
      </main>
    );
  }

  const profileConfig = DEVICE_PROFILES[deviceProfile];
  const isConstrained = profileConfig.widthPx !== null;

  return (
    <main
      className={`flex-1 min-h-0 relative bg-[#0B0D12] flex justify-center overflow-auto ${
        isConstrained ? 'p-4 md:p-6' : ''
      }`}
    >
      <div
        data-testid="viewport-frame"
        data-device-profile={deviceProfile}
        style={isConstrained ? { width: `${profileConfig.widthPx}px`, maxWidth: '100%' } : undefined}
        className={`relative flex flex-col bg-white overflow-hidden transition-[width] duration-200 ${
          isConstrained
            ? 'h-full rounded-xl border border-white/[0.12] shadow-2xl shrink-0'
            : 'w-full h-full'
        }`}
      >
        {isConstrained && (
          <div className="h-7 px-3 bg-[#151923] border-b border-white/[0.08] flex items-center justify-between text-[11px] text-slate-400 shrink-0">
            <span className="font-medium text-slate-200">
              {profileConfig.label} Emulation
            </span>
            <span className="font-mono-code">
              {profileConfig.widthPx}px · {profileConfig.platform}
            </span>
          </div>
        )}

        {renderedHtml ? (
          <iframe
            ref={iframeRef}
            data-testid="proxy-iframe"
            title={pageTitle || 'Virtual Browser Content'}
            srcDoc={renderedHtml}
            sandbox="allow-scripts allow-forms allow-popups"
            referrerPolicy="no-referrer"
            className="w-full flex-1 border-0 bg-white"
          />
        ) : (
          <div className="w-full flex-1 bg-[#0B0D12]" />
        )}

        {isLoading && (
          <div
            aria-live="polite"
            className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity ${
              renderedHtml ? 'bg-[#0B0D12]/55 backdrop-blur-[1px]' : 'bg-[#0B0D12]'
            }`}
          >
            <div className="px-4 py-2.5 rounded-lg bg-[#12151D] border border-white/[0.1] flex items-center gap-3 text-xs text-slate-200">
              <div className="w-3.5 h-3.5 rounded-full border-2 border-sky-400 border-t-transparent animate-spin" />
              <span>
                Connecting via {PROXY_ENGINES[attemptingEngine].shortLabel}...
              </span>
            </div>
          </div>
        )}
      </div>
    </main>
  );
};
