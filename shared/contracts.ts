// shared/contracts.ts
// Single source of truth — imported by client/, server/, and Intern 2's ingestion service.
// DO NOT duplicate these types. DO NOT use `any`.

// ─── Pin types (mirrors Intern 1's PinKind exactly — do not add kinds without updating GPIOBus) ──
export type PinKind = 'digital' | 'pwm' | 'i2c' | 'spi';

export interface PinValue {
  kind: PinKind;
  value: number | Buffer; // number for digital/pwm, Buffer for i2c/spi payloads
}

// ─── Physics contribution (returned by getPhysicsState() on behaviour classes) ──────────────────
// pointLocal: force application point in the component's local frame (matches mount point offset)
// vectorWorld: force vector in world space (Newtons)
// torqueLocal: reaction torque in local frame (Newton-metres) — used for prop drag torque
export interface PhysicsContribution {
  forces?: { pointLocal: [number, number, number]; vectorWorld: [number, number, number] }[];
  torqueLocal?: [number, number, number];
}

// ─── Component Registry ───────────────────────────────────────────────────────────────────────────
// One entry per component *type* (not per instance).
// componentId must match the key Intern 1 uses to look up behaviour classes.
// modelType selects which behaviour class the backend instantiates.
export interface PinDefinition {
  name: string;
  kind: PinKind;
  positionLocal: [number, number, number]; // metres, relative to component origin
}

export interface MountPoint {
  name: string;                                     // e.g. "armFL", "armFR", "armBL", "armBR", "center"
  positionLocal: [number, number, number];           // metres, relative to host component origin
  rotationLocal?: [number, number, number, number];  // quaternion [x,y,z,w], identity if omitted
}

export interface ComponentRegistryEntry {
  componentId: string;        // e.g. "A2212_1000KV" — must match Intern 1's behaviour class registry key
  displayName: string;
  modelType: string;          // e.g. "BrushlessMotor" — selects which ComponentBehaviour class to instantiate
  glbPath: string;            // path served from /assets/models/
  pinout: PinDefinition[];
  specs: Record<string, number>; // kv, kt, kq, capacityMah, nominalVoltage, etc. — whatever the behaviour constructor needs
  mountPoints?: MountPoint[];    // only host components (frames, PCBs) need this
}

// ─── Netlist ──────────────────────────────────────────────────────────────────────────────────────
// Parsed from wiring.md at load time — never hand-typed JSON.
// Intern 1 loops over this to call gpioBus.subscribe().
// pin strings must exactly match PinDefinition.name values in the registry.
export interface NetlistConnection {
  from: { instanceId: string; pin: string };
  to:   { instanceId: string; pin: string };
}
export type Netlist = NetlistConnection[];

// ─── Component Instance ───────────────────────────────────────────────────────────────────────────
// Spatial placement — distinct from wiring (electrical).
// Produced by Intern 2's placement UI; consumed read-only by Subbu's renderer and Intern 1's bootstrap.
// A mounted instance's world position = host world transform × mountPoint.positionLocal.
// A freestanding instance uses transformLocal directly.
export interface ComponentInstance {
  instanceId: string;
  componentId: string; // must match a ComponentRegistryEntry.componentId
  mountedOn?: {
    hostInstanceId: string;
    mountPoint: string; // must match a MountPoint.name on the host's registry entry
  };
  transformLocal?: {
    position: [number, number, number];
    rotation?: [number, number, number, number]; // quaternion [x,y,z,w]
  };
}

// ─── Telemetry ────────────────────────────────────────────────────────────────────────────────────
// Emitted by Intern 1's sim engine over Socket.IO every tick.
// Consumed by Subbu's AnimationDriver — do not redefine on either side.
// motors[] has exactly 4 entries; index 0-3 maps to motor_1 through motor_4 in instance order.
export interface TelemetrySnapshot {
  frame:  { position: [number, number, number]; quaternion: [number, number, number, number] };
  motors: { rpm: number }[]; // 4 entries, ordered motor_1..motor_4
  imu:    { accel: [number, number, number]; gyro: [number, number, number] };
}

// ─── Socket.IO event names ────────────────────────────────────────────────────────────────────────
// Use these constants — never magic-string Socket.IO channels.
export const WS_EVENTS = {
  TELEMETRY:        'telemetry',
  THROTTLE_COMMAND: 'throttle',
  SIM_READY:        'sim:ready',
  SIM_ERROR:        'sim:error',
} as const;
export type WsEvent = typeof WS_EVENTS[keyof typeof WS_EVENTS];