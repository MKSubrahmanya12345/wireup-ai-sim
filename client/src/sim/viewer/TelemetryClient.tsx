// client/src/sim/viewer/TelemetryClient.ts
// Subscribes to Intern 1's Socket.IO telemetry stream and forwards snapshots
// to AnimationDriver. Also handles sim lifecycle events (ready, error).
//
// Usage:
//   const client = new TelemetryClient('http://localhost:4000', animationDriver);
//   client.connect();
//   // ... later:
//   client.disconnect();
//
// The AnimationDriver falls back to its stub telemetry until the first
// snapshot arrives — no special handling needed on the viewer side.

import { io, Socket } from 'socket.io-client';
import { WS_EVENTS } from '../../../../shared/contracts';
import type { TelemetrySnapshot } from '../../../../shared/contracts';
import type { AnimationDriver } from './AnimationDriver';

export type SimStatus = 'disconnected' | 'connecting' | 'ready' | 'error';

export interface TelemetryClientOptions {
  /** Called whenever connection status changes — use to drive a HUD status indicator. */
  onStatusChange?: (status: SimStatus) => void;
  /** Called on every telemetry tick — use to drive a debug readout if needed. */
  onTelemetry?: (snapshot: TelemetrySnapshot) => void;
  /** Called when the sim backend reports an error. */
  onSimError?: (message: string) => void;
}

export class TelemetryClient {
  private socket: Socket | null = null;
  private serverUrl: string;
  private driver: AnimationDriver;
  private options: TelemetryClientOptions;
  private status: SimStatus = 'disconnected';

  constructor(
    serverUrl: string,
    driver: AnimationDriver,
    options: TelemetryClientOptions = {}
  ) {
    this.serverUrl = serverUrl;
    this.driver = driver;
    this.options = options;
  }

  connect(): void {
    if (this.socket?.connected) return;

    this.setStatus('connecting');

    this.socket = io(this.serverUrl, {
      transports: ['websocket'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    this.socket.on('connect', () => {
      console.log('[TelemetryClient] Connected to sim server.');
    });

    this.socket.on('disconnect', (reason) => {
      console.warn('[TelemetryClient] Disconnected:', reason);
      this.setStatus('disconnected');
    });

    this.socket.on('connect_error', (err) => {
      console.error('[TelemetryClient] Connection error:', err.message);
      this.setStatus('error');
    });

    // Sim is initialised and ticking — safe to start rendering live data
    this.socket.on(WS_EVENTS.SIM_READY, () => {
      console.log('[TelemetryClient] Sim ready.');
      this.setStatus('ready');
    });

    // Sim backend encountered a fatal error
    this.socket.on(WS_EVENTS.SIM_ERROR, (message: string) => {
      console.error('[TelemetryClient] Sim error:', message);
      this.setStatus('error');
      this.options.onSimError?.(message);
    });

    // Hot path — called at 120Hz by Intern 1's tick loop
    this.socket.on(WS_EVENTS.TELEMETRY, (snapshot: TelemetrySnapshot) => {
      if (!this.isValidSnapshot(snapshot)) {
        console.warn('[TelemetryClient] Received malformed telemetry snapshot — ignoring.');
        return;
      }
      this.driver.setTelemetry(snapshot);
      this.options.onTelemetry?.(snapshot);
    });
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.setStatus('disconnected');
  }

  /**
   * Send a throttle command to the sim backend.
   * value: 0.0 (motors off) → 1.0 (full throttle)
   */
  sendThrottle(value: number): void {
    if (!this.socket?.connected) {
      console.warn('[TelemetryClient] Cannot send throttle — not connected.');
      return;
    }
    const clamped = Math.max(0, Math.min(1, value));
    this.socket.emit(WS_EVENTS.THROTTLE_COMMAND, clamped);
  }

  getStatus(): SimStatus {
    return this.status;
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  private setStatus(status: SimStatus): void {
    this.status = status;
    this.options.onStatusChange?.(status);
  }

  /**
   * Runtime shape check — guards against malformed payloads from a mismatched
   * server version without importing a full validation library.
   */
  private isValidSnapshot(s: unknown): s is TelemetrySnapshot {
    if (typeof s !== 'object' || s === null) return false;
    const snap = s as Record<string, unknown>;

    return (
      isVec3(snap['frame'] && (snap['frame'] as Record<string, unknown>)['position']) &&
      isVec4(snap['frame'] && (snap['frame'] as Record<string, unknown>)['quaternion']) &&
      Array.isArray(snap['motors']) &&
      snap['motors'].length === 4 &&
      (snap['motors'] as unknown[]).every(m => typeof (m as Record<string, unknown>)['rpm'] === 'number') &&
      isVec3(snap['imu'] && (snap['imu'] as Record<string, unknown>)['accel']) &&
      isVec3(snap['imu'] && (snap['imu'] as Record<string, unknown>)['gyro'])
    );
  }
}

// ─── Shape helpers ────────────────────────────────────────────────────────────

function isVec3(v: unknown): boolean {
  return Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number');
}

function isVec4(v: unknown): boolean {
  return Array.isArray(v) && v.length === 4 && v.every(n => typeof n === 'number');
}