import React from 'react';
import {
  LayoutDashboard,
  Megaphone,
  ArrowDownLeft,
  ArrowUpRight,
  PlusSquare,
  Shield,
  UserCheck,
} from 'lucide-react';

const ALL_TABS = [
  { id: 'dash', label: 'Dash', icon: LayoutDashboard, superOnly: true },
  { id: 'feed', label: 'Feed', icon: Megaphone },
  { id: 'incoming', label: 'Incoming Rtgs', icon: ArrowDownLeft },
  { id: 'outgoing', label: 'Outgoing Rtgs', icon: ArrowUpRight },
  { id: 'post', label: 'Posts', icon: PlusSquare },
  { id: 'admin', label: 'Admin', icon: Shield, superOnly: true },
  { id: 'profile', label: 'Profile', icon: UserCheck },
];

export default function BottomNav({ activeTab, onSelect, isSuperAdmin }) {
  const items = isSuperAdmin
    ? ALL_TABS
    : ALL_TABS.filter((t) =>
        ['feed', 'incoming', 'outgoing', 'post', 'profile'].includes(t.id)
      );

  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur safe-bottom">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-1 py-1">
        {items.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[10px] leading-tight transition ${
                active
                  ? 'bg-[#E65100]/12 text-[#E65100] font-bold'
                  : 'text-[#26399A]/80 hover:bg-[#26399A]/5 font-medium'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
