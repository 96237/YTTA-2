import React from 'react';
import { Globe } from 'lucide-react';
import type { BookmarkItem } from '../types/browser';

interface BookmarkBarProps {
  bookmarks: BookmarkItem[];
  activeUrl: string | null;
  onSelectBookmark: (url: string) => void;
}

export const BookmarkBar: React.FC<BookmarkBarProps> = ({
  bookmarks,
  activeUrl,
  onSelectBookmark,
}) => {
  return (
    <nav
      aria-label="Bookmarks bar"
      className="h-9 bg-[#0F1219] border-b border-white/[0.06] px-3 flex items-center gap-1 overflow-x-auto select-none shrink-0"
    >
      {bookmarks.map((bm) => {
        const isActive = activeUrl === bm.url;
        return (
          <button
            key={bm.id}
            type="button"
            onClick={() => onSelectBookmark(bm.url)}
            className={`h-7 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              isActive
                ? 'bg-white/[0.09] text-white'
                : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <Globe
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: bm.accentColor }}
              aria-hidden="true"
            />
            <span>{bm.title}</span>
          </button>
        );
      })}
    </nav>
  );
};
