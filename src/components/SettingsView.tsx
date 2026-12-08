import React, { useState, useRef, useEffect } from 'react';
import { usePOS } from '../context/POSContext';
import { useTranslation } from '../context/TranslationContext';
import { SystemSettings } from '../types';
import { AuthService, MIN_PASSWORD_LENGTH } from '../services/AuthService';
import { DeviceLockService } from '../services/DeviceLockService';
import { 
  Save, Database, Landmark, Palette, RefreshCw, 
  Trash2, Upload, Download, 
  ShieldCheck, MonitorSmartphone
} from 'lucide-react';
import { currencyLabel } from '../utils/money';

export const SettingsView: React.FC = () => {
  const { 
    settings, saveSettings, bulkApplyRate, backups, 
    createManualBackup, restoreBackup, deleteBackup, importBackupFile 
  } = usePOS();
  
  const { t, language } = useTranslation();

  // Local Form state
  const [businessName, setBusinessName] = useState(settings.businessName);
  const [currency, setCurrency] = useState(settings.currency);
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter);
  const [printWidth, setPrintWidth] = useState<'58mm' | '80mm'>(settings.printWidth);

  // Status Colors state
  const [statusColors, setStatusColors] = useState({ ...settings.statusColors });

  // Bulk rate apply state
  const [bulkRateVal, setBulkRateVal] = useState<number>(10);

  // Alert Success triggers
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState('');
  const [backupSuccessMsg, setBackupSuccessMsg] = useState('');
  const [pendingImport, setPendingImport] = useState<{ text: string; rooms: number; inventory: number; receipts: number; sessions: number; customers: number } | null>(null);

  // Change password state
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Device lock state (the agents on the gaming PCs read what this POS publishes)
  const [deviceLock, setDeviceLock] = useState<{ enabled: boolean; bridgeUrl: string; token: string }>({
    enabled: settings.deviceLock?.enabled ?? false,
    bridgeUrl: settings.deviceLock?.bridgeUrl || 'http://localhost:8098/state',
    token: settings.deviceLock?.token || ''
  });
  const [deviceLockMsg, setDeviceLockMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Settings arrive from the database after the first render, so follow them once loaded.
  useEffect(() => {
    setDeviceLock({
      enabled: settings.deviceLock?.enabled ?? false,
      bridgeUrl: settings.deviceLock?.bridgeUrl || 'http://localhost:8098/state',
      token: settings.deviceLock?.token || ''
    });
  }, [settings.deviceLock]);

  // Cashier password state (the manager sets it; the cashier never sees this screen)
  const [cashierPw, setCashierPw] = useState('');
  const [cashierPw2, setCashierPw2] = useState('');
  const [cashierMsg, setCashierMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const ar = language === 'ar';
    if (newPw.length < MIN_PASSWORD_LENGTH) return setPwMsg({ ok: false, text: ar ? `كلمة المرور لازم ${MIN_PASSWORD_LENGTH} حروف على الأقل` : `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    if (newPw !== newPw2) return setPwMsg({ ok: false, text: ar ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match' });
    const ok = await AuthService.changePassword('admin', oldPw, newPw);
    if (!ok) return setPwMsg({ ok: false, text: ar ? 'كلمة المرور الحالية خاطئة' : 'Current password is wrong' });
    setOldPw(''); setNewPw(''); setNewPw2('');
    setPwMsg({ ok: true, text: ar ? 'تم تغيير كلمة المرور' : 'Password changed' });
  };

  const handleSetCashierPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const ar = language === 'ar';
    if (cashierPw.length < MIN_PASSWORD_LENGTH) return setCashierMsg({ ok: false, text: ar ? `كلمة المرور لازم ${MIN_PASSWORD_LENGTH} حروف على الأقل` : `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    if (cashierPw !== cashierPw2) return setCashierMsg({ ok: false, text: ar ? 'كلمتا المرور غير متطابقتين' : 'Passwords do not match' });
    await AuthService.setPassword('cashier', cashierPw);
    setCashierPw(''); setCashierPw2('');
    setCashierMsg({ ok: true, text: ar ? 'تم ظبط كلمة مرور الكاشير' : 'Cashier password set' });
  };

  const handleSaveDeviceLock = async (e: React.FormEvent) => {
    e.preventDefault();
    const ar = language === 'ar';
    const url = (deviceLock.bridgeUrl || '').trim();
    if (deviceLock.enabled && !/^https?:\/\/.+\/state\/?$/.test(url)) {
      setDeviceLockMsg({ ok: false, text: ar ? 'العنوان لازم يبدأ بـ http:// وينتهي بـ /state' : 'The address must start with http:// and end with /state' });
      return;
    }
    await saveSettings({ ...settings, deviceLock: { ...deviceLock, bridgeUrl: url } });
    setDeviceLockMsg({ ok: true, text: ar ? 'تم حفظ إعدادات قفل الأجهزة' : 'Device lock settings saved' });
    setTimeout(() => setDeviceLockMsg(null), 4000);
  };

  const handleTestBridge = async () => {
    const ar = language === 'ar';
    setDeviceLockMsg(null);
    const result = await DeviceLockService.testConnection(deviceLock.bridgeUrl.trim(), deviceLock.token);
    setDeviceLockMsg(result.ok
      ? { ok: true, text: ar ? `متصل بالـ bridge. شايف ${result.message} غرفة.` : `Connected to the bridge. It knows ${result.message} room(s).` }
      : { ok: false, text: ar ? 'مش قادر أوصل للـ bridge: ' + result.message : 'Cannot reach the bridge: ' + result.message });
  };

  // File import reference
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated: SystemSettings = {
      ...settings,
      businessName,
      currency,
      receiptFooter,
      printWidth,
      statusColors
    };
    await saveSettings(updated);
    setSaveSuccessMsg(t('saveSuccess'));
    setTimeout(() => setSaveSuccessMsg(''), 3000);
  };

  const handleBulkRateApply = async (e: React.FormEvent) => {
    e.preventDefault();
    await bulkApplyRate(bulkRateVal);
    setBulkSuccessMsg(t('rateAppliedSuccess'));
    setTimeout(() => setBulkSuccessMsg(''), 3000);
  };

  const triggerCreateBackup = async () => {
    await createManualBackup();
    setBackupSuccessMsg(t('backupSuccess'));
    setTimeout(() => setBackupSuccessMsg(''), 3000);
  };

  const exportNow = async () => {
    const { BackupService } = await import('../services/BackupService');
    await BackupService.exportToFile('admin');
    setBackupSuccessMsg(language === 'ar' ? 'تم تنزيل ملف النسخة على الجهاز' : 'Backup file saved to this device');
    setTimeout(() => setBackupSuccessMsg(''), 4000);
  };

  const triggerExportBackupFile = (backupDataStr: string, id: string) => {
    const blob = new Blob([backupDataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `loungelink_backup_${id}_${Date.now()}.json`;
    link.click();
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    const file = files[0];
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const { BackupService } = await import('../services/BackupService');
        const info = BackupService.describeBackup(text);
        setPendingImport({ text, ...info });
      } catch (err) {
        alert(language === 'ar' ? 'الملف مش نسخة احتياطية صحيحة: ' + (err as Error).message : 'This is not a valid backup file: ' + (err as Error).message);
      }
    };
    reader.readAsText(file);
    // Reset file input
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="p-6 space-y-6 h-full overflow-y-auto">
      
      {/* View Header */}
      <div>
        <h2 className="text-xl font-extrabold text-white leading-tight">{t('settings')}</h2>
        <p className="text-xs text-zinc-400">{language === 'ar' ? 'ظبط قواعد الشغل وألوان الحالة والطباعة الحرارية والنسخ الاحتياطي.' : 'Configure business rules, status colors, thermal printing options, and database recovery.'}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left: General Preference Configuration */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSavePreferences} className="glass-panel rounded-2xl border border-zinc-800 p-5 space-y-4">
            <div className="flex items-center gap-3 border-b border-zinc-900 pb-3">
              <div className="rounded-lg bg-purple-500/10 p-2 text-purple-400">
                <Landmark className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-white">{t('editSettings')}</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{t('businessName')}</label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-850 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{language === 'ar' ? 'العملة المعروضة' : 'Currency Symbol'}</label>
                <input
                  type="text"
                  required
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-850 font-semibold focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{t('receiptFooter')}</label>
                <input
                  type="text"
                  required
                  value={receiptFooter}
                  onChange={(e) => setReceiptFooter(e.target.value)}
                  className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-850 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-2 block text-xs font-semibold text-zinc-400">{t('thermalWidth')}</label>
                <div className="grid grid-cols-2 gap-2 bg-zinc-950 p-1 rounded-lg border border-zinc-850">
                  <button
                    type="button"
                    onClick={() => setPrintWidth('58mm')}
                    className={`rounded py-1.5 text-xs font-bold cursor-pointer ${printWidth === '58mm' ? 'bg-zinc-800 text-white' : 'text-zinc-500'}`}
                  >
                    58mm
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintWidth('80mm')}
                    className={`rounded py-1.5 text-xs font-bold cursor-pointer ${printWidth === '80mm' ? 'bg-zinc-800 text-white' : 'text-zinc-500'}`}
                  >
                    80mm
                  </button>
                </div>
              </div>
            </div>

            {/* Status Colors settings */}
            <div className="border-t border-zinc-900 pt-4 space-y-3">
              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                <Palette className="h-4 w-4 text-purple-400" />
                <span>{t('statusColorsTitle')}</span>
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.entries(statusColors).map(([status, color]) => (
                  <div key={status} className="rounded-xl bg-zinc-950 p-3 border border-zinc-900 flex flex-col gap-1.5">
                    <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider">{t(status)}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => setStatusColors({ ...statusColors, [status]: e.target.value })}
                        className="h-7 w-7 rounded cursor-pointer border-0 bg-transparent"
                      />
                      <span className="text-xs font-mono text-zinc-400">{color}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Save preferences action */}
            <div className="flex justify-between items-center border-t border-zinc-900 pt-4">
              <span className="text-emerald-400 text-xs font-semibold">{saveSuccessMsg}</span>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white px-5 py-2.5 text-xs font-bold transition-all cursor-pointer"
              >
                <Save className="h-4 w-4" />
                <span>{t('save')}</span>
              </button>
            </div>
          </form>

          {/* Room Pricing Bulk Application Card */}
          <form onSubmit={handleBulkRateApply} className="glass-panel rounded-2xl border border-zinc-800 p-5 space-y-4">
            <div className="flex items-center gap-3 border-b border-zinc-900 pb-3">
              <div className="rounded-lg bg-amber-500/10 p-2 text-amber-400">
                <RefreshCw className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-white">{t('bulkApplyRate')}</h3>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-semibold text-zinc-400">{t('hourlyRate')}</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 font-mono">{currencyLabel()}</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={bulkRateVal || ''}
                    onChange={(e) => setBulkRateVal(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-lg bg-zinc-950 pl-11 pr-2 py-2 text-xs font-bold text-white border border-zinc-850 focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-amber-600 hover:bg-amber-500 text-white px-5 py-2.5 text-xs font-bold cursor-pointer transition-colors"
              >
                {language === 'ar' ? 'تطبيق على الكل' : 'Apply to All'}
              </button>
            </div>
            {bulkSuccessMsg && <p className="text-xs text-emerald-400 font-semibold">{bulkSuccessMsg}</p>}
          </form>
        </div>

          {/* Device lock: the agent on each gaming PC reads what this POS publishes */}
          <form onSubmit={handleSaveDeviceLock} className="glass-panel rounded-2xl border border-zinc-800 p-5 space-y-3">
            <div className="flex items-center gap-3 border-b border-zinc-900 pb-3">
              <div className="rounded-lg bg-purple-500/10 p-2 text-purple-400">
                <MonitorSmartphone className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-white">{language === 'ar' ? 'قفل أجهزة اللعب' : 'Device Lock'}</h3>
            </div>
            <p className="text-xs leading-5 text-zinc-500">
              {language === 'ar'
                ? 'شغّل bridge.js على جهاز الكاشير وagent.js على كل جهاز لعب (فولدر device-lock في المشروع). البرنامج بيبعت حالة الغرف للسيرفر المحلي ده، وكل جهاز بيقفل شاشته لو مفيش جلسة شغالة أو الوقت خلص.'
                : 'Run bridge.js on the cashier PC and agent.js on each gaming PC (the device-lock folder in the repo). The POS sends room state to this local address, and each PC locks its own screen when there is no running session or the time is up.'}
            </p>
            <label className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5">
              <span className="text-xs font-semibold text-zinc-300">{language === 'ar' ? 'تشغيل قفل الأجهزة' : 'Enable device lock'}</span>
              <input
                type="checkbox"
                data-testid="device-lock-enabled"
                checked={deviceLock.enabled}
                onChange={(e) => setDeviceLock({ ...deviceLock, enabled: e.target.checked })}
                className="h-4 w-4 accent-purple-600"
              />
            </label>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">{language === 'ar' ? 'عنوان الـ bridge' : 'Bridge address'}</label>
              <input
                type="text"
                dir="ltr"
                data-testid="device-lock-url"
                value={deviceLock.bridgeUrl}
                onChange={(e) => setDeviceLock({ ...deviceLock, bridgeUrl: e.target.value })}
                placeholder="http://localhost:8098/state"
                className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-850 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-400">{language === 'ar' ? 'كود الحماية (اختياري)' : 'Shared token (optional)'}</label>
              <input
                type="text"
                dir="ltr"
                value={deviceLock.token}
                onChange={(e) => setDeviceLock({ ...deviceLock, token: e.target.value })}
                className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-850 focus:outline-none"
              />
            </div>
            {deviceLockMsg && <p className={`text-xs font-semibold ${deviceLockMsg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{deviceLockMsg.text}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={handleTestBridge} className="flex-1 rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-xs font-bold text-zinc-300 hover:bg-zinc-800 cursor-pointer">{language === 'ar' ? 'اختبار الاتصال' : 'Test connection'}</button>
              <button type="submit" className="flex-1 rounded-xl bg-amber-600 hover:bg-amber-500 py-2.5 text-xs font-bold text-white cursor-pointer">{language === 'ar' ? 'حفظ' : 'Save'}</button>
            </div>
          </form>

        {/* Right: Database Backup Recovery Utilities */}
        <div className="space-y-6">
          <form onSubmit={handleChangePassword} className="glass-panel rounded-2xl border border-zinc-800 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">{language === 'ar' ? 'تغيير كلمة مرور المدير' : 'Change Admin Password'}</h3>
            <input type="password" required value={oldPw} onChange={(e) => setOldPw(e.target.value)} placeholder={language === 'ar' ? 'كلمة المرور الحالية' : 'Current password'} className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-800 focus:outline-none" />
            <input type="password" required value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder={language === 'ar' ? 'كلمة المرور الجديدة' : 'New password'} className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-800 focus:outline-none" />
            <input type="password" required value={newPw2} onChange={(e) => setNewPw2(e.target.value)} placeholder={language === 'ar' ? 'أعد كتابة الجديدة' : 'Confirm new password'} className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-800 focus:outline-none" />
            {pwMsg && <p className={`text-xs font-semibold ${pwMsg.ok ? 'text-emerald-400' : 'text-red-500'}`}>{pwMsg.text}</p>}
            <button type="submit" className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 text-white py-2.5 text-xs font-bold cursor-pointer">{language === 'ar' ? 'حفظ' : 'Save'}</button>
          </form>
          <form onSubmit={handleSetCashierPassword} className="glass-panel rounded-2xl border border-zinc-800 p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">{language === 'ar' ? 'كلمة مرور الكاشير' : 'Cashier Password'}</h3>
            <p className="text-xs leading-5 text-zinc-500">{language === 'ar' ? 'بتتظبط من هنا، والكاشير مش بيشوف الشاشة دي.' : 'Set from here. The cashier never sees this screen.'}</p>
            <input type="password" required value={cashierPw} onChange={(e) => setCashierPw(e.target.value)} placeholder={language === 'ar' ? 'كلمة مرور الكاشير الجديدة' : 'New cashier password'} className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-800 focus:outline-none" />
            <input type="password" required value={cashierPw2} onChange={(e) => setCashierPw2(e.target.value)} placeholder={language === 'ar' ? 'أعد كتابتها' : 'Type it again'} className="w-full rounded-lg bg-zinc-950 px-3.5 py-2 text-xs text-white border border-zinc-800 focus:outline-none" />
            {cashierMsg && <p className={`text-xs font-semibold ${cashierMsg.ok ? 'text-emerald-400' : 'text-red-500'}`}>{cashierMsg.text}</p>}
            <button type="submit" className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 text-white py-2.5 text-xs font-bold cursor-pointer">{language === 'ar' ? 'حفظ' : 'Save'}</button>
          </form>
          <div className="glass-panel rounded-2xl border border-zinc-800 p-5 space-y-4">
            <div className="flex items-center gap-3 border-b border-zinc-900 pb-3">
              <div className="rounded-lg bg-purple-500/10 p-2 text-purple-400">
                <Database className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-white">{t('backup')}</h3>
            </div>

            {/* Manual backup trigger & importer */}
            <div className="space-y-2.5">
              <button
                onClick={triggerCreateBackup}
                className="w-full rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 font-bold py-2.5 text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Database className="h-4 w-4 text-purple-400" />
                <span>{t('manualBackup')}</span>
              </button>

              <button
                onClick={exportNow}
                data-testid="export-now"
                className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-2.5 text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>{language === 'ar' ? 'تصدير نسخة احتياطية (ملف JSON)' : 'Export backup file (JSON)'}</span>
              </button>

              {/* File Importer */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImportFileChange}
                accept=".json"
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 font-bold py-2.5 text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="h-4 w-4 text-blue-400" />
                <span>{t('import')}</span>
              </button>
            </div>

            {backupSuccessMsg && <p className="text-xs text-emerald-400 font-semibold">{backupSuccessMsg}</p>}

            <div className="rounded-xl bg-zinc-950 p-4 border border-zinc-900 space-y-2">
              <span className="text-xs text-zinc-500 font-bold uppercase tracking-wider block">{t('autoBackup')}</span>
              <div className="flex items-center gap-2 text-zinc-300 text-xs font-semibold">
                <ShieldCheck className="h-4 w-4 text-emerald-400 animate-pulse" />
                <span>{t('autoBackupLabel')}</span>
              </div>
            </div>

            {/* Backups List */}
            <div className="border-t border-zinc-900 pt-4 space-y-3">
              <h4 className="text-xs font-bold text-white">{t('backupsList')}</h4>
              
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {backups.length > 0 ? (
                  backups.map(bk => (
                    <div key={bk.id} className="rounded-lg bg-zinc-950 p-2.5 border border-zinc-900 flex justify-between items-center text-xs font-mono">
                      <div className="space-y-0.5">
                        <span className="font-bold text-white">{bk.id.substring(0, 15)}...</span>
                        <span className="text-zinc-500 block">{new Date(bk.timestamp).toLocaleString(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US')}</span>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => triggerExportBackupFile(bk.data, bk.id)}
                          className="p-1 hover:bg-zinc-900 text-zinc-400 hover:text-white rounded cursor-pointer"
                          title={t('export')}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            if (window.confirm(t('restoreSuccess') + '?')) {
                              await restoreBackup(bk.id);
                              alert(t('restoreSuccess'));
                            }
                          }}
                          className="p-1 hover:bg-zinc-900 text-zinc-400 hover:text-white rounded cursor-pointer"
                          title={t('restore')}
                        >
                          <RefreshCw className="h-3.5 w-3.5 text-blue-400" />
                        </button>
                        <button
                          onClick={() => deleteBackup(bk.id)}
                          className="p-1 hover:bg-zinc-900 text-zinc-500 hover:text-rose-500 rounded cursor-pointer"
                          title={t('delete')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center text-zinc-600 text-xs py-4">{language === 'ar' ? 'مفيش نسخ محفوظة' : 'No backups saved'}</div>
                )}
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Restore confirmation: an import replaces everything on this device */}
      {pendingImport && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-zinc-900 p-5 shadow-2xl">
            <h3 className="text-lg font-bold text-white">
              {language === 'ar' ? 'تحذير: استعادة نسخة احتياطية' : 'Warning: restore a backup'}
            </h3>
            <p className="mt-2 text-sm leading-7 text-zinc-300">
              {language === 'ar'
                ? 'الاستعادة بتستبدل كل اللي على الجهاز دلوقتي (الغرف، الأصناف، الفواتير، حسابات العملاء ومديونياتهم، والمناوبة المفتوحة) باللي في الملف. بنحفظ نسخة من البيانات الحالية على الجهاز الأول، فلو الملف غلط مش هتضيع.'
                : 'Restoring replaces everything on this device right now (rooms, items, receipts, customer tabs and their debts, the open shift) with what is in the file. A copy of the current data is saved on this device first, so a bad file does not lose it.'}
            </p>
            <div className="mt-3 space-y-1 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-400">
              <div className="flex justify-between"><span>{language === 'ar' ? 'غرف' : 'Rooms'}</span><span className="font-bold text-zinc-200">{pendingImport.rooms}</span></div>
              <div className="flex justify-between"><span>{language === 'ar' ? 'حسابات عملاء' : 'Customer tabs'}</span><span className="font-bold text-zinc-200">{pendingImport.customers ?? 0}</span></div>
              <div className="flex justify-between"><span>{language === 'ar' ? 'أصناف' : 'Items'}</span><span className="font-bold text-zinc-200">{pendingImport.inventory}</span></div>
              <div className="flex justify-between"><span>{language === 'ar' ? 'فواتير' : 'Receipts'}</span><span className="font-bold text-zinc-200">{pendingImport.receipts}</span></div>
              <div className="flex justify-between"><span>{language === 'ar' ? 'جلسات' : 'Sessions'}</span><span className="font-bold text-zinc-200">{pendingImport.sessions}</span></div>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => setPendingImport(null)}
                className="flex-1 cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
              >
                {t('cancel')}
              </button>
              <button
                onClick={async () => {
                  const text = pendingImport.text;
                  setPendingImport(null);
                  try {
                    await importBackupFile(text);
                    setBackupSuccessMsg(t('restoreSuccess'));
                    setTimeout(() => setBackupSuccessMsg(''), 3000);
                  } catch (err) {
                    alert((err as Error).message);
                  }
                }}
                className="flex-1 cursor-pointer rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
              >
                {language === 'ar' ? 'امسح واستعيد' : 'Replace everything'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
