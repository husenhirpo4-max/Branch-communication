import React, { useEffect, useState } from 'react';

export default function ScreenshotGuard({ enabled }) {
  const [obscured, setObscured] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setObscured(false);
      return;
    }

    const onVisibility = () => {
      if (document.hidden) setObscured(true);
    };
    const onBlur = () => setObscured(true);
    const onFocus = () => setObscured(false);
    const onContextMenu = (e) => e.preventDefault();
    const onKeyDown = (e) => {
      const key = String(e.key || '').toLowerCase();
      if (
        key === 'printscreen' ||
        ((e.metaKey || e.ctrlKey) && e.shiftKey && (key === 's' || key === '3' || key === '4' || key === '5'))
      ) {
        e.preventDefault();
        setObscured(true);
        setTimeout(() => setObscured(false), 1800);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled]);

  if (!enabled || !obscured) return null;

  return (
    <div
      role="dialog"
      aria-label="Screen protected"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#26399A] px-6 text-center text-white"
    >
      <div className="max-w-xs space-y-2">
        <div className="text-base font-extrabold">Screen Capture Protected</div>
        <p className="text-xs text-indigo-100">
          Branch communications are protected for non-admin accounts. Tap below to resume.
        </p>
        <button
          type="button"
          onClick={() => setObscured(false)}
          className="mt-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#26399A]"
        >
          Resume View
        </button>
      </div>
    </div>
  );
}
