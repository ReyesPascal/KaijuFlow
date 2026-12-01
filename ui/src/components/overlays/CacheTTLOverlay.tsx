// What this does:
//   Search cache overlay: Clear cache (the cache's time is fixed, #334)

import { Zap, X } from 'lucide-react';

interface CacheTTLOverlayProps {
  onClose: () => void;
  apiFetch: (url: string, options?: RequestInit) => Promise<Response>;
}

export function CacheTTLOverlay({
  onClose,
  apiFetch,
}: CacheTTLOverlayProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in" onClick={() => onClose()}>
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 rounded-xl border border-slate-700/50 shadow-2xl max-w-md w-full animate-fade-in-up" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 md:p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Zap className="w-6 h-6 text-yellow-400" />
              <h3 className="text-xl font-semibold text-slate-200">Search Cache</h3>
            </div>
            <button onClick={() => onClose()} className="text-slate-400 hover:text-slate-200 transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
          <div className="space-y-4">
            <p className="text-sm text-slate-400">
              Search results are kept for 2.5 hours. Clear cache makes the next search ask the indexers again. Your settings stay.
            </p>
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
