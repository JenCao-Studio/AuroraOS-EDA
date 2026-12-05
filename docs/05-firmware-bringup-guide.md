# 05 - 固件首次上电与调试指南

> **状态**：`firmware/release/auroraos_clock_stm32h743.elf` 为 **AuroraOS July 微内核 + 串口 Shell + lwIP/防火墙/HIDS 等内核服务**的编译产物，**仅验证过编译与链接，尚未在本板硬件上运行**。屏幕、摄像头、射频、AI 云端等驱动尚未实现。

## 1. 烧录

- **SWD（`J5` 6P）**：
  ```bash
  STM32_Programmer_CLI -c port=SWD -w firmware/release/auroraos_clock_stm32h743.elf -v -rst
  ```
- **USB DFU（`J1`）**：按住 `SW5`（Boot0）上电或按 `SW4`（Reset）→ 用 STM32CubeProgrammer 选 USB 烧录 `.hex`。

## 2. 串口 Shell

`J6` 4P 串口，`USART1`（`PA9`=TX，`PA10`=RX，AF7），**115200 8N1**。上电应输出 July 内核启动日志。

## 3. 上电自检清单（建议顺序）

1. 不装电池，仅接 `J1`：测 `VBUS_IN`、`VSYS`、`3V3_SYS`（应为 3.3 V）。
2. `PGOOD`/`CHG_STAT` 电平正常后再装 1S 锂电池。
3. 拉高 `EN_3V3_RF`（`PE8`）测 `3V3_RF`；拉高 `EN_5V`（`PE10`）测 `5V_SW`。
4. 读 I2C1 总线：应见 `0x23`（BH1750）、`0x35`（ATECC608B）、`0x44`（SHT40）、`0x68`（DS3231）、`0x6A`（LSM6DS3）。
5. 读 `W25Q128JVSIQ` JEDEC ID（`EF 40 18`）。
6. LAN8720A：读 PHY ID（MDIO，`0x0007C0Fx`）。
7. `CC1101` 读 `PARTNUM`/`VERSION`；`PN5321` 读固件版本。
8. ESP32-S3：`PD7`(`ESP_EN`) 复位，`PG4`(`ESP_BOOT`) 拉低进下载模式，`USART2` 通信。

## 4. 重新构建

```powershell
$env:Path = "<arm-gnu-toolchain>\bin;<cmake>\bin;<ninja>;" + $env:Path
cmake -S firmware -B build -G Ninja -DCMAKE_SYSTEM_NAME=Generic -DCMAKE_SYSTEM_PROCESSOR=arm `
  -DCMAKE_TRY_COMPILE_TARGET_TYPE=STATIC_LIBRARY `
  -DCMAKE_C_COMPILER=arm-none-eabi-gcc -DCMAKE_CXX_COMPILER=arm-none-eabi-g++ -DCMAKE_ASM_COMPILER=arm-none-eabi-gcc `
  -DAURORAOS_ROOT=<AuroraOS 源码路径，提交 38ae668>
cmake --build build
```

产物：`build/auroraos_clock_stm32h743.{elf,bin,hex,map}`；SHA-256 见 `firmware/release/SHA256SUMS.txt`。

## 5. 下一步固件工作（尚未做）

| 项目 | 说明 |
| --- | --- |
| 时钟树 | HSE 25 MHz → PLL 480 MHz（当前仍为 HSI 64 MHz） |
| 屏幕驱动 | 3.5" SPI TFT + `CST816S`/同类 I2C 触摸，需确认屏幕驱动 IC 型号 |
| 音频 | SAI/I2S：`MAX98357A` / `INMP441` |
| 网络 | RMII + LAN8720A → lwIP netif |
| ESP32-S3 | `USART2` HCI/控制 + `SPI4` 数据面 |
| 云端 AI | `KEY_AI_WAKE` → 录音 → ESP32 → 云端 API（AuroraOS `ai/february`），**API 本身尚未做** |
