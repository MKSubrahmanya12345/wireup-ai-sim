# Wiring — F450 Quadcopter Demo Build

<!-- 
  Source of truth for all electrical connections in this build.
  Parsed by shared/parseWiring.ts → Netlist at sim bootstrap.
  Pin names must exactly match PinDefinition.name in the component registry.
  Instance IDs must exactly match components.md.
  DO NOT hand-edit the parsed Netlist — edit this file.
-->

| From Instance | From Pin | To Instance | To Pin |
|---|---|---|---|
| nrf24_rx_1   | SPI_MISO  | esp32_1     | MISO       |
| nrf24_rx_1   | SPI_MOSI  | esp32_1     | MOSI       |
| nrf24_rx_1   | SPI_SCK   | esp32_1     | SCK        |
| nrf24_rx_1   | CE        | esp32_1     | GPIO4      |
| nrf24_rx_1   | CSN       | esp32_1     | GPIO5      |
| esp32_1      | SDA       | mpu6050_1   | SDA        |
| esp32_1      | SCL       | mpu6050_1   | SCL        |
| esp32_1      | GPIO13    | esc_1       | SIG        |
| esp32_1      | GPIO12    | esc_2       | SIG        |
| esp32_1      | GPIO14    | esc_3       | SIG        |
| esp32_1      | GPIO27    | esc_4       | SIG        |
| esc_1        | OUT       | motor_1     | POWER      |
| esc_2        | OUT       | motor_2     | POWER      |
| esc_3        | OUT       | motor_3     | POWER      |
| esc_4        | OUT       | motor_4     | POWER      |
| lipo_1       | VBAT+     | bec_1       | VIN        |
| lipo_1       | VBAT+     | esc_1       | VBAT       |
| lipo_1       | VBAT+     | esc_2       | VBAT       |
| lipo_1       | VBAT+     | esc_3       | VBAT       |
| lipo_1       | VBAT+     | esc_4       | VBAT       |
| bec_1        | VOUT      | esp32_1     | VIN        |
| bec_1        | VOUT      | mpu6050_1   | VCC        |
| bec_1        | VOUT      | nrf24_rx_1  | VCC        |