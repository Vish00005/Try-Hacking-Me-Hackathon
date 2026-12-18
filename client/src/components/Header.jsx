import { RotateCcw, ShieldCheck } from 'lucide-react';

export function Header({ hasAnalysis, analysisMode, onReset }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#DCE3ED] bg-[#F8FAFC]/95 backdrop-blur-xs">
      <div className="mx-auto flex min-h-14 max-w-[1440px] flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#31558F] bg-[#31558F] text-xs font-semibold tracking-tight text-white shadow-sm shadow-[#31558F]/20">
            BR
          </div>
          <div className="flex items-baseline gap-2.5">
              <span className="text-[15px] font-bold tracking-tight text-[#1C2B44]">
              BriefReady
            </span>
              <span className="hidden text-xs text-[#78869A] sm:inline">
              Evidence-backed requirement review
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <span
            className="hidden items-center gap-1.5 rounded border border-[#E5E5E0] bg-white px-2.5 py-1 font-mono text-[11px] text-[#5C5C57] md:inline-flex"
            title="Submitted requests are not stored in any database and are cleared on reset."
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#166534]" />
            Session-only · No DB
          </span>

          {analysisMode && (
            <span
              className={`rounded border px-2 py-0.5 font-mono text-[10px] sm:px-2.5 sm:py-1 sm:text-[11px] ${
                analysisMode === 'gemini-live'
                  ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
                  : 'border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]'
              }`}
            >
              {analysisMode === 'gemini-live' ? 'Gemini Live' : 'Demo Heuristic'}
            </span>
          )}

          {hasAnalysis && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded border border-[#D6D6D0] bg-white px-2.5 py-1 text-xs font-medium text-[#141413] transition-colors hover:border-[#141413] hover:bg-[#F5F5F2] sm:px-3 sm:py-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden xs:inline sm:inline">New Request</span>
              <span className="sm:hidden">New</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
