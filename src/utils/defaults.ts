import { SystemSettings } from '../types';
import { isDemoBuild } from './demo';

export const getDefaultSettings = (): SystemSettings => {
  const demo = isDemoBuild();
  return {
    businessName: 'LoungeLink POS',
    currency: 'EGP',
    receiptFooter: demo ? 'شكراً لزيارتكم! نتشرف بزيارتكم تاني.' : 'Thank you for playing with us! Visit us again soon.',
    language: 'ar',
    theme: 'dark',
    printWidth: '80mm',
    statusColors: {
      Available: '#22c55e',
      Active: '#3b82f6',
      Paused: '#f59e0b',
      Maintenance: '#eab308'
    },
    deviceLock: {
      enabled: false,
      bridgeUrl: 'http://localhost:8098/state',
      token: ''
    }
  };
};
