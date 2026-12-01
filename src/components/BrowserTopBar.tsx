import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ExternalLink,
  Home,
  Lock,
  Maximize2,
  Minimize2,
  RotateCw,
  Search,
  ShieldCheck,
  Smartphone,
  Monitor,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEVICE_PROFILES,
  PROXY_ENGINES,
  type DeviceProfileId,
  type ProxyEngineId,
  type SearchEngineId,
} from '../types/browser';

interface BrowserTopBarProps {
  currentUrl: string | null;
  isLoading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  proxyEngine: ProxyEngineId;
  deviceProfile: DeviceProfileId;
  searchEngine: SearchEngineId;
  isFullscreen: boolean;
  isBookmarked: boolean;
  onBack: () => void;
  onForward: () => void;
  onRefreshOrStop: () => void;
  onHome: () => void;
  onNavigateInput: (rawInput: string) => void;
  onProxyEngineChange: (engine: ProxyEngineId) => void;
  onDeviceProfileChange: (profile: DeviceProfileId) => void;
  onSearchEngineChange: (engine: SearchEngineId) => void;
  onToggleBookmark: () => void;
  onClearCache: () => void;
  onToggleFullscreen: () => void;
}

export const BrowserTopBar: React.FC<BrowserTopBarProps> = ({
  currentUrl,
  isLoading,
  canGoBack,
  canGoForward,
  proxyEngine,
  deviceProfile,
  searchEngine,
  isFullscreen,
  isBookmarked,
  onBack,
  onForward,
  onRefreshOrStop,
  onHome,
  onNavigateInput,
  onProxyEngineChange,
  onDeviceProfileChange,
  onSearchEngineChange,
  onToggleBookmark,
  onClearCache,
  onToggleFullscreen,
}) => {
  const [addressText, setAddressText] = useState(currentUrl ?? '');
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isFocused) {
      setAddressText(currentUrl ?? '');
    }
  }, [currentUrl, isFocused]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressText.trim()) return;
    onNavigateInput(addressText);
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setAddressText(currentUrl ?? '');
      inputRef.current?.blur();
    }
  };

  const DeviceIcon =
    deviceProfile === 'mobile'
      ? Smartphone
      : deviceProfile === 'tablet'
        ? Tablet
        : Monitor;

  return (
    <header className="relative z-20 bg-[#12151D] border-b border-white/[0.08] select-none">
      {/* Subtle top loading progress bar */}
      <div
        className="absolute top-0 left-0 right-0 h-[2px] overflow-hidden pointer-events-none"
        aria-hidden={!isLoading}
      >
        {isLoading && (
          <div className="h-full w-full bg-sky-400 origin-left animate-browser-progress" />
        )}
      </div>

      <div className="px-2.5 sm:px-3 py-2 flex flex-wrap md:flex-nowrap items-center justify-between md:justify-start gap-2">
        {/* Navigation Controls */}
        <div className="order-1 flex items-center gap-0.5 sm:gap-1 shrink-0" role="group" aria-label="Navigation controls">
          <button
            type="button"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Back"
            title="Back"
            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onForward}
            disabled={!canGoForward}
            aria-label="Forward"
            title="Forward"
            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onRefreshOrStop}
            disabled={!currentUrl && !isLoading}
            aria-label={isLoading ? 'Stop loading' : 'Refresh'}
            title={isLoading ? 'Stop loading' : 'Refresh'}
            className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {isLoading ? <X className="w-4 h-4" /> : <RotateCw className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onHome}
            aria-label="Home"
            title="Home Start Page"
            className={`h-8 w-8 inline-flex items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              currentUrl === null
                ? 'bg-white/[0.08] text-sky-400'
                : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'
            }`}
          >
            <Home className="w-4 h-4" />
          </button>
        </div>

        {/* Smart Omnibox (Full-width row 2 on mobile, centered flex-1 on desktop) */}
        <form
          onSubmit={handleSubmit}
          className="order-3 md:order-2 w-full md:w-auto md:flex-1 min-w-0 flex items-center h-9 rounded-lg bg-[#0B0D12] border border-white/[0.09] focus-within:border-sky-400/70 focus-within:ring-1 focus-within:ring-sky-400/40 transition-colors px-2.5 gap-2"
        >
          <span className="text-slate-400 shrink-0" aria-hidden="true">
            {currentUrl && !isFocused ? (
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Search className="w-3.5 h-3.5 text-slate-400" />
            )}
          </span>

          <input
            ref={inputRef}
            type="text"
            value={addressText}
            onChange={(e) => setAddressText(e.target.value)}
            onFocus={(e) => {
              setIsFocused(true);
              e.currentTarget.select();
            }}
            onBlur={() => setIsFocused(false)}
            onKeyDown={handleKeyDown}
            placeholder={`Search ${searchEngine === 'google' ? 'Google' : 'DuckDuckGo'} or enter URL`}
            aria-label="Address bar or search query"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            className="flex-1 min-w-0 bg-transparent text-[13px] font-mono-code text-slate-100 placeholder:font-sans placeholder:text-slate-500 focus:outline-none"
          />

          {currentUrl && (
            <button
              type="button"
              onClick={onToggleBookmark}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
              title={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
              className={`h-6 w-6 inline-flex items-center justify-center rounded transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                isBookmarked
                  ? 'text-amber-400 hover:bg-white/[0.07]'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.07]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          )}

          <div className="h-4 w-px bg-white/[0.08] shrink-0" aria-hidden="true" />

          <select
            value={searchEngine}
            onChange={(e) => onSearchEngineChange(e.target.value as SearchEngineId)}
            aria-label="Search engine"
            title="Default search engine for non-URL queries"
            className="bg-transparent text-xs font-medium text-slate-300 hover:text-white focus:outline-none cursor-pointer pr-1 shrink-0"
          >
            <option value="duckduckgo" className="bg-[#12151D] text-slate-100">
              DuckDuckGo
            </option>
            <option value="google" className="bg-[#12151D] text-slate-100">
              Google
            </option>
          </select>
        </form>

        {/* Proxy Engine, Stealth Mode & Action Controls */}
        <div className="order-2 md:order-3 flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5">
            {/* Proxy Engine Selector */}
            <label className="relative flex items-center h-8 rounded-md bg-[#181C26] border border-white/[0.08] hover:border-white/[0.16] px-1.5 sm:px-2 gap-1 sm:gap-1.5 cursor-pointer">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <select
                value={proxyEngine}
                onChange={(e) => onProxyEngineChange(e.target.value as ProxyEngineId)}
                aria-label="Proxy engine"
                title="Switch active proxy bridge"
                className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer whitespace-nowrap max-w-[76px] sm:max-w-none"
              >
                {(Object.keys(PROXY_ENGINES) as ProxyEngineId[]).map((id) => (
                  <option key={id} value={id} className="bg-[#12151D] text-slate-100">
                    {PROXY_ENGINES[id].shortLabel}
                  </option>
                ))}
              </select>
            </label>

            {/* Stealth Mode / User-Agent Device Profile Switcher */}
            <label className="relative flex items-center h-8 rounded-md bg-[#181C26] border border-white/[0.08] hover:border-white/[0.16] px-1.5 sm:px-2 gap-1 sm:gap-1.5 cursor-pointer">
              <DeviceIcon className="w-3.5 h-3.5 text-slate-300 shrink-0 hidden sm:block" aria-hidden="true" />
              <select
                value={deviceProfile}
                onChange={(e) => onDeviceProfileChange(e.target.value as DeviceProfileId)}
                aria-label="Stealth mode device profile"
                title="Stealth Mode / User-Agent Switcher"
                className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer whitespace-nowrap"
              >
                {(Object.keys(DEVICE_PROFILES) as DeviceProfileId[]).map((id) => (
                  <option key={id} value={id} className="bg-[#12151D] text-slate-100">
                    {DEVICE_PROFILES[id].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={onClearCache}
              aria-label="Clear cache and cookies"
              title="Clear Cache / Cookies"
              className="h-8 w-8 lg:w-auto lg:px-2.5 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Clear Cache</span>
            </button>

            {currentUrl ? (
              <a
                href={currentUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Open in new tab"
                title="Open current URL in a new browser tab"
                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                aria-label="Open in new tab"
                title="Navigate to a website first"
                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-300 opacity-30 pointer-events-none"
              >
                <ExternalLink className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Toggle fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Toggle Fullscreen'}
              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-300 hover:bg-white/[0.07] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
