import { Room, Session, SystemSettings } from '../types';
import { SessionService } from './SessionService';

/**
 * One room as the gaming PCs see it. The device lock agent on that PC only needs to know
 * whether a session is running, how much time is left, and whether the cashier paused it.
 */
export interface DeviceLockRoom {
  roomId: string;
  roomName: string;
  status: 'idle' | 'active' | 'paused';
  limitMinutes: number | null;
  remainingSeconds: number | null;
  elapsedSeconds: number;
}

export interface DeviceLockPayload {
  app: string;
  version: number;
  updatedAt: number;
  businessName: string;
  rooms: DeviceLockRoom[];
}

/**
 * Publishes the lounge state to the device lock bridge that runs next to the POS
 * (see device-lock/bridge.js in the repo). The gaming PCs read it from there.
 *
 * The POS must keep working exactly as before when the bridge is not running, so every
 * failure here is swallowed: a lounge with no device lock is a normal lounge.
 */
export class DeviceLockService {
  private static lastBody = '';
  private static lastSentAt = 0;

  public static buildPayload(
    rooms: Room[],
    sessions: { [roomId: string]: Session },
    settings: SystemSettings,
    now = Date.now()
  ): DeviceLockPayload {
    const list: DeviceLockRoom[] = rooms.map((room) => {
      const session = sessions[room.id];
      if (!session || session.status === 'completed') {
        return {
          roomId: room.id,
          roomName: room.name,
          status: 'idle',
          limitMinutes: null,
          remainingSeconds: null,
          elapsedSeconds: 0
        };
      }
      const charges = SessionService.calculateCharges(session, now);
      const limitMinutes = session.limitMinutes && session.limitMinutes > 0 ? session.limitMinutes : null;
      return {
        roomId: room.id,
        roomName: room.name,
        status: session.status === 'paused' ? 'paused' : 'active',
        limitMinutes,
        remainingSeconds: limitMinutes ? Math.max(0, limitMinutes * 60 - charges.elapsedSeconds) : null,
        elapsedSeconds: charges.elapsedSeconds
      };
    });

    return {
      app: 'LoungeLink POS',
      version: 1,
      updatedAt: now,
      businessName: settings.businessName || 'LoungeLink POS',
      rooms: list
    };
  }

  /** Sends the state to the bridge. Returns true when the bridge accepted it. */
  public static async publish(
    rooms: Room[],
    sessions: { [roomId: string]: Session },
    settings: SystemSettings,
    options: { force?: boolean } = {}
  ): Promise<boolean> {
    const config = settings.deviceLock;
    if (!config || !config.enabled || !config.bridgeUrl) return false;

    const payload = DeviceLockService.buildPayload(rooms, sessions, settings);
    const body = JSON.stringify(payload);
    const now = Date.now();

    // Nothing changed and the last send was recent enough: skip, the agents already know.
    if (!options.force && body === DeviceLockService.lastBody && now - DeviceLockService.lastSentAt < 15000) {
      return true;
    }

    try {
      const response = await fetch(config.bridgeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-POS-Token': config.token || ''
        },
        body
      });
      if (!response.ok) return false;
      DeviceLockService.lastBody = body;
      DeviceLockService.lastSentAt = now;
      return true;
    } catch {
      return false;
    }
  }

  /** Used by the Settings screen to prove the bridge is reachable before relying on it. */
  public static async testConnection(
    bridgeUrl: string,
    token: string
  ): Promise<{ ok: boolean; message: string }> {
    if (!bridgeUrl) return { ok: false, message: 'MISSING_URL' };
    const healthUrl = bridgeUrl.replace(/\/state\/?$/, '/health');
    try {
      const response = await fetch(healthUrl, {
        headers: { 'X-POS-Token': token || '' },
        cache: 'no-store'
      });
      if (!response.ok) return { ok: false, message: 'HTTP ' + response.status };
      const data = await response.json();
      if (!data || data.ok !== true) return { ok: false, message: 'BAD_REPLY' };
      return { ok: true, message: String(data.rooms ?? 0) };
    } catch (err) {
      return { ok: false, message: (err as Error).message };
    }
  }
}
