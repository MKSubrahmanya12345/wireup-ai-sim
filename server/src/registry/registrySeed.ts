// server/src/registry/registrySeed.ts
// Seed data for all 9 BOM components in the F450 quad demo build.
// Import this and upsert into Mongo at server boot — or run as a one-shot script.
//
// Specs sourced from:
//   A2212 1000KV  — RCTimer/Emax datasheet
//   BLHeli 30A    — standard BLHeli ESC spec
//   APC 1045      — APC propeller performance data (k_t/k_q from wind tunnel at 10000 RPM)
//   MPU6050       — InvenSense DS-000143 rev 3.2
//   NRF24L01      — Nordic nRF24L01+ PS v1.0
//   3S 2200mAh    — standard 3S LiPo nominal values
//
// positionLocal values are placeholder zeros — Intern 2 overwrites these
// from actual GLB geometry during ingestion. DO NOT treat them as real offsets.
//
// mountPoints on F450_FRAME are the authoritative values from Intern 2's
// server/src/registry/mountPoints/f450Frame.ts — units are metres.

import type { ComponentRegistryEntry } from '../../../shared/contracts';

export const REGISTRY_SEED: ComponentRegistryEntry[] = [

  // ─── F450 Frame ─────────────────────────────────────────────────────────────
  {
    componentId: 'F450_FRAME',
    displayName: 'F450 Quadcopter Frame',
    modelType: 'Frame',
    glbPath: '/assets/models/f450_frame.glb',
    pinout: [], // pure physics body — no electrical pins
    specs: {
      massKg: 0.282,         // bare frame, no components
      armLengthM: 0.225,     // centre to motor mount (450mm diagonal / 2)
      // inertia tensor diagonal (kg·m²) — approximated as thin cross
      ixxKgm2: 0.00292,
      iyyKgm2: 0.00292,
      izzKgm2: 0.00552,
    },
    mountPoints: [
      // These names are the canonical strings — wiring.md and components.md reference these exactly.
      // Offsets in metres from frame geometric centre (origin at CoM).
      { name: 'armFL',  positionLocal: [-0.159,  0.0,  0.159] },
      { name: 'armFR',  positionLocal: [ 0.159,  0.0,  0.159] },
      { name: 'armBL',  positionLocal: [-0.159,  0.0, -0.159] },
      { name: 'armBR',  positionLocal: [ 0.159,  0.0, -0.159] },
      { name: 'center', positionLocal: [ 0.0,    0.02,  0.0 ] }, // top deck, 20mm above CoM
      { name: 'bottom', positionLocal: [ 0.0,   -0.02,  0.0 ] }, // bottom deck
    ],
  },

  // ─── A2212 1000KV Brushless Motor ────────────────────────────────────────────
  {
    componentId: 'A2212_1000KV',
    displayName: 'A2212 1000KV Brushless Motor',
    modelType: 'BrushlessMotor',
    glbPath: '/assets/models/a2212_motor.glb',
    pinout: [
      { name: 'POWER', kind: 'pwm', positionLocal: [0, 0, 0] }, // 3-phase from ESC
    ],
    specs: {
      kv: 1000,           // RPM/V
      maxCurrentA: 12,
      internalResistanceOhm: 0.12,
      noLoadCurrentA: 0.5,
      maxPowerW: 130,
      weightG: 47,
    },
    mountPoints: [
      { name: 'shaft', positionLocal: [0, 0.023, 0] }, // prop shaft, 23mm above motor base
    ],
  },

  // ─── BLHeli 30A ESC ──────────────────────────────────────────────────────────
  {
    componentId: 'BLHELI_30A',
    displayName: 'BLHeli 30A ESC',
    modelType: 'ESC',
    glbPath: '/assets/models/blheli_30a.glb',
    pinout: [
      { name: 'SIG',   kind: 'pwm',     positionLocal: [0, 0, 0] }, // PWM signal in from ESP32
      { name: 'VBAT',  kind: 'digital', positionLocal: [0, 0, 0] }, // battery positive
      { name: 'OUT',   kind: 'pwm',     positionLocal: [0, 0, 0] }, // 3-phase out to motor
    ],
    specs: {
      continuousCurrentA: 30,
      burstCurrentA: 40,
      inputVoltageMinV: 7.4,   // 2S
      inputVoltageMaxV: 14.8,  // 4S
      pwmInputMinUs: 1000,     // us — maps to 0% throttle
      pwmInputMaxUs: 2000,     // us — maps to 100% throttle
      // Slew rate: Intern 1 uses this to limit throttle change per tick
      // Value: max throttle fraction change per second (0→1 in 0.15s = ~6.67/s)
      slewRatePerSec: 6.67,
      weightG: 24,
    },
  },

  // ─── APC 1045 Propeller (CW) ─────────────────────────────────────────────────
  // k_t and k_q derived from APC 10x4.5 wind tunnel data at ~8000–10000 RPM
  // thrust = k_t * rpm²  (Newtons, rpm in rev/s)
  // drag torque = k_q * rpm²  (Newton-metres, rpm in rev/s)
  {
    componentId: 'PROP_1045_CW',
    displayName: 'APC 1045 Propeller (Clockwise)',
    modelType: 'Propeller',
    glbPath: '/assets/models/prop_1045_cw.glb',
    pinout: [], // receives RPM from motor via direct component linkage, not GPIO
    specs: {
      diameterIn: 10,
      pitchIn: 4.5,
      // k_t in N/(rev/s)² — APC 10x4.5 at standard air density
      kT: 1.4865e-7,
      // k_q in N·m/(rev/s)²
      kQ: 2.9250e-9,
      spinDirection: 1,   // +1 = CW when viewed from above
      weightG: 16,
    },
  },

  // ─── APC 1045 Propeller (CCW) ────────────────────────────────────────────────
  {
    componentId: 'PROP_1045_CCW',
    displayName: 'APC 1045 Propeller (Counter-Clockwise)',
    modelType: 'Propeller',
    glbPath: '/assets/models/prop_1045_ccw.glb',
    pinout: [],
    specs: {
      diameterIn: 10,
      pitchIn: 4.5,
      kT: 1.4865e-7,
      kQ: 2.9250e-9,
      spinDirection: -1,  // -1 = CCW when viewed from above
      weightG: 16,
    },
  },

  // ─── ESP32 DevKit ────────────────────────────────────────────────────────────
  {
    componentId: 'ESP32_DEVKIT',
    displayName: 'ESP32 DevKit V1',
    modelType: 'ESP32',
    glbPath: '/assets/models/esp32_devkit.glb',
    pinout: [
      { name: 'VIN',    kind: 'digital', positionLocal: [0, 0, 0] },
      { name: 'GPIO13', kind: 'pwm',     positionLocal: [0, 0, 0] }, // ESC 1 signal
      { name: 'GPIO12', kind: 'pwm',     positionLocal: [0, 0, 0] }, // ESC 2 signal
      { name: 'GPIO14', kind: 'pwm',     positionLocal: [0, 0, 0] }, // ESC 3 signal
      { name: 'GPIO27', kind: 'pwm',     positionLocal: [0, 0, 0] }, // ESC 4 signal
      { name: 'SDA',    kind: 'i2c',     positionLocal: [0, 0, 0] }, // MPU6050
      { name: 'SCL',    kind: 'i2c',     positionLocal: [0, 0, 0] },
      { name: 'MISO',   kind: 'spi',     positionLocal: [0, 0, 0] }, // NRF24L01
      { name: 'MOSI',   kind: 'spi',     positionLocal: [0, 0, 0] },
      { name: 'SCK',    kind: 'spi',     positionLocal: [0, 0, 0] },
      { name: 'GPIO4',  kind: 'digital', positionLocal: [0, 0, 0] }, // NRF24 CE
      { name: 'GPIO5',  kind: 'digital', positionLocal: [0, 0, 0] }, // NRF24 CSN
    ],
    specs: {
      logicVoltageV: 3.3,
      operatingVoltageV: 5.0,  // via VIN pin through onboard regulator
      maxCurrentMa: 500,
      pwmFreqHz: 50,           // standard servo/ESC PWM frequency
    },
  },

  // ─── MPU6050 IMU ─────────────────────────────────────────────────────────────
  {
    componentId: 'MPU6050',
    displayName: 'MPU6050 6-Axis IMU',
    modelType: 'MPU6050',
    glbPath: '/assets/models/mpu6050.glb',
    pinout: [
      { name: 'VCC', kind: 'digital', positionLocal: [0, 0, 0] },
      { name: 'SDA', kind: 'i2c',     positionLocal: [0, 0, 0] },
      { name: 'SCL', kind: 'i2c',     positionLocal: [0, 0, 0] },
    ],
    specs: {
      i2cAddress: 0x68,
      accelRangeG: 8,          // ±8g default range
      gyroRangeDps: 500,       // ±500°/s default range
      accelSensitivity: 4096,  // LSB/g at ±8g
      gyroSensitivity: 65.5,   // LSB/(°/s) at ±500°/s
      supplyVoltageV: 3.3,
    },
  },

  // ─── NRF24L01 Transceiver ────────────────────────────────────────────────────
  {
    componentId: 'NRF24L01',
    displayName: 'NRF24L01 2.4GHz Transceiver',
    modelType: 'NRF24L01',
    glbPath: '/assets/models/nrf24l01.glb',
    pinout: [
      { name: 'VCC',      kind: 'digital', positionLocal: [0, 0, 0] },
      { name: 'CE',       kind: 'digital', positionLocal: [0, 0, 0] },
      { name: 'CSN',      kind: 'digital', positionLocal: [0, 0, 0] },
      { name: 'SPI_SCK',  kind: 'spi',     positionLocal: [0, 0, 0] },
      { name: 'SPI_MOSI', kind: 'spi',     positionLocal: [0, 0, 0] },
      { name: 'SPI_MISO', kind: 'spi',     positionLocal: [0, 0, 0] },
    ],
    specs: {
      supplyVoltageV: 3.3,
      frequencyMhz: 2400,
      maxDataRateKbps: 2000,
      // v1: perfect lossless link assumed — these are here for future packet-loss modeling
      txPowerDbm: 0,
      rxSensitivityDbm: -94,
    },
  },

  // ─── 3S 2200mAh LiPo ─────────────────────────────────────────────────────────
  {
    componentId: 'LIPO_3S_2200',
    displayName: '3S 2200mAh LiPo Battery',
    modelType: 'LiPoBattery',
    glbPath: '/assets/models/lipo_3s_2200.glb',
    pinout: [
      { name: 'VBAT+', kind: 'digital', positionLocal: [0, 0, 0] },
      { name: 'VBAT-', kind: 'digital', positionLocal: [0, 0, 0] },
    ],
    specs: {
      cellCount: 3,
      nominalVoltageV: 11.1,   // 3 × 3.7V
      fullyChargedV: 12.6,     // 3 × 4.2V
      capacityMah: 2200,
      cRating: 25,             // 25C continuous → 55A max
      weightG: 178,
      // v1: fixed nominal voltage — sag modeling is post-demo
    },
  },

  // ─── 5V BEC ───────────────────────────────────────────────────────────────────
  {
    componentId: 'BEC_5V',
    displayName: '5V BEC (Battery Eliminator Circuit)',
    modelType: 'BEC',
    glbPath: '/assets/models/bec_5v.glb',
    pinout: [
      { name: 'VIN',  kind: 'digital', positionLocal: [0, 0, 0] }, // from LiPo
      { name: 'VOUT', kind: 'digital', positionLocal: [0, 0, 0] }, // regulated 5V out
    ],
    specs: {
      inputVoltageMinV: 7.4,
      inputVoltageMaxV: 26.0,
      outputVoltageV: 5.0,
      maxCurrentA: 3.0,
      efficiencyPct: 85,
    },
  },

];