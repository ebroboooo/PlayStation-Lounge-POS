import React, { useState, useEffect } from 'react';
import { usePOS } from '../context/POSContext';
import { useTranslation } from '../context/TranslationContext';
import { useRole } from '../context/RoleContext';
import { Landmark, ArrowRightLeft, Sparkles, Printer } from 'lucide-react';
import { ShiftReport } from '../types';
import { ReportService } from '../services/ReportService';
import { money, currencyLabel } from '../utils/money';
import { PrintArea } from './PrintArea';
import { formatSlipDate } from '../utils/printDate';

interface ShiftModalProps {
  onClose: () => void;
  required?: boolean;
}

export const ShiftModal: React.FC<ShiftModalProps> = ({ onClose, required = false }) => {
  const { currentShift, openShift, closeShift, activeSessions } = usePOS();
  const { t, language } = useTranslation();
  const { role } = useRole();
  const dateLocale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
  const [openingInput, setOpeningInput] = useState<number>(() => {
    // Default to the last shift's opening cash so the cashier does not type 0 by reflex
    const last = Number(localStorage.getItem('loungelink_last_opening_cash'));
    return Number.isFinite(last) && last > 0 ? last : 500;
  });
  const [actualInput, setActualInput] = useState<number>(0);
  const [summaryReport, setSummaryReport] = useState<ShiftReport | null>(null);
  const [error,setError]=useState('');const [busy,setBusy]=useState(false);

  // Live reconciliation stats while typing actual cash
  const [tempExpected, setTempExpected] = useState<number>(0);
  const [tempDiff, setTempDiff] = useState<number>(0);

  useEffect(() => {
    if (currentShift?.isOpen) {
      // Calculate expected cash in background
      const getStats = async () => {
        const stats = await ReportService.getCurrentShiftReport(currentShift.openingCash, actualInput, currentShift.openTime);
        setTempExpected(stats.expectedCash);
        setTempDiff(stats.difference);
      };
      getStats();
    }
  }, [currentShift, actualInput]);

  const handleOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    if(busy)return;setBusy(true);setError('');try{await openShift(openingInput);localStorage.setItem('loungelink_last_opening_cash', String(openingInput));onClose();}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role !== 'admin'||busy) return;setBusy(true);setError('');try{const report = await closeShift(actualInput);setSummaryReport(report);}catch(e){setError((e as Error).message);}finally{setBusy(false);}
  };

  const printShiftReport = () => {
    window.print();
  };

  // Same reconciliation sheet on screen and on paper: the print copy is portalled to <body>.
  const renderShiftReport = (report: ShiftReport) => (
    <div className="rounded-xl bg-zinc-950 p-6 border border-zinc-850 font-mono text-xs text-zinc-300 space-y-4 shadow-inner">
              <div className="text-center border-b border-zinc-800 pb-3">
                <h2 className="text-sm font-bold text-white">PLAYSTATION LOUNGE</h2>
                <p className="text-xs text-zinc-500 mt-1">SHIFT RECONCILIATION REPORT</p>
                <p className="text-xs text-zinc-600 mt-0.5">{formatSlipDate(new Date())}</p>
              </div>

              <div className="space-y-2 border-b border-zinc-850 pb-3">
                <div className="flex justify-between">
                  <span>Opening Cash:</span>
                  <span className="text-white">{money(report.openingCash.toFixed(2))}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shift Revenue:</span>
                  <span className="text-white">{money(report.revenue.toFixed(2))}</span>
                </div>
              </div>

              <div className="space-y-2 border-b border-zinc-850 pb-3">
                <p className="text-xs text-zinc-500 font-semibold uppercase tracking-wider">Payment Breakdown</p>
                <div className="flex justify-between text-zinc-400">
                  <span>- Cash:</span>
                  <span>{money(report.paymentBreakdown.cash.toFixed(2))}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>- Card:</span>
                  <span>{money(report.paymentBreakdown.card.toFixed(2))}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>- Wallet:</span>
                  <span>{money(report.paymentBreakdown.wallet.toFixed(2))}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>{language === 'ar' ? 'مبيعات آجلة' : 'Credit sales'}</span>
                  <span>{money(report.paymentBreakdown.tab.toFixed(2))}</span>
                </div>
                <div className="flex justify-between text-zinc-400">
                  <span>{language === 'ar' ? 'تحصيل ديون نقداً' : 'Cash debt collections'}</span>
                  <span>{money((report.customerCollections ?? 0).toFixed(2))}</span>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex justify-between font-bold">
                  <span>Expected Drawer Cash:</span>
                  <span className="text-blue-400">{money(report.expectedCash.toFixed(2))}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Actual Counted Cash:</span>
                  <span className="text-white">{money(report.actualCash.toFixed(2))}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-850 pt-2 font-bold text-sm">
                  <span>Discrepancy:</span>
                  <span className={report.difference === 0 ? 'text-emerald-400' : report.difference > 0 ? 'text-blue-400' : 'text-rose-500'}>
                    {money(report.difference.toFixed(2))}
                  </span>
                </div>
              </div>
            </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md">
      <div className="glass-panel w-full max-w-lg rounded-2xl border border-zinc-700 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200">
        
        {/* If shift is CLOSED (Needs to Open) */}
        {error&&<p role="alert" className="p-3 text-sm text-rose-400">{error}</p>}
        {currentShift?.isOpen&&role==='admin'&&Object.keys(activeSessions).length>0&&<p className="p-3 text-sm text-amber-300">{language==='ar'?'أنهِ الجلسات النشطة قبل إغلاق الوردية.':'Complete active sessions before closing the shift.'}</p>}
        {!currentShift?.isOpen && !summaryReport && (
          <form onSubmit={handleOpen}>
            <div className="mb-6 flex items-center gap-4">
              <div className="rounded-xl bg-purple-500/10 p-3 text-purple-400">
                <Landmark className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">
                  {required ? t('startOfDay') : t('openShift')}
                </h3>
                <p className="text-xs text-zinc-400">
                  {required ? t('startOfDayDesc') : (
                    language === 'ar' 
                      ? 'أدخل مبلغ الصندوق الافتتاحي لبدء المعاملات النقشية.'
                      : 'Initialize the cash drawer amount to start recorded transactions.'
                  )}
                </p>
              </div>
            </div>

            <div className="mb-6">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                {t('openingCash')}
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-mono">{currencyLabel()}</span>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="0"
                  value={openingInput || ''}
                  onChange={(e) => setOpeningInput(parseFloat(e.target.value) || 0)}
                  placeholder="0.00"
                  className="w-full rounded-xl bg-zinc-950 pl-14 pr-4 py-3.5 text-lg font-bold text-white border border-zinc-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  autoFocus
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-zinc-850 pt-4">
              {!required && (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-5 py-2.5 text-xs font-semibold text-zinc-400 hover:bg-zinc-900 transition-colors"
                >
                  {t('cancel')}
                </button>
              )}
              <button
                type="submit" data-testid="shift-submit"
                className="rounded-xl bg-purple-600 hover:bg-purple-500 text-white px-5 py-2.5 text-xs font-semibold transition-colors flex items-center gap-2"
              >
                <Sparkles className="h-4 w-4" />
                <span>{required ? t('startOfDay') : t('openShift')}</span>
              </button>
            </div>
          </form>
        )}

        {/* If shift is OPEN (Needs to Close) */}
        {currentShift?.isOpen && !summaryReport && role !== 'admin' && (
          <div className="py-4 text-center">
            <Landmark className="mx-auto mb-3 h-9 w-9 text-zinc-600" />
            <h3 className="mb-1.5 text-base font-bold text-white">
              {language === 'ar' ? 'المناوبة شغالة' : 'Shift is open'}
            </h3>
            <p className="mx-auto max-w-sm text-xs leading-relaxed text-zinc-400">
              {language === 'ar'
                ? 'إغلاق المناوبة وتسويتها للمدير فقط. الكاشير يقدر يكمل شغل عادي من غير إغلاق.'
                : 'Closing and reconciling the shift is manager-only. The cashier can keep working normally.'}
            </p>
            <button
              onClick={onClose}
              className="mt-4 rounded-xl bg-zinc-800 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-700 cursor-pointer"
            >
              {language === 'ar' ? 'تمام' : 'OK'}
            </button>
          </div>
        )}

        {currentShift?.isOpen && !summaryReport && role === 'admin' && (
          <form onSubmit={handleCloseShift}>
            <div className="mb-6 flex items-center gap-4">
              <div className="rounded-xl bg-rose-500/10 p-3 text-rose-400">
                <Landmark className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">{t('closeShift')}</h3>
                <p className="text-xs text-zinc-400">
                  {language === 'ar'
                    ? 'أدخل المبلغ النقدي الفعلي الموجود بالصندوق للمطابقة.'
                    : 'Count and input the actual physical cash currently in the drawer.'}
                </p>
              </div>
            </div>

            {/* Stats display */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="rounded-xl bg-zinc-900 p-4 border border-zinc-800">
                <p className="text-xs uppercase font-bold text-zinc-500 mb-1">{t('openingCash')}</p>
                <p className="text-lg font-extrabold text-white font-mono">{money(currentShift.openingCash.toFixed(2))}</p>
              </div>
              <div className="rounded-xl bg-zinc-900 p-4 border border-zinc-800">
                <p className="text-xs uppercase font-bold text-zinc-500 mb-1">{t('expectedCash')}</p>
                <p className="text-lg font-extrabold text-blue-400 font-mono">{money(tempExpected.toFixed(2))}</p>
              </div>
            </div>

            {/* Input and live status */}
            <div className="mb-6">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                {t('actualCash')}
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-mono">{currencyLabel()}</span>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="0"
                  value={actualInput || ''}
                  onChange={(e) => setActualInput(parseFloat(e.target.value) || 0)}
                  placeholder="0.00"
                  className="w-full rounded-xl bg-zinc-950 pl-14 pr-4 py-3.5 text-lg font-bold text-white border border-zinc-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  autoFocus
                />
              </div>

              {/* Difference calculator */}
              <div className="mt-4 flex items-center justify-between px-2">
                <span className="text-xs text-zinc-400">{t('cashDifference')}:</span>
                <span className={`font-mono text-sm font-bold ${
                  tempDiff === 0 
                    ? 'text-emerald-400' 
                    : tempDiff > 0 
                      ? 'text-blue-400' 
                      : 'text-rose-400'
                }`}>
                  {tempDiff >= 0 ? `+${money(tempDiff.toFixed(2))}` : `-${money(Math.abs(tempDiff).toFixed(2))}`}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-zinc-850 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl px-5 py-2.5 text-xs font-semibold text-zinc-400 hover:bg-zinc-900 transition-colors"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 text-xs font-semibold transition-colors flex items-center gap-2"
              >
                <ArrowRightLeft className="h-4 w-4" />
                <span>{t('closeShift')}</span>
              </button>
            </div>
          </form>
        )}

        {/* Shift Reconciliation Summary (After close success) */}
        {summaryReport && (
          <div className="print:p-0">
            <div className="mb-6 flex items-center gap-4 no-print">
              <div className="rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
                <Sparkles className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-white">{t('shiftSummary')}</h3>
                <p className="text-xs text-zinc-400">
                  {language === 'ar' ? 'تمت تسوية الوردية وإغلاقها بنجاح.' : 'Shift successfully reconciled and closed.'}
                </p>
              </div>
            </div>

            {summaryReport && renderShiftReport(summaryReport)}
            <PrintArea id="receipt-print-area" dir="ltr">{summaryReport && renderShiftReport(summaryReport)}</PrintArea>

            <div className="mt-6 flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={printShiftReport}
                className="rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white px-5 py-2.5 text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>{t('printReceipt')}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-purple-600 hover:bg-purple-500 text-white px-5 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
              >
                {language === 'ar' ? 'إغلاق النافذة' : 'Finish & Exit'}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
