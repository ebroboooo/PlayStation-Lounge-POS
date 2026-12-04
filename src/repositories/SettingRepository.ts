import { SystemSettings } from '../types';
import { IndexedDBManager } from '../db/db';
import { getDefaultSettings } from '../utils/defaults';

export class SettingRepository {
  private static readonly KEY = 'current_settings';

  public static async getSettings(): Promise<SystemSettings> {
    const settings = await IndexedDBManager.get<SystemSettings>('settings', this.KEY);
    if (!settings) {
      // Fallback in case settings are missing from DB
      const fallbackSettings: SystemSettings = getDefaultSettings();
      await IndexedDBManager.put('settings', fallbackSettings, this.KEY);
      return fallbackSettings;
    }
    return settings;
  }

  public static async saveSettings(settings: SystemSettings): Promise<void> {
    return IndexedDBManager.put('settings', settings, this.KEY);
  }
}
