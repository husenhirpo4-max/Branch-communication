import React from 'react';
import { Users, LogOut } from 'lucide-react';

export default function AwashHeader({ currentUser, onOpenUsers, onLogout }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="h-1 w-full bg-gradient-to-r from-[#26399A] via-[#2B42B0] to-[#E65100]" />
      <div className="mx-auto flex max-w-2xl items-center justify-between px-3 pt-2 pb-1">
        <div className="w-20 text-[11px] font-semibold text-[#26399A] truncate">
          {currentUser ? currentUser.username : ''}
        </div>
        <h1 className="text-center text-base font-bold tracking-tight text-[#26399A]">
          Branch Communications
        </h1>
        <div className="flex w-20 items-center justify-end gap-1">
          {currentUser && (
            <>
              <button
                type="button"
                onClick={onOpenUsers}
                title="Admin & Audit"
                className="rounded-lg p-1.5 text-[#26399A] hover:bg-[#26399A]/10 active:scale-95"
              >
                <Users className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                className="rounded-lg p-1.5 text-[#E65100] hover:bg-[#E65100]/10 active:scale-95"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
      <div className="flex justify-center pb-2 pt-0.5">
        <img
          src="/awash-bank.png"
          alt="Awash Bank — Nurturing Like The River"
          className="h-9 w-auto object-contain bg-transparent"
        />
      </div>
    </header>
  );
}
