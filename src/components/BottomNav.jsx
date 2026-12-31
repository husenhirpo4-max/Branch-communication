import React from 'react';

export default function BottomNav({ activeTab, onSelect, isSuperAdmin }) {
  const tabs = [
    ...(isSuperAdmin ? [{ id: 'dash', label: 'Dash', icon: '▦' }] : []),
    { id: 'feed', label: 'Feed', icon: '📣' },
    { id: 'incoming', label: 'Incoming', icon: '↙' },
    { id: 'outgoing', label: 'Outgoing', icon: '↗' },
    { id: 'post', label: 'Posts', icon: '＋' },
    ...(isSuperAdmin ? [{ id: 'admin', label: 'Admin', icon: '🛡' }] : []),
    { id: 'profile', label: 'Profile', icon: '👤' },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      style={{
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 6px)',
        touchAction: 'manipulation',
      }}
    >
      <div className="mx-auto flex max-w-2xl items-stretch justify-around px-1.5 pt-1.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-1 py-1 transition-colors ${
                active
                  ? 'bg-[#EEF2FF] text-[#26399A] font-bold'
                  : 'text-slate-600 hover:bg-slate-50 font-medium'
              }`}
            >
              <span
                className={`text-[15px] leading-none mb-1 ${
                  tab.id === 'incoming'
                    ? active
                      ? 'text-emerald-700'
                      : 'text-emerald-600'
                    : tab.id === 'outgoing'
                      ? active
                        ? 'text-red-600'
                        : 'text-red-500'
                      : ''
                }`}
              >
                {tab.icon}
              </span>
              <span className="w-full truncate text-center text-[10px] leading-tight">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
