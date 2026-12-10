import React, { useMemo, useState } from 'react';
import { usePOS } from '../context/POSContext';
import { useTranslation } from '../context/TranslationContext';
import { buildZReport, zReportToText } from '../services/ZReportService';
import { money } from '../utils/money';
import { Printer, X, Copy, Check } from 'lucide-react';
import { PrintArea } from './PrintArea';

export const ZReportModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { receipts, currentShift, settings, customerEntries } = usePOS();
  const { t, language } = useTranslation();
  const [countedCash, setCountedCash] = useState('');
  const [copied, setCopied] = useState(false);

  const z = useMemo(() => buildZReport(receipts, currentShift?.openingCash || 0,new Date(),customerEntries,currentShift?.isOpen?currentShift.openTime:undefined), [receipts, currentShift,customerEntries]);

  const counted = Number(countedCash);
  const hasCount = countedCash.trim() !== '' && Number.isFinite(counted);
  const difference = hasCount ? counted - z.expectedCash : 0;

  const rows: Array<[string, string, boolean?]> = [
    [language === 'ar' ? 'رصيد افتتاحي' : 'Opening cash', money(z.openingCash.toFixed(2))],
    [language === 'ar' ? 'إجمالي المبيعات' : 'Total sales', money(z.totalSales.toFixed(2)), true],
    [t('cash'), money(z.cash.toFixed(2))],
    [t('card'), money(z.card.toFixed(2))],
    [t('wallet'), money(z.wallet.toFixed(2))],
    [t('tab'), money(z.tab.toFixed(2))],
    [language === 'ar' ? 'إيجار غرف' : 'Room charges', money(z.roomSales.toFixed(2))],
    [language === 'ar' ? 'مشروبات وأصناف' : 'Items', money(z.itemSales.toFixed(2))],
    [language === 'ar' ? 'خصومات' : 'Discounts', money(z.discounts.toFixed(2))],
    [language === 'ar' ? 'عدد الجلسات' : 'Sessions', String(z.sessionCount)],
    [language === 'ar' ? 'ساعات مبيعة' : 'Hours sold', String(z.hoursSold)],
    [language === 'ar' ? 'متوسط الفاتورة' : 'Average ticket', money(z.averageTicket.toFixed(2))],
    [language === 'ar' ? 'تحصيل ديون نقداً' : 'Cash debt collections', money(z.customerCollections.toFixed(2))],
    [language === 'ar' ? 'المبيعات بعد تكلفة الأصناف' : 'Sales less product costs', money(z.grossMargin.toFixed(2))],
    [language === 'ar' ? 'النقدية المتوقعة' : 'Expected cash', money(z.expectedCash.toFixed(2)), true]
  ];

  const copyText = async () => {
    const text = zReportToText(z, settings.businessName || 'Lounge');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  // Same rows on screen and on paper: the slip is portalled to <body> for printing.
  const reportBody = (
    <div className="space-y-1">
            <p className="mb-2 text-center text-sm font-bold text-white">{settings.businessName || 'Lounge'} · {t('zReport')}</p>
            {rows.map(([label, value, strong]) => (
              <div key={label} className={`flex items-center justify-between gap-3 rounded-lg px-3 py-1.5 ${strong ? 'bg-purple-500/10' : ''}`}>
                <span className={`text-sm ${strong ? 'font-bold text-white' : 'text-zinc-400'}`}>{label}</span>
                <span className={`whitespace-nowrap text-sm font-bold ${strong ? 'text-purple-300' : 'text-zinc-200'}`}>{value}</span>
              </div>
            ))}

            <div className="mt-3 border-t border-zinc-800 pt-3">
              <p className="mb-2 text-xs font-bold text-zinc-500">{language === 'ar' ? 'أكثر الأصناف مبيعاً' : 'Top items'}</p>
              {z.topItems.length === 0 && <p className="text-sm text-zinc-500">{language === 'ar' ? 'لا يوجد' : 'None'}</p>}
              {z.topItems.map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-3 px-3 py-1">
                  <span className="truncate text-sm text-zinc-300">{item.name}</span>
                  <span className="whitespace-nowrap text-sm text-zinc-400">×{item.quantity} · {money(item.revenue.toFixed(2))}</span>
                </div>
              ))}
            </div>
          </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
      <div className="glass-panel flex max-h-[92vh] w-full max-w-xl flex-col rounded-2xl border border-zinc-700">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4 no-print">
          <div>
            <h3 className="text-lg font-bold text-white">{t('zReport')}</h3>
            <p className="text-xs text-zinc-400">{z.label} · {currentShift?.isOpen?(language==='ar'?'الوردية الحالية':'Current shift'):(language==='ar'?'اليوم التقويمي':'Calendar day')}</p>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={copyText} title={language === 'ar' ? 'انسخ التقرير' : 'Copy report'} className="cursor-pointer rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white">
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            </button>
            <button onClick={() => window.print()} title={language === 'ar' ? 'طباعة' : 'Print'} className="cursor-pointer rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white">
              <Printer className="h-4 w-4" />
            </button>
            <button onClick={onClose} className="cursor-pointer rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
                    {reportBody}
          <PrintArea id="z-print-area">{reportBody}</PrintArea>

          <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3 no-print">
            <label className="mb-1 block text-xs font-semibold text-zinc-400">
              {language === 'ar' ? 'النقدية اللي عدّيتها في الدرج' : 'Cash you counted in the drawer'}
            </label>
            <input
              value={countedCash}
              onChange={(e) => setCountedCash(e.target.value)}
              inputMode="decimal"
              placeholder={z.expectedCash.toFixed(2)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            {hasCount && (
              <p className={`mt-2 text-sm font-bold ${Math.abs(difference) < 0.01 ? 'text-emerald-400' : difference > 0 ? 'text-blue-400' : 'text-rose-400'}`}>
                {language === 'ar' ? 'الفرق' : 'Difference'}: {money(difference.toFixed(2))}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
