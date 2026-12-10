import React, { useMemo, useState } from 'react';
import { usePOS } from '../context/POSContext';
import { useTranslation } from '../context/TranslationContext';
import { useRole } from '../context/RoleContext';
import { CustomerService } from '../services/CustomerService';
import { CustomerEntry } from '../types';
import { money } from '../utils/money';
import { Search, Plus, UserPlus, X, Wallet, ArrowDownLeft, ArrowUpRight, Trash2, Phone, NotebookPen } from 'lucide-react';

const when = (ts: number) =>
  new Date(ts).toLocaleString('ar-EG-u-nu-latn', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export const CustomersView: React.FC = () => {
  const { customers, customerEntries, createCustomer, settleCustomerTab, deleteCustomer } = usePOS();
  const { t, language } = useTranslation();
  const { role } = useRole();

  const [query, setQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const tabs = useMemo(() => CustomerService.buildTabs(customers, customerEntries), [customers, customerEntries]);
  const totalOwed = CustomerService.totalOutstanding(tabs);

  const visible = tabs.filter((row) => {
    const q = query.trim();
    if (!q) return true;
    return row.customer.name.includes(q) || (row.customer.phone || '').includes(q);
  });

  const openTab = tabs.find((row) => row.customer.id === openId) || null;
  const openEntries: CustomerEntry[] = openId
    ? customerEntries.filter((e) => e.customerId === openId).sort((a, b) => b.ts - a.ts)
    : [];

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setBusy(true);
    setError('');
    try {
      await createCustomer(newName, newPhone);
      setNewName('');
      setNewPhone('');
      setAdding(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSettle = async () => {
    if (!openTab) return;
    const amount = Number(payAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(language === 'ar' ? 'اكتب مبلغ صحيح' : 'Enter a valid amount');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await settleCustomerTab(openTab.customer.id, amount, payNote);
      setPayAmount('');
      setPayNote('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!openTab) return;
    const ok = window.confirm(
      language === 'ar'
        ? `تحذير: مسح ${openTab.customer.name} وكل حركة حسابه نهائي. تكمل؟`
        : `Delete ${openTab.customer.name} and his whole ledger? This cannot be undone.`
    );
    if (!ok) return;
    await deleteCustomer(openTab.customer.id);
    setOpenId(null);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden p-4 lg:p-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold leading-tight text-white">{t('customers')}</h2>
          <p className="text-xs text-zinc-400">
            {language === 'ar' ? 'اللي على الحساب، وكل حركة لكل عميل' : 'Running tabs and each customer ledger'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-purple-500/30 bg-purple-500/10 px-4 py-2 text-start">
            <p className="text-xs font-semibold text-purple-200/80">{t('totalOwed')}</p>
            <p className="text-lg font-extrabold text-white">{money(totalOwed.toFixed(2))}</p>
          </div>
          <button
            onClick={() => setAdding((v) => !v)}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-purple-600 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-purple-500"
          >
            <UserPlus className="h-4 w-4" />
            {t('newCustomer')}
          </button>
        </div>
      </div>

      {adding && (
        <div className="mb-4 flex flex-wrap items-end gap-2 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3">
          <div className="min-w-[12rem] flex-1">
            <label className="mb-1 block text-xs font-semibold text-zinc-400">{language === 'ar' ? 'اسم العميل' : 'Customer name'}</label>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              autoFocus
            />
          </div>
          <div className="min-w-[10rem] flex-1">
            <label className="mb-1 block text-xs font-semibold text-zinc-400">{t('customerPhone')}</label>
            <input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              inputMode="tel"
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <button
            onClick={handleAdd}
            disabled={busy || !newName.trim()}
            className="flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {language === 'ar' ? 'حفظ' : 'Save'}
          </button>
        </div>
      )}

      <div className="relative mb-3">
        <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={language === 'ar' ? 'بحث بالاسم أو الموبايل...' : 'Search name or phone...'}
          className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pe-4 ps-10 text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 p-10 text-center">
            <NotebookPen className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
            <p className="text-sm text-zinc-400">
              {language === 'ar' ? 'مفيش حسابات مفتوحة. اضغط "عميل جديد" وابدأ.' : 'No open tabs yet. Add a customer to start.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {visible.map((row) => (
              <button
                key={row.customer.id}
                onClick={() => {
                  setOpenId(row.customer.id);
                  setPayAmount(row.balance > 0 ? row.balance.toFixed(2) : '');
                  setError('');
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-start transition-colors hover:border-purple-500/50 hover:bg-zinc-800/80"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-500/15 text-sm font-bold text-purple-200">
                    {row.customer.name.slice(0, 2)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{row.customer.name}</p>
                    <p className="flex items-center gap-2 text-xs text-zinc-500">
                      {row.customer.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {row.customer.phone}
                        </span>
                      )}
                      {row.lastActivity && <span>{when(row.lastActivity)}</span>}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-end">
                  <p className={`whitespace-nowrap text-base font-extrabold ${row.balance > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                    {money(row.balance.toFixed(2))}
                  </p>
                  <p className="text-xs text-zinc-500">{row.balance > 0 ? t('balance') : language === 'ar' ? 'مسدد' : 'Settled'}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {openTab && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm">
          <div className="glass-panel flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-zinc-700">
            <div className="flex items-start justify-between border-b border-zinc-800 px-5 py-4">
              <div>
                <h3 className="text-lg font-bold text-white">{openTab.customer.name}</h3>
                <p className="text-xs text-zinc-400">
                  {openTab.customer.phone || (language === 'ar' ? 'بدون رقم' : 'No phone')} ·{' '}
                  {language === 'ar' ? 'عليه' : 'owes'}{' '}
                  <span className="font-bold text-amber-400">{money(Math.max(0, openTab.balance).toFixed(2))}</span>
                </p>
              </div>
              <div className="flex items-center gap-1">
                {role === 'admin' && (
                  <button
                    onClick={handleDelete}
                    title={language === 'ar' ? 'مسح العميل' : 'Delete customer'}
                    className="cursor-pointer rounded-lg p-2 text-zinc-500 transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button onClick={() => setOpenId(null)} className="cursor-pointer rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-2 border-b border-zinc-800 bg-zinc-900/40 px-5 py-3">
              <div className="min-w-[8rem] flex-1">
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{language === 'ar' ? 'المبلغ النقدي' : 'Cash payment amount'}</label>
                <input
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  inputMode="decimal"
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="min-w-[10rem] flex-1">
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{language === 'ar' ? 'ملاحظة' : 'Note'}</label>
                <input
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder={language === 'ar' ? 'دفعة' : 'Payment'}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <button
                onClick={handleSettle}
                disabled={busy}
                className="flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Wallet className="h-4 w-4" />
                {t('settle')}
              </button>
            </div>

            {error && <p className="px-5 pt-2 text-xs font-semibold text-rose-400">{error}</p>}

            <div className="flex-1 space-y-2 overflow-y-auto px-5 py-3">
              {openEntries.length === 0 && (
                <p className="py-6 text-center text-sm text-zinc-500">{language === 'ar' ? 'مفيش حركة لسه' : 'No activity yet'}</p>
              )}
              {openEntries.map((entry) => {
                const isCharge = entry.kind === 'charge';
                return (
                  <div key={entry.id} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${isCharge ? 'bg-amber-500/15 text-amber-400' : 'bg-emerald-500/15 text-emerald-400'}`}>
                        {isCharge ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm text-zinc-200">{entry.description}</p>
                        <p className="text-xs text-zinc-500">{when(entry.ts)}</p>
                      </div>
                    </div>
                    <p className={`shrink-0 whitespace-nowrap text-sm font-bold ${isCharge ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {isCharge ? '+' : '−'} {money(entry.amount.toFixed(2))}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
