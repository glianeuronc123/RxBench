import React, { useState } from 'react';
import { Download, Menu, X } from 'lucide-react';

export type WorkspaceTabId = 'benchmarks' | 'trends' | 'forecast' | 'decisions' | 'sources';

interface HeaderProps {
  activeTab: WorkspaceTabId;
  onSelectTab: (tab: WorkspaceTabId) => void;
  onExportCsv: () => void;
  exportConfirmed: boolean;
}

export const NAV_ITEMS: { id: WorkspaceTabId; navLabel: string; tabLabel: string }[] = [
  { id: 'benchmarks', navLabel: 'Benchmarks', tabLabel: 'Benchmarks & Variance' },
  { id: 'trends', navLabel: 'Trends', tabLabel: 'Price Trends' },
  { id: 'forecast', navLabel: 'Forecast', tabLabel: '12-Month Forecast' },
  { id: 'decisions', navLabel: 'Decisions', tabLabel: 'GPO, PBM & Manufacturer' },
  { id: 'sources', navLabel: 'Sources', tabLabel: 'Sources & Math Audit' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onExportCsv,
  exportConfirmed,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (id: WorkspaceTabId) => {
    onSelectTab(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('benchmarks')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
        >
          RxBench
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 ${
                  isActive
                    ? 'text-slate-950 font-semibold underline underline-offset-8 decoration-2 decoration-teal-700'
                    : 'text-slate-600 hover:text-slate-900 hover:underline underline-offset-8 decoration-slate-300'
                }`}
              >
                {item.navLabel}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{exportConfirmed ? 'Exported CSV' : 'Export CSV'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-slate-700 hover:text-slate-900 rounded-md border border-slate-200 cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`text-left py-2.5 px-3 text-sm rounded-md cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-50 font-medium'
                }`}
              >
                {item.tabLabel}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
};
