// What this does:
//   Search cache overlay: Clear cache (the cache's time is fixed, #334)

import { Zap, X } from 'lucide-react';

interface CacheTTLOverlayProps {
  onClose: () => void;
  cacheEmptyResults: boolean;
  setCacheEmptyResults: React.Dispatch<React.SetStateAction<boolean>>;
  apiFetch: (url: string, options?: RequestInit) => Promise<Response>;
}

export function CacheTTLOverlay({
  onClose,
  cacheEmptyResults,
  setCacheEmptyResults,
  apiFetch,
}: CacheTTLOverlayProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={() => onClose()}>
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-xl border border-slate-700/50 shadow-2xl max-w-md w-full animate-fade-in-up" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 md:p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Zap className="w-6 h-6 text-yellow-400" />
              <h3 className="text-xl font-semibold text-slate-200">Search Cache Configuration</h3>
            </div>
            <button onClick={() => onClose()} className="text-slate-400 hover:text-slate-200 transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              Search results are kept for 2.5 hours. Clear cache makes the next search ask the indexers again. Your settings stay.
            </p>
            <div className="pt-4 border-t border-slate-700">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="cache-empty-results" className="flex-1 cursor-pointer">
                  <div className="text-sm font-medium text-slate-300">Cache 0 result searches</div>
                  <div className="text-xs text-slate-500 mt-0.5">When enabled, searches that return no results are cached for the full TTL above. Disable to retry every empty search live, useful when adding new indexers or fixing misconfigurations.</div>
                </label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    id="cache-empty-results"
                    checked={cacheEmptyResults}
                    onChange={(e) => setCacheEmptyResults(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-yellow-500"></div>
                </label>
              </div>
            </div>
            <div className="pt-4 border-t border-slate-700 space-y-2">
              <button
                onClick={async () => {
                  try {
                    await apiFetch('/api/search-cache', { method: 'DELETE' });
                  } catch {}
                }}
                className="btn-secondary w-full !border-red-500/30 !text-red-400 hover:!bg-red-500/10"
              >
                Clear Search Cache
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
