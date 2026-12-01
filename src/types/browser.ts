export type ProxyEngineId = 'allorigins' | 'corsproxy' | 'local';

export type DeviceProfileId = 'desktop' | 'mobile' | 'tablet';

export type SearchEngineId = 'duckduckgo' | 'google';

export interface ProxyEngineConfig {
  id: ProxyEngineId;
  name: string;
  shortLabel: string;
  endpointLabel: string;
  description: string;
}

export interface DeviceProfileConfig {
  id: DeviceProfileId;
  label: string;
  widthPx: number | null;
  heightLabel: string;
  userAgent: string;
  platform: string;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  category: string;
  accentColor: string;
}

export interface HistoryEntry {
  url: string;
  title: string;
  timestamp: number;
}

export interface BrowserErrorInfo {
  url: string;
  statusCode?: number;
  title: string;
  message: string;
  engineId: ProxyEngineId;
  attemptedEngines: ProxyEngineId[];
}

export interface ProxyFetchResult {
  html: string;
  finalUrl: string;
  title: string | null;
  engineUsed: ProxyEngineId;
  fallbackUsed: boolean;
  fromCache: boolean;
  contentType: string;
}

export const PROXY_ENGINES: Record<ProxyEngineId, ProxyEngineConfig> = {
  allorigins: {
    id: 'allorigins',
    name: 'AllOrigins Bridge',
    shortLabel: 'AllOrigins',
    endpointLabel: 'api.allorigins.win',
    description: 'Public CORS raw bridge for cross-origin HTML retrieval',
  },
  corsproxy: {
    id: 'corsproxy',
    name: 'CorsProxy.io',
    shortLabel: 'CorsProxy.io',
    endpointLabel: 'corsproxy.io',
    description: 'High-speed public reverse-proxy edge relay',
  },
  local: {
    id: 'local',
    name: 'Built-in Relay',
    shortLabel: 'Built-in',
    endpointLabel: '/api/proxy',
    description: 'Server-side relay with full User-Agent header spoofing',
  },
};

export const DEVICE_PROFILES: Record<DeviceProfileId, DeviceProfileConfig> = {
  desktop: {
    id: 'desktop',
    label: 'Desktop',
    widthPx: null,
    heightLabel: 'Fluid 100%',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    platform: 'Win32',
  },
  tablet: {
    id: 'tablet',
    label: 'Tablet',
    widthPx: 768,
    heightLabel: '768px',
    userAgent:
      'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    platform: 'iPad',
  },
  mobile: {
    id: 'mobile',
    label: 'Mobile',
    widthPx: 390,
    heightLabel: '390px',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    platform: 'iPhone',
  },
};

export const DEFAULT_BOOKMARKS: BookmarkItem[] = [
  {
    id: 'wikipedia',
    title: 'Wikipedia',
    url: 'https://en.wikipedia.org/wiki/Main_Page',
    category: 'Encyclopedia',
    accentColor: '#38BDF8',
  },
  {
    id: 'reddit',
    title: 'Reddit',
    url: 'https://old.reddit.com/',
    category: 'Community',
    accentColor: '#FB923C',
  },
  {
    id: 'archive',
    title: 'Archive.org',
    url: 'https://archive.org/',
    category: 'Digital Library',
    accentColor: '#A78BFA',
  },
  {
    id: 'hackernews',
    title: 'Hacker News',
    url: 'https://news.ycombinator.com/',
    category: 'Tech News',
    accentColor: '#F59E0B',
  },
];
