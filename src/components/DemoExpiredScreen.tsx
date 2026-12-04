import React from 'react';
import { MessageCircle, Lock } from 'lucide-react';
import { clearSession } from '../services/LoginService';

const WHATSAPP_NUMBER = '201501605174';
const WHATSAPP_TEXT = 'أهلاً، جربت نسخة اللوج بلايستيشن وعايز النسخة الكاملة';

/** Shown when the ten demo minutes are over. Calm, not alarming. */
export const DemoExpiredScreen: React.FC = () => (
  <div dir="rtl" lang="ar" className="flex min-h-screen items-center justify-center bg-zinc-950 p-6">
    <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-7 text-center shadow-2xl">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-purple-500/15 text-purple-300">
        <Lock className="h-6 w-6" />
      </div>
      <h1 className="text-xl font-bold text-white">انتهت التجربة</h1>
      <p className="mt-2 text-sm leading-7 text-zinc-300">
        النسخة الكاملة بتتظبط لك على جهازك، وبتشتغل من غير إنترنت وبتفضل معاك على طول.
      </p>

      <a
        href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_TEXT)}`}
        target="_blank"
        rel="noreferrer"
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-base font-bold text-white transition-colors hover:bg-emerald-500"
      >
        <MessageCircle className="h-5 w-5" />
        كلمني على واتساب
      </a>

      <p className="mt-4 text-xs text-zinc-500">
        التجربة عشر دقايق، وتقدر تفتحها تاني بعد ٢٤ ساعة.
      </p>

      <button
        onClick={() => {
          clearSession();
          window.location.reload();
        }}
        className="mt-3 cursor-pointer text-xs font-semibold text-zinc-500 underline hover:text-zinc-300"
      >
        تسجيل خروج
      </button>
    </div>
  </div>
);
