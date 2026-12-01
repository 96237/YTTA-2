import React from 'react';
import { AlertTriangle, ExternalLink, Home, RefreshCw, Shuffle } from 'lucide-react';
import { PROXY_ENGINES, type BrowserErrorInfo, type ProxyEngineId } from '../types/browser';

interface ErrorViewportProps {
  error: BrowserErrorInfo;
  onRetry: () => void;
  onSwitchProxyAndRetry: (nextEngine: ProxyEngineId) => void;
  onGoHome: () => void;
}

export const ErrorViewport: React.FC<ErrorViewportProps> = ({
  error,
  onRetry,
  onSwitchProxyAndRetry,
  onGoHome,
}) => {
  const otherEngines = (Object.keys(PROXY_ENGINES) as ProxyEngineId[]).filter(
    (id) => id !== error.engineId
  );
  const nextEngine = otherEngines[0] ?? 'local';

  return (
    <div
      role="alert"
      className="w-full h-full overflow-y-auto bg-[#0B0D12] flex items-center justify-center p-6"
    >
      <div className="max-w-lg w-full rounded-lg bg-[#12151D] border border-white/[0.08] p-6 md:p-8 flex flex-col gap-5">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-rose-400" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-rose-400 font-medium">
              {error.statusCode ? `Error ${error.statusCode}` : 'Connection Error'}
              <span aria-hidden="true"> · </span>
              <span>{PROXY_ENGINES[error.engineId].name}</span>
            </div>
            <h2 className="text-lg font-semibold text-white mt-1">{error.title}</h2>
          </div>
        </div>

        <p className="text-sm text-slate-300 leading-relaxed">{error.message}</p>

        <div className="rounded-md bg-[#0B0D12] border border-white/[0.06] px-3 py-2 text-xs font-mono-code text-slate-400 break-all">
          {error.url}
        </div>

        {error.attemptedEngines.length > 0 && (
          <p className="text-xs text-slate-500">
            Attempted bridges:{' '}
            {error.attemptedEngines.map((id) => PROXY_ENGINES[id].shortLabel).join(' / ')}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onSwitchProxyAndRetry(nextEngine)}
            className="h-9 px-4 inline-flex items-center gap-2 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Try {PROXY_ENGINES[nextEngine].shortLabel}</span>
          </button>

          <button
            type="button"
            onClick={onRetry}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-[#181C26] border border-white/[0.1] hover:bg-white/[0.08] text-slate-200 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-[#181C26] border border-white/[0.1] hover:bg-white/[0.08] text-slate-200 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>

          <a
            href={error.url}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md text-slate-400 hover:text-slate-200 text-xs font-medium transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Direct</span>
          </a>
        </div>
      </div>
    </div>
  );
};
