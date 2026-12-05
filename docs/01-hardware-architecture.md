# 01 - 硬件架构

## 1. 设计目标

把 AuroraOS 的**全部硬件能力（除健康/心率）**塞进一块 **≤100 mm 的方形"闹钟"伪装板**：正面是 3.5 寸闹钟屏，内部是双核 AI 终端 + 全频段射频 + 有线网口 + 摄像头 + 安全芯片。所有射频/NFC/以太网均为**芯片级板载直焊**，无外挂模块。

## 2. 系统框图

```mermaid
flowchart LR
  subgraph PWR[电源树]
    USBC1[J1 USB-C Device/充电/DFU] --> BQ[BQ24075 Power-Path]
    BAT[1S Li-ion] <--> BQ
    BQ --> VSYS
    VSYS --> B1[TLV62569 -> 3V3_SYS 2A]
    VSYS --> B2[TLV62569 -> 3V3_RF 2A, EN_3V3_RF]
    VSYS --> BST[TPS61022 -> 5V_SW 2A, EN_5V]
    BST --> HOST[SY6280AAC 1A -> J2 USB Host]
    BST --> AMP[MAX98357A]
    BST --> LED[5V_LED -> WS2812B x8]
  end
  subgraph CORE[计算]
    MCU[STM32H743ZIT6<br/>July 微内核]
    QSPI[(W25Q128JVSIQ 16MB)]
    TF[(TF-01A MicroSD 4-bit)]
    SE[ATECC608B-TNGTLSS-G]
    MCU --- QSPI
    MCU --- TF
    MCU --- SE
  end
  subgraph RADIO[无线 / 网络]
    ESP[ESP32-S3-WROOM-1-N16R8<br/>Wi-Fi + BLE5]
    CC[CC1101 Sub-GHz + IPEX]
    NFC[PN5321A3HN 13.56MHz + IPEX]
    ETH[LAN8720A + H1102NLT -> J8 10P]
    MCU -- "SPI4 + USART2 + RDY" --- ESP
    MCU -- SPI2 --- CC
    MCU -- SPI5 --- NFC
    MCU -- RMII --- ETH
  end
  subgraph HMI[人机交互]
    LCD[3.5in SPI TFT + I2C 触摸 J10]
    CAM[OV2640 DVP J9]
    MIC[INMP441]
    SPK[MAX98357A + 喇叭]
    KEYS[AI 唤醒键 SW1 / Snooze / Func / EC11 / Reset / Boot0]
    MCU --- LCD
    MCU --- CAM
    MCU --- MIC
    MCU --- SPK
    MCU --- KEYS
  end
  subgraph SENS[时钟与传感]
    RTC[DS3231MZ + CR1220]
    ENV[SHT40 / BH1750 / LSM6DS3]
    MCU --- RTC
    MCU --- ENV
  end
```

## 3. 关键器件

| 子系统 | 器件 | 说明 |
| --- | --- | --- |
| 主控 | `STM32H743ZIT6` | Cortex-M7F 480 MHz，2 MB Flash / 1 MB RAM，运行 AuroraOS July 微内核 |
| 无线协处理 | `ESP32-S3-WROOM-1-N16R8` | 16 MB Flash + 8 MB PSRAM；Wi-Fi + BLE 5；**SPI4 高速数据通道 + USART2 控制通道 + `ESP_AI_RDY` 握手**，为后续云端 AI API（AuroraOS `ai/february`）预留 |
| Sub-GHz | `CC1101RGPR` + 26 MHz + LC 巴伦 | 隐藏 `IPEX-1`（`AE1`） |
| NFC | `PN5321A3HN` + 27.12 MHz + EMC 滤波 | 隐藏 `IPEX-1`（`AE2`） |
| 有线网络 | `LAN8720A` + 50 MHz 有源晶振 + `H1102NLT` | 超薄 10P `A1251WR-S-10P`（`J8`）输出 100M 以太网 |
| 安全 | `ATECC608B-TNGTLSS-G` | I2C 硬件加密 / TLS 预置证书 |
| 存储 | `W25Q128JVSIQ`（QSPI）+ `TF-01A`（SDMMC1 4-bit） | LittleFS / 字库 / OTA / 音频 |
| 显示 | 3.5" SPI TFT + I2C 电容触摸 | `J10` 14P 0.5 mm FPC |
| 摄像头 | `OV2640` | `J9` 24P DVP FPC（DCMI） |
| 音频 | `MAX98357A`（3 W）+ `INMP441` + `MLT-7525` | SAI / I2S；PH2.0 喇叭口 `J11` |
| USB | 双 USB-C | `J1` Device/充电/DFU；`J2` Host（`SY6280AAC` 1 A 限流，可接 RTL8187L / RTL8812AU） |
| 电源 | `BQ24075` + 2×`TLV62569` + `TPS61022` | 插拔不断电；`3V3_SYS` / `3V3_RF` 分域；`5V_SW` 可控 |
| 时钟与传感 | `DS3231MZ`、`SHT40`、`BH1750FVI`、`LSM6DS3TR-C` | I2C1 无地址冲突 |
| 氛围灯 | 8× `WS2812B-2020` | `SN74AHCT1G125` 电平转换 + `SI2301/SI2302` 零漏电开关 |
| 交互 | `SW1` 一键 AI 唤醒 / `SW2` Snooze / `SW3` Func / `EC11` / `SW4` Reset / `SW5` Boot0 | `SW1` 接 `PA0-WKUP`，可从 Standby 唤醒 |

## 4. 一键 AI 唤醒（Push-to-Talk）

`SW1`（侧边）→ `KEY_AI_WAKE` → `PA0-WKUP`。按下即可：① 把 MCU 从 Standby 唤醒；② 拉起 `INMP441` 采集；③ 通过 `SPI4` 把音频流交给 ESP32-S3 经 Wi-Fi 送往云端 AI API；④ 回复经 `MAX98357A` 播放。

> **状态说明**：硬件通道（引脚、总线、握手线）已全部连通并通过 DRC；云端 API 的固件实现**尚未编写**（用户确认"外接 API 还没做，但硬件要留"）。

## 5. 刻意取舍

- **无健康/PPG**：按需求去掉心率模块。
- **I2C 地址**：`ATECC608B-TNGTLS` 7 位地址 `0x35`（8 位 `0x6A`），`LSM6DS3` 7 位 `0x6A`，二者不冲突。
- **RF 供电隔离**：`3V3_RF` 独立 Buck + 独立内层电源平面，与 `3V3_SYS` 分域，降低数字噪声对 CC1101/PN5321/LAN8720A 的影响。
