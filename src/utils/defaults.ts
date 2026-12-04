import { SystemSettings } from '../types';
import { isDemoHost } from './demo';

export const getDefaultSettings = (): SystemSettings => {
  const demo = isDemoHost();
  return {
    businessName: demo ? 'لاونج بلايستيشن' : 'PlayStation Lounge',
    currency: 'EGP',
    receiptFooter: demo ? 'شكراً لزيارتكم! نتشرف بزيارتكم تاني.' : 'Thank you for playing with us! Visit us again soon.',
    language: demo ? 'ar' : 'en',
    theme: 'dark',
    printWidth: '80mm',
    statusColors: {
      Available: '#22c55e',
      Active: '#3b82f6',
      Paused: '#f59e0b',
      Maintenance: '#eab308'
    }
  };
};
