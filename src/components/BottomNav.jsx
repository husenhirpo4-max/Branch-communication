import React from 'react';
import {
  CheckCircle2,
  Home,
  ArrowDownLeft,
  ArrowUpRight,
  PlusSquare,
  Shield,
  UserCheck,
} from 'lucide-react';

const TABS = [
  { id: 'dash', label: 'Dash', icon: CheckCircle2, superOnly: true },
  { id: 'feed', label: 'Feed', icon: Home },
  { id: 'incoming', label: 'Incoming', icon: ArrowDownLeft },
  { id: 'outgoing', label: 'Outgoing', icon: ArrowUpRight },
  { id: 'post', label: 'Post', icon: PlusSquare },
  { id: 'admin', label: 'Admin', icon: Shield },
  { id: 'profile', label: 'Profile', icon: UserCheck },
];

export default function BottomNav({ activeTab, onSelect, isSuperAdmin }) {
  const items = TABS.filter((t) => !t.superOnly || isSuperAdmin);

  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur safe-bottom">
      <div className="mx-auto flex max-w-2xl items-center justify-around px-1 py-1.5">
        {items.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] font-medium transition ${
                active
                  ? 'bg-[#E65100]/10 text-[#E65100] font-semibold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
