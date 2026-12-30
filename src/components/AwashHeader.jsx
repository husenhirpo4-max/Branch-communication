import React from 'react';
import { LogOut, Users } from 'lucide-react';

export default function AwashHeader({ currentUser, onLogout, onOpenUsers }) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto max-w-2xl px-4 py-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#26399A]">{currentUser?.username}</span>
          <span className="text-base font-extrabold tracking-tight text-[#26399A]">
            Branch Communications
          </span>
          <div className="flex items-center gap-2">
            {currentUser?.role === 'super_admin' && (
              <button
                type="button"
                onClick={onOpenUsers}
                title="Users"
                className="rounded-lg p-1 text-[#26399A] hover:bg-[#26399A]/10"
              >
                <Users className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              className="rounded-lg p-1 text-[#E65100] hover:bg-[#E65100]/10"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="mt-1 flex justify-center">
          <img
            src="/awash-bank.png"
            alt="Awash Bank"
            className="h-11 w-auto object-contain bg-transparent"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        </div>
      </div>
    </header>
  );
}
