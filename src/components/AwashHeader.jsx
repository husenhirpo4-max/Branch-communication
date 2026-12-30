import React from 'react';
import { Users, LogOut } from 'lucide-react';

export function AwashLogoMark({ className = 'h-9 w-auto' }) {
  return (
    <svg
      viewBox="0 0 220 44"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Awash Bank"
    >
      <path d="M22 6L37 36H29.5L22 20.5L14.5 36H7L22 6Z" fill="#FFFFFF" />
      <path d="M22 25L27.5 36H16.5L22 25Z" fill="#FFB300" />
      <text
        x="48"
        y="29"
        fill="#FFFFFF"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontSize="19"
        fontWeight="800"
        letterSpacing="0.4"
      >
        AWASH BANK
      </text>
    </svg>
  );
}

export default function AwashHeader({ currentUser, onOpenUsers, onLogout }) {
  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-[#26399A] via-[#2B42B0] to-[#E65100] text-white shadow-sm">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-3 pt-2.5 pb-1">
        <div className="w-16 text-[11px] font-medium text-white/85 truncate">
          {currentUser ? `${currentUser.username}` : ''}
        </div>
        <h1 className="text-center text-base font-bold tracking-tight">
          Branch Communications
        </h1>
        <div className="flex w-16 items-center justify-end gap-1.5">
          {currentUser && (
            <>
              <button
                type="button"
                onClick={onOpenUsers}
                title="Directory"
                className="rounded-lg p-1.5 hover:bg-white/15 active:scale-95"
              >
                <Users className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                className="rounded-lg p-1.5 hover:bg-white/15 active:scale-95"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
      <div className="flex justify-center pb-2">
        <AwashLogoMark className="h-7 w-auto" />
      </div>
    </header>
  );
}
