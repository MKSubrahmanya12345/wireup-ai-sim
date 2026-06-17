// client/src/sim/viewer/AnimationDriver.ts
// Applies TelemetrySnapshot data (or hardcoded stubs) to rendered meshes each frame.
// v1 (dumb viewer): no Socket.IO — uses hardcoded RPM + identity frame pose.
// v2 (live): call setTelemetry() from TelemetryClient on every socket event.
//
// Prop spin direction: CW props spin on +Y axis, CCW props spin on -Y axis.
// Matches the BOM layout: motors 1+4 (armFL, armBR) = CW, motors 2+3 (armFR, armBL) = CCW.

import * as THREE from 'three';
import type { TelemetrySnapshot } from '../../../../shared/contracts';
import type { ComponentRenderer } from './ComponentRenderer';

// Motor index → instanceId mapping — matches motors[] order in TelemetrySnapshot.
// Must match the order Intern 1 emits them in the telemetry stream.
const MOTOR_INSTANCE_IDS = ['motor_1', 'motor_2', 'motor_3', 'motor_4'] as const;

// Prop instanceId → spin direction (+1 CW, -1 CCW)
// Derived from BOM: diagonal pairs share direction (X config, standard quad layout)
const PROP_SPIN_DIRECTIONS: Record<string, number> = {
  prop_1: +1, // armFL — CW
  prop_2: -1, // armFR — CCW
  prop_3: -1, // armBL — CCW
  prop_4: +1, // armBR — CW
};

// RPM → radians/sec conversion
const RPM_TO_RAD_S = (2 * Math.PI) / 60;

// Hardcoded stub values for dumb viewer (v1)
const STUB_TELEMETRY: TelemetrySnapshot = {
  frame: {
    position:   [0, 0, 0],
    quaternion: [0, 0, 0, 1], // identity
  },
  motors: [
    { rpm: 6000 },
    { rpm: 6000 },
    { rpm: 6000 },
    { rpm: 6000 },
  ],
  imu: {
    accel: [0, 9.81, 0],
    gyro:  [0, 0, 0],
  },
};

export class AnimationDriver {
  private renderer: ComponentRenderer;
  private telemetry: TelemetrySnapshot = STUB_TELEMETRY;
  private propAngles: Record<string, number> = {};

  constructor(renderer: ComponentRenderer) {
    this.renderer = renderer;
    // Initialise prop rotation accumulators
    for (const propId of Object.keys(PROP_SPIN_DIRECTIONS)) {
      this.propAngles[propId] = 0;
    }
  }

  /**
   * Feed live telemetry from Socket.IO (TelemetryClient calls this).
   * v1: not called — stub values drive everything.
   */
  setTelemetry(snapshot: TelemetrySnapshot): void {
    this.telemetry = snapshot;
  }

  /**
   * Call every animation frame (inside requestAnimationFrame loop).
   * @param dtSeconds - elapsed time since last frame
   */
  tick(dtSeconds: number): void {
    this.updateFrame();
    this.updateProps(dtSeconds);
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  private updateFrame(): void {
    const frameRi = this.renderer.get('frame_1');
    if (!frameRi) return;

    const { position, quaternion } = this.telemetry.frame;
    frameRi.root.position.set(...position);
    frameRi.root.quaternion.set(quaternion[0], quaternion[1], quaternion[2], quaternion[3]);
  }

  private updateProps(dtSeconds: number): void {
    MOTOR_INSTANCE_IDS.forEach((motorId, idx) => {
      const rpm = this.telemetry.motors[idx]?.rpm ?? 0;
      const radPerSec = rpm * RPM_TO_RAD_S;

      // prop_N corresponds to motor_N (same index)
      const propId = motorId.replace('motor_', 'prop_');
      const spinDir = PROP_SPIN_DIRECTIONS[propId] ?? +1;

      this.propAngles[propId] = (this.propAngles[propId] ?? 0) + spinDir * radPerSec * dtSeconds;

      const propRi = this.renderer.get(propId);
      if (!propRi) return;

      // Rotate around local Y axis (prop shaft axis)
      propRi.root.rotation.y = this.propAngles[propId];
    });
  }
}