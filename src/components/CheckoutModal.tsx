import React, { useState, useEffect, useRef } from 'react';
import { usePOS } from '../context/POSContext';
import { useTranslation } from '../context/TranslationContext';
import { Room, Session, DiscountType, PaymentMethod, Receipt } from '../types';
import { useRole } from '../context/RoleContext';
import { SessionService } from '../services/SessionService';
import { Banknote, Check, CreditCard, Wallet, Printer, Receipt as ReceiptIcon, X, Minus, Trash2, NotebookPen, UserPlus } from 'lucide-react';
import { money, currencyLabel } from '../utils/money';
import { PrintArea } from './PrintArea';
import { formatSlipDate } from '../utils/printDate';

interface CheckoutModalProps {
  room: Room;
  onClose: () => void;
}

interface CheckoutContentProps extends CheckoutModalProps {
  session: Session;
}

const CheckoutModalContent: React.FC<CheckoutContentProps> = ({ room, session, onClose }) => {
  const { checkoutSession, removeSessionItem, settings, customers, createCustomer } = usePOS();
  const { t, language } = useTranslation();
  const { role } = useRole();
  const dateLocale = language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
  // Local calculation states
  const [discountVal, setDiscountVal] = useState<number>(() => session?.discountValue || 0);
  const [discountType, setDiscountType] = useState<DiscountType>(() => session?.discountType || 'fixed');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState<string>(() => session?.notes || '');
  // Customer tab (حساب آجل)
  const [customerId, setCustomerId] = useState<string>('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [customerError, setCustomerError] = useState('');
  const tabMissing = paymentMethod === 'tab' && !customerId;
  
  // Real-time calculation outputs
  const [roomCharges, setRoomCharges] = useState(0);
  const [itemCharges, setItemCharges] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  // Cashier discount cap enforcement (server-side equivalent is the same rule)
  const [appliedVal, setAppliedVal] = useState(0);
  const [capFixed, setCapFixed] = useState(Number.POSITIVE_INFINITY);
  const [capPct, setCapPct] = useState(100);
  const [grandTotal, setGrandTotal] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  
  // After-checkout state for printing
  const [finalizedReceipt, setFinalizedReceipt] = useState<Receipt | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingPrint, setPendingPrint] = useState(false);
  const [now, setNow] = useState(Date.now);
  const checkoutLock = useRef(false);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);

  // Recalculate billing values
  useEffect(() => {
    if (!session) return;

    // Cashier cap: clamp both the money cap and the percent cap before anything is shown
    const base = SessionService.calculateCharges({ ...session, discountValue: 0, discountType: 'fixed' as DiscountType }, now);
    const subtotal = base.roomCharges + base.itemCharges;
    const pctCap = SessionService.CASHIER_MAX_DISCOUNT_PERCENT;
    const fixedCap = role === 'admin' ? Number.POSITIVE_INFINITY : subtotal * (pctCap / 100);
    const percentCap = role === 'admin' ? 100 : pctCap;
    const maxVal = discountType === 'percentage' ? percentCap : Math.min(subtotal, fixedCap);
    const clampedVal = Math.max(0, Math.min(discountVal, maxVal));
    setCapFixed(fixedCap);
    setCapPct(percentCap);
    setAppliedVal(clampedVal);
    // Inject local discount overrides temporarily
    const tempSession = {
      ...session,
      discountValue: clampedVal,
      discountType
    };
    const charges = SessionService.calculateCharges(tempSession, now);
    setRoomCharges(charges.roomCharges);
    setItemCharges(charges.itemCharges);
    setDiscountAmount(charges.discountAmount);
    setGrandTotal(charges.grandTotal);
    setElapsedSec(charges.elapsedSeconds);
  }, [session, discountVal, discountType, role, now]);

  const overCap = role !== 'admin' && discountAmount > (roomCharges + itemCharges) * (SessionService.CASHIER_MAX_DISCOUNT_PERCENT / 100) + 0.01;
  const cappedOut = role !== 'admin' && discountVal > appliedVal + 0.001;

  // Auto-print when Print & Checkout was selected
  useEffect(() => {
    if (!finalizedReceipt || !pendingPrint) return;
    const timer = setTimeout(() => window.print(), 350);
    return () => clearTimeout(timer);
  }, [finalizedReceipt, pendingPrint]);

  const handleRemoveItem = async (itemId: string, quantity: number) => {
    try {
      await removeSessionItem(room.id, itemId, quantity);
    } catch (err) {
      console.error(err);
      alert(language === 'ar' ? 'فشل إزالة المنتج!' : 'Failed to remove item!');
    }
  };

  const handleCheckout = async (shouldPrint: boolean) => {
    if (checkoutLock.current || isProcessing || finalizedReceipt) return;
    if (paymentMethod === 'tab' && !customerId) {
      setCustomerError(language === 'ar' ? 'اختار العميل اللي هياخد آجل' : 'Pick the customer for this tab');
      return;
    }
    checkoutLock.current = true;
    setIsProcessing(true);
    try {
      const receipt = await checkoutSession(room.id, appliedVal, discountType, paymentMethod, notes, customerId || undefined);
      if (shouldPrint) {
        setPendingPrint(true);
        setFinalizedReceipt(receipt);
      } else {
        onClose();
      }
    } catch (err) {
      console.error(err);
      const msg = (err as Error).message;
      if (msg === 'DISCOUNT_CAP') {
        alert(language === 'ar' ? 'الحد الأقصى لخصم الكاشير 10%' : 'Cashier discount is limited to 10%.');
      } else if (msg !== 'PERMISSION_DENIED') {
        alert('Checkout failed!');
      }
    } finally {
      checkoutLock.current = false;
      setIsProcessing(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const formatDuration = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (language === 'ar') {
      return `${hrs} س ${mins} د ${secs} ث`;
    }
    return `${hrs}h ${mins}m ${secs}s`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md">
      <div className="glass-panel w-full max-w-2xl max-h-[94vh] overflow-y-auto rounded-2xl border border-zinc-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4 bg-zinc-900/50">
          <div className="flex items-center gap-2">
            <ReceiptIcon className="h-5 w-5 text-purple-400" />
            <h3 className="text-md font-bold text-white">
              {t('checkout')}: {room.name}
            </h3>
          </div>
          {!finalizedReceipt && (
            <button onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Dynamic checkout layout or success printer */}
        {!finalizedReceipt ? (
          <div className="grid grid-cols-1 md:grid-cols-2">
            {/* Left: Summary */}
            <div className="p-6 border-b md:border-b-0 md:border-r border-zinc-800 space-y-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{t('viewDetails')}</h4>
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-400">{t('customerName')}:</span>
                  <span className="text-white font-medium">{session.customerName || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">{t('startTime')}:</span>
                  <span className="text-white font-mono">{new Date(session.startTime).toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">{t('duration')}:</span>
                  <span className="text-white font-mono">{formatDuration(elapsedSec)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-400">{t('hourlyRate')}:</span>
                  <span className="text-white font-mono">{money(session.hourlyRateAtStart.toFixed(2))}/hr</span>
                </div>
              </div>

              {/* Items ordered list */}
              {session.items.length > 0 && (
                <div className="border-t border-zinc-850 pt-3">
                  <h5 className="text-xs font-semibold text-zinc-400 mb-2">{t('items')}</h5>
                  <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                    {session.items.map((item) => (
                      <div key={item.itemId} className="flex items-center justify-between text-xs font-mono gap-2">
                        <span className="text-zinc-400 flex-1 min-w-0 truncate">
                          {quantityBadge(item.quantity)} {language === 'ar' ? item.nameArabic : item.nameEnglish}
                        </span>
                        <span className="text-white shrink-0">{money((item.quantity * item.sellingPrice).toFixed(2))}</span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.itemId, 1)}
                            disabled={isProcessing}
                            className="rounded p-0.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                            title={t('removeItem')}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.itemId, item.quantity)}
                            disabled={isProcessing}
                            className="rounded p-0.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                            title={t('removeItem')}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="border-t border-zinc-850 pt-3">
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{t('notes')}</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="h-16 w-full rounded-lg bg-zinc-950 px-3 py-2 text-xs text-white border border-zinc-850 focus:outline-none focus:ring-1 focus:ring-purple-500 resize-none"
                  placeholder="..."
                />
              </div>
            </div>

            {/* Right: Payments and Totals */}
            <div className="p-6 bg-zinc-900/20 flex flex-col justify-between">
              <div className="space-y-4">
                {/* Discount input */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-400">{t('discount')}</label>
                  {role !== 'admin' && (
                    <p className="mb-1.5 text-[11px] font-semibold text-amber-500">
                      {language === 'ar'
                        ? `الكاشير: أقصى خصم ${SessionService.CASHIER_MAX_DISCOUNT_PERCENT}% من إجمالي الفاتورة`
                        : `Cashier cap: max ${SessionService.CASHIER_MAX_DISCOUNT_PERCENT}% of the bill`}
                    </p>
                  )}
                  <div className="flex rounded-lg overflow-hidden border border-zinc-800 bg-zinc-950 p-1">
                    <input
                      type="number"
                      min="0"
                      value={discountVal || ''}
                      onChange={(e) => {
                        const raw = Math.max(0, parseFloat(e.target.value) || 0);
                        const maxVal = discountType === 'percentage' ? capPct : capFixed;
                        setDiscountVal(Number.isFinite(maxVal) ? Math.min(raw, maxVal) : raw);
                      }}
                      className="w-full bg-transparent px-3 py-1 text-sm font-bold text-white focus:outline-none font-mono"
                      placeholder="0.00"
                    />
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setDiscountType('fixed')}
                        className={`rounded px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          discountType === 'fixed'
                            ? 'bg-zinc-800 text-white'
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        {currencyLabel()}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscountType('percentage')}
                        className={`rounded px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          discountType === 'percentage'
                            ? 'bg-zinc-800 text-white'
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        %
                      </button>
                    </div>
                  </div>
                </div>

                {role !== 'admin' && (
                  <p className={`text-[11px] font-semibold ${overCap ? 'text-red-500' : 'text-zinc-500'}`} data-testid="discount-cap-note">
                    {language === 'ar' ? 'الحد الأقصى لخصم الكاشير 10%' : 'Cashier discount limit: 10%'}
                  </p>
                )}

                {/* Payment Methods */}
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-400">{t('paymentMethod')}</label>
                  <div className="grid grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('cash')}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 cursor-pointer ${
                        paymentMethod === 'cash'
                          ? 'border-purple-500 bg-purple-500/10 text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <Banknote className="h-5 w-5" />
                      <span className="text-xs font-bold">{t('cash')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 cursor-pointer ${
                        paymentMethod === 'card'
                          ? 'border-purple-500 bg-purple-500/10 text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <CreditCard className="h-5 w-5" />
                      <span className="text-xs font-bold">{t('card')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('wallet')}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 cursor-pointer ${
                        paymentMethod === 'wallet'
                          ? 'border-purple-500 bg-purple-500/10 text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <Wallet className="h-5 w-5" />
                      <span className="text-xs font-bold">{t('wallet')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('tab')}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 cursor-pointer ${
                        paymentMethod === 'tab'
                          ? 'border-amber-500 bg-amber-500/10 text-white'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700'
                      }`}
                    >
                      <NotebookPen className="h-5 w-5" />
                      <span className="text-xs font-bold">{t('tab')}</span>
                    </button>
                  </div>
                </div>

                {/* Customer picker, only for a tab */}
                {paymentMethod === 'tab' && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
                    <label className="block text-xs font-semibold text-amber-200/90">
                      {language === 'ar' ? 'على حساب مين؟' : 'Whose tab?'}
                    </label>
                    <select
                      value={customerId}
                      onChange={(e) => { setCustomerId(e.target.value); setCustomerError(''); }}
                      className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="">{language === 'ar' ? 'اختار عميل...' : 'Pick a customer...'}</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>
                      ))}
                    </select>
                    {addingCustomer ? (
                      <div className="flex gap-2">
                        <input
                          value={newCustomerName}
                          onChange={(e) => setNewCustomerName(e.target.value)}
                          placeholder={language === 'ar' ? 'اسم العميل الجديد' : 'New customer name'}
                          className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!newCustomerName.trim()) return;
                            const created = await createCustomer(newCustomerName);
                            setCustomerId(created.id);
                            setNewCustomerName('');
                            setAddingCustomer(false);
                            setCustomerError('');
                          }}
                          className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-500 cursor-pointer"
                        >
                          {language === 'ar' ? 'حفظ' : 'Save'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAddingCustomer(true)}
                        className="flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {t('newCustomer')}
                      </button>
                    )}
                    {customerError && <p className="text-xs font-semibold text-rose-400">{customerError}</p>}
                    <p className="text-xs text-zinc-400">
                      {language === 'ar' ? 'المبلغ هيتسجل على حسابه، مش في الدرج.' : 'The bill goes on his account, not the drawer.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Billing totals panel */}
              <div className="mt-6 border-t border-zinc-800 pt-4 space-y-2">
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>{t('roomCharges')}:</span>
                  <span className="font-mono">{money(roomCharges.toFixed(2))}</span>
                </div>
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>{t('itemCharges')}:</span>
                  <span className="font-mono">{money(itemCharges.toFixed(2))}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-xs text-rose-400">
                    <span>{t('discount')}:</span>
                    <span className="font-mono">{'-' + money(discountAmount.toFixed(2))}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-zinc-800 pt-2 text-md font-extrabold text-white">
                  <span>{t('grandTotal')}:</span>
                  <span className="text-xl text-purple-400 font-mono">{money(grandTotal.toFixed(2))}</span>
                </div>

                {/* Finalize checkout actions */}
                <div className="mt-4 grid grid-cols-1 gap-2">
                  <button
                    onClick={() => handleCheckout(true)}
                    disabled={isProcessing || overCap || tabMissing}
                    className="w-full rounded-xl bg-purple-600 hover:bg-purple-500 text-white py-3 text-xs font-bold transition-all shadow-lg shadow-purple-600/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <Printer className="h-4 w-4" />
                    <span>{t('printAndCheckout')}</span>
                  </button>
                  <button
                    onClick={() => handleCheckout(false)}
                    disabled={isProcessing || overCap || tabMissing}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white py-3 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {t('checkoutWithoutPrinting')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Checkout finished success panel & print helper */
          <div className="p-6 text-center space-y-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400">
              <Check className="h-7 w-7" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white">
                {t('checkoutSuccess')}
              </h4>
              <p className="text-xs text-zinc-400 mt-1">
                {language === 'ar' 
                  ? `رقم الفاتورة: ${finalizedReceipt.receiptNumber}` 
                  : `Receipt Reference: ${finalizedReceipt.receiptNumber}`}
              </p>
            </div>

            {/* Print layout selector preview */}
            <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 max-w-sm mx-auto text-left space-y-2 no-print font-mono text-xs">
              <div className="text-center font-bold text-white border-b border-zinc-850 pb-2">
                {settings?.businessName || 'LoungeLink POS'}
              </div>
              <div className="flex justify-between">
                <span>RECEIPT:</span>
                <span>{finalizedReceipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>ROOM:</span>
                <span>{finalizedReceipt.roomName}</span>
              </div>
              <div className="flex justify-between">
                <span>TOTAL:</span>
                <span className="text-emerald-400 font-bold">{money(finalizedReceipt.total.toFixed(2))}</span>
              </div>
            </div>

            <div className="flex justify-center gap-3 no-print pt-4 border-t border-zinc-850">
              <button
                onClick={handlePrint}
                className="rounded-xl bg-purple-600 hover:bg-purple-500 text-white px-6 py-3 text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>{t('printReceipt')}</span>
              </button>
              <button
                onClick={onClose}
                className="rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300 hover:text-white px-6 py-3 text-xs font-bold cursor-pointer"
              >
                {t('finishAndClose')}
              </button>
            </div>

            {/* Print Only layout template injected in DOM for physical printers */}
            <PrintArea id="receipt-print-area" dir="ltr">
              <div className="text-center space-y-1">
                <h3 className="text-sm font-bold">{settings.businessName}</h3>
                <p className="text-xs">PlayStation POS System</p>
                <p className="text-xs">{formatSlipDate(finalizedReceipt.timestamp)}</p>
              </div>

              <div className="border-t border-dashed border-black pt-2 space-y-1">
                <div className="flex justify-between">
                  <span>Receipt #:</span>
                  <span>{finalizedReceipt.receiptNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>Room:</span>
                  <span>{finalizedReceipt.roomName}</span>
                </div>
                {finalizedReceipt.customerName && (
                  <div className="flex justify-between">
                    <span>Customer:</span>
                    <span>{finalizedReceipt.customerName}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Duration:</span>
                  <span>{formatDuration(finalizedReceipt.duration)}</span>
                </div>
              </div>

              {/* Items listing */}
              {finalizedReceipt.items.length > 0 && (
                <div className="border-t border-dashed border-black pt-2">
                  <p className="font-bold mb-1">Items</p>
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-dashed border-black text-xs">
                        <th>Item</th>
                        <th className="text-center">Qty</th>
                        <th className="text-right">Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {finalizedReceipt.items.map(item => (
                        <tr key={item.itemId}>
                          <td>{language === 'ar' ? item.nameArabic : item.nameEnglish}</td>
                          <td className="text-center">{item.quantity}</td>
                          <td className="text-right">{money((item.quantity * item.sellingPrice).toFixed(2))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Billing Breakdown */}
              <div className="border-t border-dashed border-black pt-2 space-y-1">
                <div className="flex justify-between">
                  <span>Room Charges:</span>
                  <span>{money(finalizedReceipt.roomCharges.toFixed(2))}</span>
                </div>
                <div className="flex justify-between">
                  <span>Item Charges:</span>
                  <span>{money(finalizedReceipt.itemCharges.toFixed(2))}</span>
                </div>
                {finalizedReceipt.discountAmount > 0 && (
                  <div className="flex justify-between font-bold">
                    <span>Discount:</span>
                    <span>{'-' + money(finalizedReceipt.discountAmount.toFixed(2))}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold border-t border-dashed border-black pt-1">
                  <span>Total Due:</span>
                  <span>{money(finalizedReceipt.total.toFixed(2))}</span>
                </div>
                <div className="flex justify-between">
                  <span>Payment Method:</span>
                  <span className="uppercase">{finalizedReceipt.paymentMethod === 'tab' ? t('tab') : finalizedReceipt.paymentMethod}</span>
                </div>
              </div>

              {/* Footer */}
              <div className="border-t border-dashed border-black pt-4 text-center text-xs space-y-1">
                <p>{settings.receiptFooter}</p>
                <p>LoungeLink POS</p>
              </div>
            </PrintArea>
          </div>
        )}

      </div>
    </div>
  );
};

// Helper badge
const quantityBadge = (qty: number) => (
  <span className="rounded bg-purple-500/10 border border-purple-500/25 px-1 py-0.2 mx-1 text-xs text-purple-400 font-bold">
    {qty}x
  </span>
);

// The session leaves the active list once the receipt is saved, so keep the last one
// while the receipt is on screen. Hooks all live in the content component above.
export const CheckoutModal: React.FC<CheckoutModalProps> = ({ room, onClose }) => {
  const { activeSessions } = usePOS();
  const live = activeSessions[room.id];
  const lastSession = useRef<Session | undefined>(live);
  if (live) lastSession.current = live;
  const session = live ?? lastSession.current;
  if (!session) return null;
  return <CheckoutModalContent room={room} session={session} onClose={onClose} />;
};
