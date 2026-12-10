import React, { useState, useEffect } from 'react';
import { usePOS } from '../context/POSContext';
import { useTranslation } from '../context/TranslationContext';
import { useRole } from '../context/RoleContext';
import { Room, RoomCategory, RoomStatus, Session, ItemCategory } from '../types';
import { SessionService } from '../services/SessionService';
import { CheckoutModal } from './CheckoutModal';
import { ProductIcon } from './ProductIcon';
import { ErrorBoundary } from './ErrorBoundary';
import { 
  Gamepad2, Monitor, Crown, Sofa, Tv, 
  Play, Pause, Plus, ShieldAlert, 
  Clock, Package, PlusCircle, CheckCircle, 
  Settings, X, AlertCircle, Search,
  Minus
} from 'lucide-react';
import { money } from '../utils/money';

export const RoomsView: React.FC = () => {
  const { 
    rooms, inventory, activeSessions, currentShift,
    startSession, pauseSession, resumeSession, extendSession, 
    addSessionItem, removeSessionItem, updateRoomConfig, addRoom, deleteRoom 
  } = usePOS();
  const { t, language } = useTranslation();
  const { canChangePricing, canChangeSettings } = useRole();

  // Unified dynamic clock for synchronized timer renders
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Modal triggers
  const [selectedRoomForStart, setSelectedRoomForStart] = useState<Room | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [sessionType, setSessionType] = useState<'open' | 'limit'>('open');
  const [limitMinutesVal, setLimitMinutesVal] = useState<number>(60);
  const [playMode,setPlayMode] = useState<'single'|'multi'>('single');
  const [starting,setStarting] = useState(false);
  const [startError,setStartError] = useState('');
  
  const [selectedRoomForCheckout, setSelectedRoomForCheckout] = useState<Room | null>(null);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [addItemRoomId, setAddItemRoomId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [pulseId, setPulseId] = useState<string | null>(null);
  const [isNewRoom, setIsNewRoom] = useState(false);
  const [roomError, setRoomError] = useState('');

  const openAddRoom = () => {
    const last = rooms[rooms.length - 1];
    setRoomError('');
    setIsNewRoom(true);
    setEditingRoom({
      id: `room-${Date.now()}`,
      name: `${language === 'ar' ? 'غرفة' : 'Room'} ${rooms.length + 1}`,
      category: last?.category || 'PS5',
      hourlyRate: last?.hourlyRate ?? 10,
      icon: last?.icon || 'Gamepad',
      status: 'Available',
      color: last?.color || '#22c55e'
    });
  };

  const closeRoomPanel = () => {
    setEditingRoom(null);
    setIsNewRoom(false);
    setRoomError('');
  };

  const handleStartSessionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoomForStart || starting) return;
    setStarting(true);setStartError('');
    try { await startSession(
      selectedRoomForStart.id, 
      customerName, 
      sessionType === 'limit' ? limitMinutesVal : undefined, playMode
    ); } catch(error) {setStartError((error as Error).message);return;} finally {setStarting(false);}
    
    // Clear forms
    setSelectedRoomForStart(null);
    setCustomerName('');
    setSessionType('open');
    setLimitMinutesVal(60);setPlayMode('single');
  };

  const getRoomIcon = (iconName: string) => {
    switch (iconName) {
      case 'Gamepad': return Gamepad2;
      case 'Monitor': return Monitor;
      case 'Crown': return Crown;
      case 'Sofa': return Sofa;
      case 'Tv': return Tv;
      default: return Gamepad2;
    }
  };

  const formatElapsedTime = (session: Session, currentTime: number) => {
    const charges = SessionService.calculateCharges(session, currentTime);
    const totalSec = charges.elapsedSeconds;
    
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    
    // Format: 00:00:00
    const pad = (num: number) => String(num).padStart(2, '0');
    
    let timeString = `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    
    if (session.limitMinutes && session.limitMinutes > 0) {
      const limitSec = session.limitMinutes * 60;
      const progress = Math.min(100, (totalSec / limitSec) * 100);
      const isOver = totalSec >= limitSec;
      return { timeString, progress, isOver };
    }
    
    return { timeString, progress: 0, isOver: false };
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-6 h-full overflow-y-auto">
      
      {/* Main Grid Section */}
      <div className="flex-1">
        
        {/* Active Shift Guard Banner */}
        {!currentShift?.isOpen && (
          <div className="mb-6 rounded-xl bg-amber-500/10 border border-amber-500/20 p-4 flex items-center gap-3 text-amber-400">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <div className="text-xs">
              <span className="font-bold">{t('warning') || 'Warning'}: </span>
              {language === 'ar' 
                ? 'الرجاء فتح وردية جديدة من شريط التنقل العلوي قبل بدء جلسات اللعب!' 
                : 'Please open a new shift from the top bar before initiating gameplay sessions!'}
            </div>
          </div>
        )}

        {canChangeSettings && (
          <div className="mb-4 flex justify-end">
            <button
              onClick={openAddRoom}
              data-testid="add-room"
              className="flex items-center gap-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{t('addRoom')}</span>
            </button>
          </div>
        )}

        {/* First-run guidance: a brand new install has no rooms at all */}
        {rooms.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/40 p-8 text-center">
            <Monitor className="mx-auto mb-3 h-10 w-10 text-zinc-600" />
            <h3 className="mb-1.5 text-base font-bold text-white">
              {language === 'ar' ? 'لسه مفيش غرف متسجلة' : 'No rooms set up yet'}
            </h3>
            <p className="mx-auto max-w-md text-xs leading-relaxed text-zinc-400">
              {language === 'ar'
                ? 'ابدأ بإضافة غرفة لكل جهاز عندك (بلايستيشن، بلياردو، كافيه)، وحدد سعر الساعة لكل غرفة. بعد كده الكاشير يقدر يبدأ جلسة بضغطة واحدة.'
                : 'Start by adding one room per station (PlayStation, billiards, cafe) and set the hourly rate for each. After that a cashier can start a session in one tap.'}
            </p>
            {canChangeSettings && (
              <button
                onClick={openAddRoom}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{language === 'ar' ? 'إضافة أول غرفة' : 'Add the first room'}</span>
              </button>
            )}
            {!canChangeSettings && (
              <p className="mt-3 text-[11px] text-amber-500">
                {language === 'ar' ? 'الإضافة متاحة للمدير فقط. اطلب من المدير يضيف الغرف.' : 'Only the manager can add rooms. Ask the manager to set them up.'}
              </p>
            )}
          </div>
        )}

        {/* Room Card Grid */}
        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 2xl:grid-cols-4">
          {rooms.map(room => {
            const IconComponent = getRoomIcon(room.icon);
            const session = activeSessions[room.id];
            const isMaintenance = room.status === 'Maintenance';
            const isActive = room.status === 'Active';
            const isPaused = room.status === 'Paused';

            // Resolve status-specific glow borders
            let statusBorderColor = 'border-zinc-800';
            if (isMaintenance) statusBorderColor = 'border-yellow-500/50 shadow-lg shadow-yellow-500/5';
            else if (isActive) statusBorderColor = 'border-blue-500/50 shadow-lg shadow-blue-500/5';
            else if (isPaused) statusBorderColor = 'border-orange-500/50 shadow-lg shadow-orange-500/5';
            else if (room.status === 'Available') statusBorderColor = 'border-emerald-500/30';

            // Resolve dynamic timer details
            const elapsed = session ? formatElapsedTime(session, now) : null;
            const charges = session ? SessionService.calculateCharges(session, now) : null;

            return (
              <div 
                key={room.id}
                className={`glass-panel rounded-2xl border p-5 flex flex-col justify-between transition-all duration-250 hover:border-zinc-700 ${statusBorderColor}`}
              >
                
                {/* Top Card Panel */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div 
                        className="rounded-xl p-2.5 text-white shadow-inner"
                        style={{ backgroundColor: room.color || '#3f3f46' }}
                      >
                        <IconComponent className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white leading-tight">{room.name}</h4>
                        <span className="text-xs text-zinc-400 font-medium tracking-wider">
                          {t(room.category)} • {money(session?.hourlyRateAtStart??room.hourlyRate)}{language === 'ar' ? ' / ساعة' : '/hr'}{session?.playMode==='multi'?' · '+(language==='ar'?'جماعي':'Multi'):''}
                        </span>
                      </div>
                    </div>

                    {/* Room status badge */}
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      isMaintenance ? 'bg-yellow-500/10 text-yellow-400' :
                      isActive ? 'bg-blue-500/10 text-blue-400' :
                      isPaused ? 'bg-orange-500/10 text-orange-400' :
                      'bg-emerald-500/10 text-emerald-400'
                    }`}>
                      {t(room.status)}
                    </span>
                  </div>

                  {/* Timer & Progress for Active/Paused Sessions */}
                  {session && elapsed && charges && (
                    <div className="rounded-xl bg-zinc-950 p-4 border border-zinc-900 mb-4 space-y-3 font-mono">
                      
                      {/* Timer Display */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-zinc-400 text-xs">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{session.customerName || (language === 'ar' ? 'زائر' : 'Walk-in')}</span>
                        </div>
                        <span className={`text-md font-extrabold ${elapsed.isOver ? 'text-rose-500 animate-pulse' : 'text-white'}`}>
                          {elapsed.timeString}
                        </span>
                      </div>

                      {/* Limit Progress bar */}
                      {session.limitMinutes && (
                        <div className="space-y-1">
                          <div className="h-1.5 w-full rounded-full bg-zinc-900 overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all duration-1000 ${elapsed.isOver ? 'bg-rose-500' : 'bg-purple-600'}`}
                              style={{ width: `${elapsed.progress}%` }}
                            ></div>
                          </div>
                          <div className="flex justify-between text-xs text-zinc-500">
                            <span>{language === 'ar' ? `الحد: ${session.limitMinutes} دقيقة` : `Limit: ${session.limitMinutes} min`}</span>
                            <span>{Math.round(elapsed.progress)}%</span>
                          </div>
                        </div>
                      )}

                      {/* Live Charges Row */}
                      <div className="flex justify-between text-xs pt-1 border-t border-zinc-900">
                        <span className="text-zinc-400">{t('grandTotal')}:</span>
                        <span className="whitespace-nowrap text-purple-400 font-extrabold">{money(charges.grandTotal.toFixed(2))}</span>
                      </div>
                    </div>
                  )}

                  {/* Maintenance mode indicator */}
                  {isMaintenance && (
                    <div className="rounded-xl bg-yellow-500/5 p-4 border border-yellow-500/10 mb-4 flex items-center gap-2.5 text-yellow-500/90">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      <span className="text-xs font-semibold">
                        {language === 'ar' ? 'الغرفة قيد الصيانة الطارئة' : 'Room Locked for Maintenance'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Actions & Favorite Items */}
                <div className="space-y-4">
                  
                  {/* Quick Add Button Row */}
                  {isActive && (
                    <div className="border-t border-zinc-850 pt-3">
                      <button
                        onClick={() => setAddItemRoomId(room.id)}
                        className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 font-semibold p-2 border border-zinc-850 cursor-pointer"
                      >
                        <PlusCircle className="h-4 w-4" />
                        {session && session.items.length > 0 ? t('manageItems') : t('addItem')}
                      </button>
                      {session && session.items.length > 0 && (
                        <div className="mt-2 space-y-1 max-h-20 overflow-y-auto">
                          {session.items.map(item => (
                            <div key={item.itemId} className="flex items-center justify-between text-xs font-mono text-zinc-500 px-1">
                              <span className="truncate flex-1">
                                {item.quantity}{language === 'ar' ? '×' : 'x'} {language === 'ar' ? item.nameArabic : item.nameEnglish}
                              </span>
                              <span className="ml-2 shrink-0 text-zinc-400">{money((item.quantity * item.sellingPrice).toFixed(2))}</span>
                              <button
                                type="button"
                                onClick={() => removeSessionItem(room.id, item.itemId, 1)}
                                className="ml-1 p-0.5 text-zinc-600 hover:text-rose-400 cursor-pointer shrink-0"
                                title={t('removeItem')}
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Room status action panel */}
                  <div className="flex flex-wrap items-center gap-2">
                    
                    {/* START SESSION */}
                    {room.status === 'Available' && (
                      <button
                        onClick={() => {if(currentShift?.isOpen){setPlayMode('single');setStartError('');setSelectedRoomForStart(room);}}}
                        disabled={!currentShift?.isOpen}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Play className="h-4 w-4" />
                        <span>{t('startSession')}</span>
                      </button>
                    )}

                    {/* ACTIVE ACTIONS */}
                    {isActive && (
                      <div className="w-full min-w-0 space-y-1.5">
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => pauseSession(room.id)}
                            className="min-w-0 flex-1 flex items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-orange-600/10 border border-orange-500/20 hover:bg-orange-600/20 text-orange-400 font-bold py-2 text-xs transition-all cursor-pointer"
                          >
                            <Pause className="h-3.5 w-3.5" />
                            <span>{t('pauseSession')}</span>
                          </button>
                          {session?.limitMinutes ? (
                            <button
                              onClick={() => extendSession(room.id, 30)}
                              title={language === 'ar' ? 'زوّد ٣٠ دقيقة' : 'Extend 30 minutes'}
                              className="shrink-0 flex items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-sky-500/25 bg-sky-500/10 px-2.5 py-2 text-xs font-bold text-sky-300 transition-all hover:bg-sky-500/20 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>30</span>
                            </button>
                          ) : null}
                          <button
                            onClick={() => setSelectedRoomForCheckout(room)}
                            className="min-w-0 flex-1 flex items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold py-2 text-xs transition-all cursor-pointer"
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                            <span>{t('endSession')}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* PAUSED ACTIONS */}
                    {isPaused && (
                      <div className="flex w-full flex-wrap gap-2">
                        <button
                          onClick={() => resumeSession(room.id)}
                          className="min-w-0 flex-1 flex items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 text-xs transition-all cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>{t('resumeSession')}</span>
                        </button>
                        <button
                          onClick={() => setSelectedRoomForCheckout(room)}
                          className="flex-1 flex items-center justify-center gap-1 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold py-2 text-xs transition-all cursor-pointer"
                        >
                          <CheckCircle className="h-3.5 w-3.5" />
                          <span>{t('endSession')}</span>
                        </button>
                      </div>
                    )}

                    {/* MAINTENANCE ACTIONS */}
                    {isMaintenance && (
                      <button
                        onClick={async () => {
                          const updated = { ...room, status: 'Available' as RoomStatus };
                          await updateRoomConfig(updated);
                        }}
                        className="w-full rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 font-bold py-2.5 text-xs transition-colors cursor-pointer"
                      >
                        {t('unlockMaintenance')}
                      </button>
                    )}

                    {/* Room settings panel trigger */}
                    <button
                      onClick={() => setEditingRoom(room)}
                      className="shrink-0 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white p-2.5 transition-colors cursor-pointer"
                      title={t('renameRoom')}
                    >
                      <Settings className="h-4 w-4" />
                    </button>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      </div>

      {/* Start Session Input Form Dialog */}
      {selectedRoomForStart && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <form 
            onSubmit={handleStartSessionSubmit}
            className="glass-panel w-96 max-w-[calc(100vw-24px)] max-h-[92vh] overflow-y-auto rounded-2xl border border-zinc-700 p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex justify-between items-center pb-2 border-b border-zinc-850">
              <h3 className="text-md font-bold text-white">{t('startSession')}: {selectedRoomForStart.name}</h3>
              <button type="button" onClick={() => setSelectedRoomForStart(null)} className="text-zinc-500 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Customer input */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">{t('customerName')} ({t('optional')})</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Joe Doe"
                className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-sm text-white border border-zinc-850 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            {selectedRoomForStart.multiplayerRate !== undefined && <div><label className="mb-2 block text-xs font-semibold text-zinc-400">{language==='ar'?'نوع اللعب':'Play mode'}</label><div className="grid grid-cols-2 gap-2">{(['single','multi'] as const).map(mode=><button key={mode} type="button" aria-pressed={playMode===mode} onClick={()=>setPlayMode(mode)} className={'rounded-lg border p-3 text-xs '+(playMode===mode?'border-purple-500 bg-purple-500/20 text-white':'border-zinc-700 text-zinc-300')}><span>{mode==='single'?(language==='ar'?'فردي':'Single'):(language==='ar'?'جماعي':'Multiplayer')}</span><br/>{money(mode==='single'?selectedRoomForStart.hourlyRate:selectedRoomForStart.multiplayerRate!)} / {language==='ar'?'ساعة':'hr'}</button>)}</div></div>}
            {/* Type selector */}
            <div>
              <label className="mb-2 block text-xs font-semibold text-zinc-400">{t('sessionType')}</label>
              <div className="grid grid-cols-2 gap-2 bg-zinc-950 p-1 rounded-lg border border-zinc-850">
                <button
                  type="button"
                  onClick={() => setSessionType('open')}
                  className={`rounded py-1.5 text-xs font-semibold cursor-pointer ${sessionType === 'open' ? 'bg-zinc-800 text-white' : 'text-zinc-500'}`}
                >
                  {t('openTime')}
                </button>
                <button
                  type="button"
                  onClick={() => setSessionType('limit')}
                  className={`rounded py-1.5 text-xs font-semibold cursor-pointer ${sessionType === 'limit' ? 'bg-zinc-800 text-white' : 'text-zinc-500'}`}
                >
                  {t('limitedTime')}
                </button>
              </div>
            </div>

            {/* Time selection input for limit session */}
            {sessionType === 'limit' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{t('limitInMinutes')}</label>
                <input
                  type="number"
                  min="5"
                  value={limitMinutesVal}
                  onChange={(e) => setLimitMinutesVal(parseInt(e.target.value) || 1)}
                  className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-sm text-white border border-zinc-850 font-mono focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
                <div className="grid grid-cols-4 gap-1 mt-1.5">
                  {[30, 60, 120, 180].map(mins => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setLimitMinutesVal(mins)}
                      className="rounded bg-zinc-900 hover:bg-zinc-850 text-xs text-zinc-400 py-1 border border-zinc-850 cursor-pointer"
                    >
                      {language === 'ar' ? `${mins} دقيقة` : `${mins} min`}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sessionType==='limit' && <p className="text-xs text-zinc-400">{language==='ar'?'السعر للمدة المحجوزة بالكامل، بما في ذلك الخروج المبكر.':'The full booked duration is charged, including early checkout.'}</p>}
            {startError && <p role="alert" className="text-xs text-rose-400">{startError}</p>}
            <div className="flex justify-end gap-2 pt-4 border-t border-zinc-850">
              <button
                type="button"
                onClick={() => setSelectedRoomForStart(null)}
                className="rounded-lg px-4 py-2 text-xs font-semibold text-zinc-400 hover:bg-zinc-900 transition-colors"
              >
                {t('cancel')}
              </button>
              <button
                type="submit" disabled={starting}
                className="rounded-lg bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {t('startSession')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Room detail Configuration side panel Drawer */}
      {editingRoom && (
        <div className="fixed inset-y-0 right-0 z-50 w-96 max-w-full overflow-y-auto bg-zinc-950 border-l border-zinc-800 shadow-2xl p-6 flex flex-col justify-between animate-in slide-in-from-right duration-250">
          <div className="space-y-6">
            <div className="flex justify-between items-center pb-3 border-b border-zinc-900">
              <h3 className="text-md font-bold text-white">{isNewRoom ? t('addRoom') : `${t('renameRoom')}: ${editingRoom.name}`}</h3>
              <button onClick={closeRoomPanel} className="text-zinc-500 hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Name */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{t('roomName')}</label>
                <input
                  type="text"
                  value={editingRoom.name}
                  disabled={!canChangeSettings}
                  onChange={(e) => setEditingRoom({ ...editingRoom, name: e.target.value })}
                  className="w-full rounded-lg bg-zinc-900 px-3.5 py-2 text-sm text-white border border-zinc-850 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              {/* Hourly Rate */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{t('hourlyRate')}</label>
                <input
                  type="number"
                  step="0.01"
                  disabled={!canChangePricing}
                  value={editingRoom.hourlyRate}
                  onChange={(e) => setEditingRoom({ ...editingRoom, hourlyRate: parseFloat(e.target.value) || 0 })}
                  className="w-full rounded-lg bg-zinc-900 px-3.5 py-2 text-sm text-white border border-zinc-850 disabled:opacity-50 font-mono focus:outline-none"
                />
                {!canChangePricing && <p className="text-xs text-amber-500 mt-1">{t('permissionError')}</p>}
              </div>

              <div><label className="mb-1 block text-xs font-semibold text-zinc-400">{language==='ar'?'سعر اللعب الجماعي / ساعة (اختياري)':'Multiplayer hourly rate (optional)'}</label><input type="number" min="0" step="0.01" disabled={!canChangePricing} value={editingRoom.multiplayerRate??''} onChange={e=>setEditingRoom({...editingRoom,multiplayerRate:e.target.value===''?undefined:Number(e.target.value)})} className="w-full rounded-lg bg-zinc-900 px-3.5 py-2 text-sm text-white border border-zinc-850 disabled:opacity-50"/></div>
              {/* Category */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-400">{t('roomCategory')}</label>
                <select
                  value={editingRoom.category}
                  disabled={!canChangeSettings}
                  onChange={(e) => setEditingRoom({ ...editingRoom, category: e.target.value as RoomCategory })}
                  className="w-full rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white border border-zinc-850 focus:outline-none"
                >
                  <option value="PS5">PS5</option>
                  <option value="PS4">PS4</option>
                  <option value="VIP">VIP</option>
                  <option value="Standard">Standard</option>
                </select>
              </div>

              {/* Colors selector */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-400">{t('roomColor')}</label>
                <div className="flex gap-2">
                  {['#3b82f6', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444'].map(color => (
                    <button
                      key={color}
                      type="button"
                      disabled={!canChangeSettings}
                      onClick={() => setEditingRoom({ ...editingRoom, color })}
                      className={`h-7 w-7 rounded-full border border-black cursor-pointer ${editingRoom.color === color ? 'ring-2 ring-white scale-110' : ''}`}
                      style={{ backgroundColor: color }}
                    ></button>
                  ))}
                </div>
              </div>

              {/* Icons selector */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-400">{t('roomIcon')}</label>
                <div className="grid grid-cols-5 gap-2">
                  {['Gamepad', 'Monitor', 'Crown', 'Sofa', 'Tv'].map(iconName => {
                    const TargetIcon = getRoomIcon(iconName);
                    return (
                      <button
                        key={iconName}
                        type="button"
                        disabled={!canChangeSettings}
                        onClick={() => setEditingRoom({ ...editingRoom, icon: iconName })}
                        className={`rounded-lg p-2.5 bg-zinc-900 border text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer ${
                          editingRoom.icon === iconName ? 'border-purple-500 text-white bg-purple-500/10' : 'border-zinc-850'
                        }`}
                      >
                        <TargetIcon className="h-5 w-5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lock into Maintenance */}
              {!isNewRoom && (<>
              <div className="pt-4 border-t border-zinc-900 flex justify-between items-center">
                <div>
                  <h4 className="text-xs font-bold text-white">{t('lockMaintenance')}</h4>
                  <p className="text-xs text-zinc-500">Lock console from gameplay sessions</p>
                </div>
                <input
                  type="checkbox"
                  checked={editingRoom.status === 'Maintenance'}
                  onChange={async (e) => {
                    const status = e.target.checked ? 'Maintenance' as RoomStatus : 'Available' as RoomStatus;
                    setEditingRoom({ ...editingRoom, status });
                  }}
                  className="h-4 w-4 text-purple-600 rounded bg-zinc-900 border-zinc-800"
                />
              </div>
              {canChangeSettings && (
                <div className="pt-4 border-t border-zinc-900">
                  <button
                    type="button"
                    data-testid="delete-room"
                    onClick={async () => {
                      if (activeSessions[editingRoom.id] || editingRoom.status === 'Active' || editingRoom.status === 'Paused') {
                        setRoomError(t('roomHasActiveSession'));
                        return;
                      }
                      if (!window.confirm(t('confirmDeleteRoom'))) return;
                      try {
                        await deleteRoom(editingRoom.id);
                        closeRoomPanel();
                      } catch {
                        setRoomError(t('roomHasActiveSession'));
                      }
                    }}
                    className="w-full rounded-lg border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 py-2 text-xs font-bold cursor-pointer"
                  >
                    {t('deleteRoom')}
                  </button>
                </div>
              )}
              </>)}
              {roomError && <p className="text-xs text-red-500 font-semibold">{roomError}</p>}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-zinc-900 pt-4">
            <button
              onClick={closeRoomPanel}
              className="rounded-lg px-4 py-2 text-xs font-semibold text-zinc-400 hover:bg-zinc-900 cursor-pointer"
            >
              {t('cancel')}
            </button>
            <button
              onClick={async () => {
                if (!editingRoom.name.trim()) return;
                try {
                  if (isNewRoom) await addRoom(editingRoom);
                  else await updateRoomConfig(editingRoom);
                  closeRoomPanel();
                } catch {
                  setRoomError(t('permissionError'));
                }
              }}
              className="rounded-lg bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 text-xs font-bold cursor-pointer"
            >
              {t('save')}
            </button>
          </div>
        </div>
      )}

      {/* End Session Checkout Dialog Trigger */}
      {selectedRoomForCheckout && (
        <ErrorBoundary scope="checkout" onClose={() => setSelectedRoomForCheckout(null)}>
          <CheckoutModal 
            room={selectedRoomForCheckout} 
            onClose={() => setSelectedRoomForCheckout(null)} 
          />
        </ErrorBoundary>
      )}

      {/* Add Item Modal: picture tiles, one tap adds one */}
      {addItemRoomId && (() => {
        const roomSession = activeSessions[addItemRoomId];
        const sessionItems = roomSession?.items ?? [];
        const qtyFor = (id: string) => sessionItems.find((i) => i.itemId === id)?.quantity ?? 0;
        const linesTotal = sessionItems.reduce((sum, i) => sum + i.quantity * i.sellingPrice, 0);
        const q = searchQuery.trim().toLowerCase();
        const visibleItems = inventory.filter(
          (item) =>
            !q ||
            item.nameEnglish.toLowerCase().includes(q) ||
            item.nameArabic.includes(searchQuery.trim())
        );
        const categories: ItemCategory[] = ['Cold Drinks', 'Hot Drinks', 'Snacks', 'Bar'];
        const closeModal = () => {
          setAddItemRoomId(null);
          setSearchQuery('');
          setPulseId(null);
        };

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="glass-panel flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl border border-zinc-700 shadow-2xl">
              <div className="flex items-center justify-between rounded-t-2xl border-b border-zinc-800 bg-zinc-900/60 px-5 py-4">
                <h3 className="flex items-center gap-2 text-lg font-bold text-white">
                  <Package className="h-5 w-5 text-purple-400" />
                  {t('manageItems')}
                </h3>
                <button
                  onClick={closeModal}
                  className="cursor-pointer rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white"
                  aria-label={t('cancel')}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Chosen items, one tap removes one */}
              {sessionItems.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-b border-zinc-800 bg-zinc-900/30 px-5 py-2.5">
                  {sessionItems.map((item) => (
                    <button
                      key={item.itemId}
                      type="button"
                      onClick={() => removeSessionItem(addItemRoomId, item.itemId, 1)}
                      title={t('removeItem')}
                      className="flex cursor-pointer items-center gap-1.5 rounded-full border border-purple-500/30 bg-purple-500/10 px-2.5 py-1 text-xs font-semibold text-purple-200 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-200"
                    >
                      <span className="max-w-[9rem] truncate">
                        {language === 'ar' ? item.nameArabic : item.nameEnglish}
                      </span>
                      <span className="font-mono text-[11px] opacity-80">×{item.quantity}</span>
                      <Minus className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}

              <div className="border-b border-zinc-800 px-5 py-3">
                <div className="relative">
                  <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="text"
                    placeholder={language === 'ar' ? 'بحث عن منتج...' : 'Search for an item...'}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pe-4 ps-10 text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
                {visibleItems.length === 0 && (
                  <p className="py-10 text-center text-sm text-zinc-500">
                    {language === 'ar' ? 'مفيش منتج بالاسم ده' : 'No item with that name'}
                  </p>
                )}
                {categories.map((category) => {
                  const categoryItems = visibleItems.filter((item) => item.category === category);
                  if (categoryItems.length === 0) return null;

                  return (
                    <div key={category}>
                      <h4 className="mb-2 px-1 text-xs font-bold text-zinc-500">
                        {language === 'ar'
                          ? ({ 'Cold Drinks': 'مشروبات باردة', 'Hot Drinks': 'مشروبات ساخنة', Snacks: 'سناكس', Bar: 'بار' } as Record<string, string>)[category]
                          : category}
                      </h4>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                        {categoryItems.map((item) => {
                          const qty = qtyFor(item.id);
                          const soldOut = item.stockQuantity <= 0;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                addSessionItem(addItemRoomId, item.id, 1);
                                setPulseId(item.id);
                                window.setTimeout(() => setPulseId(null), 200);
                              }}
                              disabled={soldOut}
                              className={`relative flex cursor-pointer flex-col rounded-xl border p-2.5 text-start transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
                                pulseId === item.id
                                  ? 'scale-[0.97] border-purple-400 bg-purple-500/15'
                                  : 'border-zinc-800 bg-zinc-900 hover:border-purple-500/60 hover:bg-zinc-800/70'
                              }`}
                            >
                              <ProductIcon
                                nameEnglish={item.nameEnglish}
                                nameArabic={item.nameArabic}
                                category={item.category}
                                className="mx-auto mb-1.5 block h-14 w-14"
                              />
                              <span className="line-clamp-1 text-sm font-bold text-zinc-100">
                                {language === 'ar' ? item.nameArabic : item.nameEnglish}
                              </span>
                              <span className="mt-0.5 flex items-center justify-between">
                                <span className="whitespace-nowrap text-sm font-bold text-purple-300">
                                  {money(item.sellingPrice.toFixed(2))}
                                </span>
                                <span className={`text-[11px] ${soldOut ? 'font-bold text-rose-400' : 'text-zinc-500'}`}>
                                  {soldOut ? (language === 'ar' ? 'خلص' : 'Out') : item.stockQuantity}
                                </span>
                              </span>
                              {qty > 0 && (
                                <span className="absolute -top-1.5 -start-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-purple-600 px-1.5 text-[11px] font-bold text-white shadow-lg shadow-purple-900/40">
                                  {qty}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 rounded-b-2xl border-t border-zinc-800 bg-zinc-900/60 px-5 py-3">
                <div className="text-xs text-zinc-400">
                  {sessionItems.length} {language === 'ar' ? 'صنف' : 'items'} ·{' '}
                  <span className="text-base font-bold text-white">{money(linesTotal.toFixed(2))}</span>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="cursor-pointer rounded-xl bg-purple-600 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-purple-500"
                >
                  {language === 'ar' ? 'تم' : 'Done'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
};
