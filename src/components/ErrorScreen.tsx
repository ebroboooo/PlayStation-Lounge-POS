import React, { useEffect, useState } from 'react';
import { buildReport, copyText, onCapturedError, CapturedError } from '../utils/errorReport';

interface ErrorScreenProps {
  captured: CapturedError;
  // Primary action: continue working (when the app is still usable) or reload
  onContinue?: () => void;
  continueLabel?: string;
  compact?: boolean;
}

// Calm Arabic error screen. Everything is static text so it still works if the app state is broken.
export const ErrorScreen: React.FC<ErrorScreenProps> = ({ captured, onContinue, continueLabel, compact }) => {
  const report = buildReport(captured);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');

  const handleCopy = async () => {
    const ok = await copyText(report);
    setCopied(ok ? 'ok' : 'fail');
  };

  return (
    <div
      dir="rtl"
      lang="ar"
      className={`fixed inset-0 ${compact ? 'z-[70]' : 'z-[100]'} flex items-center justify-center bg-zinc-950/95 p-4 font-[Cairo,system-ui,sans-serif]`}
    >
      <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-purple-500/15 text-3xl">🛠️</div>
        <h1 className="text-xl font-bold text-white">حصلت مشكلة بسيطة</h1>
        <p className="mt-2 text-sm leading-7 text-zinc-300">
          متقلقش، بياناتك محفوظة على الجهاز. اضغط على الزر اللي تحت وابعت الرسالة لمطوّر النظام على واتساب عشان يصلّحها بسرعة.
        </p>

        <button
          type="button"
          onClick={handleCopy}
          className="mt-5 w-full cursor-pointer rounded-xl bg-purple-600 py-3.5 text-base font-bold text-white transition-colors hover:bg-purple-500"
        >
          {copied === 'ok' ? '✓ تم النسخ، ابعتها على واتساب' : 'انسخ رسالة الخطأ'}
        </button>
        {copied === 'fail' && (
          <p className="mt-2 text-xs text-amber-400">النسخ التلقائي مش شغال هنا. انسخ النص اللي تحت بإيدك.</p>
        )}

        {onContinue && (
          <button
            type="button"
            onClick={onContinue}
            className="mt-3 w-full cursor-pointer rounded-xl border border-zinc-700 py-3 text-sm font-semibold text-zinc-200 transition-colors hover:bg-zinc-800"
          >
            {continueLabel || 'كمّل الشغل'}
          </button>
        )}
        {!compact && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-3 w-full cursor-pointer rounded-xl border border-zinc-800 py-3 text-sm font-semibold text-zinc-400 transition-colors hover:bg-zinc-800"
          >
            إعادة تشغيل البرنامج
          </button>
        )}

        <details className="mt-4 text-start" open={copied === 'fail'}>
          <summary className="cursor-pointer text-xs text-zinc-500">عرض تفاصيل الخطأ</summary>
          <textarea
            readOnly
            dir="ltr"
            value={report}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-2 h-40 w-full resize-none rounded-lg border border-zinc-800 bg-zinc-950 p-2 font-mono text-[11px] text-zinc-400"
          />
        </details>
      </div>
    </div>
  );
};

// Shows the screen for errors that do not break rendering (promise rejections, window errors)
export const GlobalErrorHost: React.FC = () => {
  const [captured, setCaptured] = useState<CapturedError | null>(null);
  useEffect(() => onCapturedError((c) => setCaptured((prev) => prev ?? c)), []);
  if (!captured) return null;
  return <ErrorScreen captured={captured} onContinue={() => setCaptured(null)} continueLabel="كمّل الشغل" />;
};
