import { useRef,useState } from 'react';
import { usePOS } from '../context/POSContext';
import { useTranslation } from '../context/TranslationContext';
import { money } from '../utils/money';
import { PrintArea } from './PrintArea';
import type {Receipt} from '../types';
import type {CounterPayment} from '../services/CounterSaleService';

export function CounterSalesView(){
  const {inventory,currentShift,counterSale,settings}=usePOS();
  const {language}=useTranslation(),ar=language==='ar';
  const [cart,setCart]=useState<Record<string,{quantity:number;unitPrice:number}>>({});
  const [query,setQuery]=useState(''),[payment,setPayment]=useState<CounterPayment>('cash');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[receipt,setReceipt]=useState<Receipt|null>(null);
  const lock=useRef(false),ref=useRef(crypto.randomUUID());
  const lines=Object.entries(cart).map(([itemId,line])=>({itemId,...line}));
  const total=lines.reduce((sum,l)=>sum+l.quantity*l.unitPrice,0);
  const products=inventory.filter(i=>[i.nameEnglish,i.nameArabic].join(' ').toLowerCase().includes(query.toLowerCase()));
  function change(id:string,delta:number){
    if(lock.current)return;
    const item=inventory.find(i=>i.id===id);if(!item)return;
    setCart(prev=>{const q=(prev[id]?.quantity??0)+delta;if(q>item.stockQuantity)return prev;const next={...prev};if(q<=0)delete next[id];else next[id]={quantity:q,unitPrice:item.sellingPrice};return next;});setError('');setReceipt(null);
  }
  async function complete(){
    if(lock.current||!lines.length||!currentShift?.isOpen)return;
    lock.current=true;setBusy(true);setError('');
    try{const saved=await counterSale(ref.current,lines,payment);setReceipt(saved);setCart({});ref.current=crypto.randomUUID();}
    catch(e){setError((e as Error).message);}finally{setBusy(false);lock.current=false;}
  }
  return <div className="h-full overflow-y-auto p-3 sm:p-6 space-y-4">
    <header><h1 className="text-xl font-extrabold text-white">{ar?'بيع مباشر':'Counter sales'}</h1><p className="text-sm text-zinc-400">{ar?'بيع المشروبات والوجبات دون جلسة لعب.':'Sell drinks and snacks without opening a gaming session.'}</p></header>
    {!currentShift?.isOpen&&<p role="status" className="rounded-xl border border-amber-600/30 bg-amber-500/10 p-3 text-sm text-amber-300">{ar?'افتح وردية أولاً':'Open a shift first.'}</p>}
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
      <section><input aria-label={ar?'بحث المنتجات':'Search products'} placeholder={ar?'بحث المنتجات':'Search products'} value={query} onChange={e=>setQuery(e.target.value)} className="mb-3 w-full rounded-xl border border-zinc-700 bg-zinc-900 p-3 text-sm text-white"/>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{products.map(i=><button type="button" key={i.id} data-testid="counter-product" disabled={busy||i.stockQuantity<=(cart[i.id]?.quantity??0)} onClick={()=>change(i.id,1)} className="rounded-xl border border-zinc-700 bg-zinc-900 p-4 text-start disabled:opacity-45 hover:border-purple-500"><strong className="block text-sm text-white">{ar?i.nameArabic||i.nameEnglish:i.nameEnglish||i.nameArabic}</strong><span className="mt-2 block text-lg font-bold text-purple-300">{money(i.sellingPrice)}</span><span className="text-xs text-zinc-400">{ar?'المخزون':'Stock'}: {i.stockQuantity}</span></button>)}</div></section>
      <section className="h-fit rounded-xl border border-zinc-700 bg-zinc-900 p-4 space-y-4">
        <h2 className="font-bold text-white">{ar?'الفاتورة':'Current sale'}</h2>
        {!lines.length&&<p className="text-sm text-zinc-400">{ar?'اختر منتجاً':'Select a product to begin.'}</p>}
        {lines.map(l=>{const item=inventory.find(i=>i.id===l.itemId);return <div key={l.itemId} className="border-b border-zinc-700 pb-3"><div className="flex justify-between gap-2 text-sm text-white"><span>{ar?item?.nameArabic||item?.nameEnglish:item?.nameEnglish||item?.nameArabic}</span><strong>{money(l.quantity*l.unitPrice)}</strong></div><div className="mt-2 flex items-center gap-3 text-white"><button disabled={busy} aria-label={ar?'تقليل الكمية':'Decrease quantity'} onClick={()=>change(l.itemId,-1)} className="rounded bg-zinc-800 px-3 py-2">−</button>{l.quantity}<button disabled={busy||(item?.stockQuantity??0)<=l.quantity} aria-label={ar?'زيادة الكمية':'Increase quantity'} onClick={()=>change(l.itemId,1)} className="rounded bg-zinc-800 px-3 py-2">+</button></div></div>})}
        <label className="block text-sm text-zinc-300">{ar?'طريقة الدفع':'Payment method'}<select disabled={busy} value={payment} onChange={e=>setPayment(e.target.value as CounterPayment)} className="mt-1 w-full rounded-lg bg-zinc-950 border border-zinc-700 p-3 text-white"><option value="cash">{ar?'نقدي':'Cash'}</option><option value="card">{ar?'بطاقة':'Card'}</option><option value="wallet">{ar?'محفظة':'Wallet'}</option></select></label>
        <div className="flex justify-between text-white font-bold"><span>{ar?'الإجمالي':'Total'}</span><span>{money(total.toFixed(2))}</span></div>
        {error&&<p role="alert" className="text-sm text-rose-400">{error}</p>}
        <button data-testid="counter-complete" disabled={busy||!lines.length||!currentShift?.isOpen} onClick={complete} className="w-full rounded-lg bg-purple-600 px-4 py-3 font-bold text-white disabled:opacity-40">{busy?(ar?'جاري الحفظ':'Saving…'):(ar?'تأكيد البيع':'Complete sale')}</button>
        {receipt&&<div data-testid="counter-success" role="status" className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3 text-emerald-300"><p>{ar?'تم البيع':'Sale completed'} · {receipt.receiptNumber}</p><button onClick={()=>window.print()} className="mt-2 rounded bg-zinc-800 px-3 py-2 text-white">{ar?'طباعة':'Print receipt'}</button><PrintArea id="counter-receipt"><div className="text-black text-xs p-2"><h2 className="font-bold">{settings.businessName}</h2><p>{receipt.receiptNumber}</p>{receipt.items.map(i=><p key={i.itemId}>{ar?i.nameArabic:i.nameEnglish} × {i.quantity} — {money(i.quantity*i.sellingPrice)}</p>)}<strong>{ar?'الإجمالي':'Total'}: {money(receipt.total)}</strong><p>{receipt.paymentMethod}</p></div></PrintArea></div>}
      </section>
    </div>
  </div>
}
