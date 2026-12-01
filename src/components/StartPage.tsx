import React, { useState } from 'react';
import { ArrowUpRight, Clock, Globe, Search, Shield } from 'lucide-react';
import {
  DEVICE_PROFILES,
  PROXY_ENGINES,
  type BookmarkItem,
  type DeviceProfileId,
  type HistoryEntry,
  type ProxyEngineId,
  type SearchEngineId,
} from '../types/browser';
import { formatDisplayHost } from '../utils/urlUtils';

interface StartPageProps {
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  proxyEngine: ProxyEngineId;
  deviceProfile: DeviceProfileId;
  searchEngine: SearchEngineId;
  onNavigate: (rawInput: string) => void;
  onSearchEngineChange: (engine: SearchEngineId) => void;
}

export const StartPage: React.FC<StartPageProps> = ({
  bookmarks,
  history,
  proxyEngine,
  deviceProfile,
  searchEngine,
  onNavigate,
  onSearchEngineChange,
}) => {
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onNavigate(query);
  };

  const recentUnique = history.slice(-6).reverse();

  return (
    <div className="w-full h-full overflow-y-auto bg-[#0B0D12] px-6 py-10 md:py-16">
      <div className="max-w-3xl mx-auto flex flex-col gap-10">
        {/* Hero Search & Branding */}
        <section className="flex flex-col gap-4 pt-2">
          <div className="flex items-center gap-2.5 text-xs text-slate-400">
            <Shield className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>{PROXY_ENGINES[proxyEngine].name}</span>
            <span aria-hidden="true">·</span>
            <span>{DEVICE_PROFILES[deviceProfile].label} Profile</span>
          </div>

          <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-white text-balance">
            Prism Virtual Browser
          </h1>

          <p className="text-sm md:text-[15px] text-slate-400 max-w-2xl leading-relaxed">
            Browse external websites inside a sandboxed viewport with automatic CORS bridge
            fallback and device user-agent emulation.
          </p>

          <form onSubmit={handleSubmit} className="mt-2 flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1 flex items-center h-11 rounded-lg bg-[#12151D] border border-white/[0.1] focus-within:border-sky-400/70 focus-within:ring-1 focus-within:ring-sky-400/40 px-3.5 gap-2.5 transition-colors">
              <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Enter a URL or search ${searchEngine === 'google' ? 'Google' : 'DuckDuckGo'}...`}
                aria-label="Start page search or URL input"
                className="flex-1 min-w-0 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  onSearchEngineChange(searchEngine === 'duckduckgo' ? 'google' : 'duckduckgo')
                }
                aria-label="Switch start page search engine"
                className="text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                {searchEngine === 'google' ? 'Google' : 'DuckDuckGo'}
              </button>
            </div>

            <button
              type="submit"
              className="h-11 px-5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              Browse
            </button>
          </form>
        </section>

        {/* Quick-Access Bookmarks */}
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-slate-300">Quick-Access Bookmarks</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {bookmarks.map((bm) => (
              <button
                key={bm.id}
                type="button"
                onClick={() => onNavigate(bm.url)}
                className="group text-left p-4 rounded-lg bg-[#12151D] border border-white/[0.08] hover:border-white/[0.18] hover:bg-[#161A24] transition-colors flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-md bg-[#1B202C] border border-white/[0.06] flex items-center justify-center shrink-0">
                    <Globe
                      className="w-4 h-4"
                      style={{ color: bm.accentColor }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-100 truncate">
                      {bm.title}
                    </div>
                    <div className="text-xs text-slate-400 truncate mt-0.5">
                      <span>{formatDisplayHost(bm.url)}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{bm.category}</span>
                    </div>
                  </div>
                </div>
                <ArrowUpRight
                  className="w-4 h-4 text-slate-500 group-hover:text-slate-200 transition-colors shrink-0"
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        </section>

        {/* Recent History */}
        {recentUnique.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-medium text-slate-300">Recent Session History</h2>
            <div className="rounded-lg border border-white/[0.08] bg-[#12151D] divide-y divide-white/[0.06]">
              {recentUnique.map((entry, idx) => (
                <button
                  key={`${entry.url}-${idx}`}
                  type="button"
                  onClick={() => onNavigate(entry.url)}
                  className="w-full px-4 py-2.5 text-left hover:bg-white/[0.04] transition-colors flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                    <span className="text-sm text-slate-200 truncate">
                      {entry.title || formatDisplayHost(entry.url)}
                    </span>
                  </div>
                  <span className="text-xs font-mono-code text-slate-500 truncate max-w-[220px] shrink-0">
                    {formatDisplayHost(entry.url)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
