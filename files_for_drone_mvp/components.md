# Components — F450 Quadcopter Demo Build

<!--
  Source of truth for all component instances and their placement in this build.
  Parsed by Intern 2's parseComponents.ts → ComponentInstance[] at sim bootstrap.
  Mount point names (armFL, armFR, armBL, armBR, center, bottom) must exactly match
  MountPoint.name values defined in Intern 2's F450_FRAME registry entry.
  Instance IDs must exactly match wiring.md.
  BLOCKED: mount point names are provisional — confirm with Intern 2 milestone 1
  before treating armFL/armFR/armBL/armBR/center/bottom as final.
-->

| Instance     | Type          | Mounted On | Mount Point |
|---|---|---|---|
| frame_1      | F450_FRAME    | —          | —           |
| motor_1      | A2212_1000KV  | frame_1    | armFL       |
| motor_2      | A2212_1000KV  | frame_1    | armFR       |
| motor_3      | A2212_1000KV  | frame_1    | armBL       |
| motor_4      | A2212_1000KV  | frame_1    | armBR       |
| esc_1        | BLHELI_30A    | frame_1    | armFL       |
| esc_2        | BLHELI_30A    | frame_1    | armFR       |
| esc_3        | BLHELI_30A    | frame_1    | armBL       |
| esc_4        | BLHELI_30A    | frame_1    | armBR       |
| prop_1       | PROP_1045_CW  | motor_1    | shaft       |
| prop_2       | PROP_1045_CCW | motor_2    | shaft       |
| prop_3       | PROP_1045_CCW | motor_3    | shaft       |
| prop_4       | PROP_1045_CW  | motor_4    | shaft       |
| esp32_1      | ESP32_DEVKIT  | frame_1    | center      |
| mpu6050_1    | MPU6050       | frame_1    | center      |
| nrf24_rx_1   | NRF24L01      | frame_1    | center      |
| lipo_1       | LIPO_3S_2200  | frame_1    | bottom      |
| bec_1        | BEC_5V        | frame_1    | bottom      |