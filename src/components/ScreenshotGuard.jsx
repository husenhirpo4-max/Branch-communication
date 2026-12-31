import React, { useEffect, useRef, useState } from 'react';

export default function ScreenshotGuard({ enabled }) {
  const [obscured, setObscured] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    if (!enabled) {
      clearTimer();
      setObscured(false);
      return;
    }

    const triggerCurtain = (autoReleaseMs = 0) => {
      clearTimer();
      setObscured(true);
      if (autoReleaseMs > 0) {
        timerRef.current = setTimeout(() => {
          setObscured(false);
          timerRef.current = null;
        }, autoReleaseMs);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) triggerCurtain();
    };

    const onPageHide = () => triggerCurtain();
    const onFreeze = () => triggerCurtain();
    const onBlur = () => triggerCurtain();

    const onFocus = () => {
      if (!document.hidden && !timerRef.current) {
        setObscured(false);
      }
    };

    const onContextMenu = (e) => {
      e.preventDefault();
    };

    const onClipboardAction = (e) => {
      const target = e.target;
      const isEditable =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (!isEditable) {
        e.preventDefault();
      }
    };

    const onKeyDown = (e) => {
      const key = String(e.key || '').toLowerCase();
      const isCaptureShortcut =
        key === 'printscreen' ||
        ((e.metaKey || e.ctrlKey) &&
          e.shiftKey &&
          ['s', '3', '4', '5'].includes(key));

      if (isCaptureShortcut) {
        e.preventDefault();
        triggerCurtain(2200);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('freeze', onFreeze);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('copy', onClipboardAction);
    document.addEventListener('cut', onClipboardAction);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimer();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('freeze', onFreeze);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('copy', onClipboardAction);
      document.removeEventListener('cut', onClipboardAction);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled]);

  if (!enabled || !obscured) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Screen protected"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#26399A]/95 px-6 text-center text-white backdrop-blur-md"
    >
      <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#1d2c78] p-6 shadow-xl space-y-3">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#E65100] text-lg font-black text-white">
          🛡
        </div>
        <div className="text-base font-extrabold tracking-tight">
          Screen Capture Protected
        </div>
        <p className="text-xs leading-relaxed text-indigo-100">
          Branch communications are protected for standard accounts. Tap below
          to resume your session.
        </p>
        <button
          type="button"
          onClick={() => {
            if (timerRef.current) {
              clearTimeout(timerRef.current);
              timerRef.current = null;
            }
            setObscured(false);
          }}
          className="mt-1 w-full rounded-xl bg-white py-2.5 text-xs font-bold text-[#26399A] active:scale-[0.99]"
        >
          Resume View
        </button>
      </div>
    </div>
  );
}
