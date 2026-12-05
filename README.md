# auroraos-all — AuroraOS 全功能方形闹钟伪装板（96 × 96 mm · 6 层）

> 把 **[AuroraOS](https://github.com/JenTsao/AuroraOS)** 的全部硬件能力（**除健康/心率**）塞进一块 **≤100 mm 的方形"闹钟"伪装板**：`STM32H743ZIT6` + `ESP32-S3-N16R8`（Wi-Fi / BLE / 云端 AI 通道）+ `CC1101` Sub-GHz + `PN5321` NFC + `LAN8720A` 100M 以太网 + `OV2640` 摄像头 + 3.5" 屏，全部**芯片级板载直焊**，无外挂模块。
> 本工程的 **原理图、6 层 PCB 的元件摆放与走线** 由 AI Agent 通过嘉立创 EDA 专业版 CLI（`lceda-pro invoke`）驱动 EDA API 自动完成，脚本全部开源在 [`tools/`](tools/)。

[![PCB DRC](https://img.shields.io/badge/PCB_DRC-0_Errors_/_0_Ratlines-brightgreen.svg)](#9-验证状态)
[![Layers](https://img.shields.io/badge/Stackup-6_Layers_96x96mm-blue.svg)](#4-pcb-与叠层)
[![MCU](https://img.shields.io/badge/MCU-STM32H743ZIT6_+_ESP32--S3-orange.svg)](#2-系统架构)
[![Firmware](https://img.shields.io/badge/Firmware-ELF_builds,_not_yet_run_on_hardware-yellow.svg)](#9-验证状态)
[![License](https://img.shields.io/badge/License-Apache_2.0-green.svg)](#11-许可)
[![Release](https://img.shields.io/badge/Release-V1.0-8A2BE2.svg)](https://github.com/JenCao-Studio/AuroraOS-EDA/releases/tag/V1.0)

![PCB preview](docs/images/pcb_top_preview.webp)

---

## 1. 核心规格

| 项目 | 规格 |
| --- | --- |
| **板卡形态** | **96 × 96 mm** 圆角正方形 **6 层 PCB**（推荐 `JLC06161H-3313`，1.6 mm；4× M2.5 接地安装孔 `(±42, ±42) mm`） |
| **主控** | `STM32H743ZIT6`（Cortex-M7F 480 MHz，2 MB Flash / 1 MB RAM），运行 AuroraOS July 微内核 |
| **无线协处理 / AI 通道** | `ESP32-S3-WROOM-1-N16R8`（16 MB Flash + 8 MB PSRAM；Wi-Fi + BLE 5；`SPI4` 数据面 + `USART2` 控制面 + `ESP_AI_RDY` 握手，预留云端 AI API） |
| **一键 AI 唤醒** | 侧边 `SW1` → `PA0-WKUP`（Push-to-Talk，可从 Standby 唤醒） |
| **显示 / 触摸** | 3.5" SPI TFT + I2C 电容触摸（`J10` 14P 0.5 mm FPC） |
| **有线网络** | `LAN8720A` + `H1102NLT` → 超薄 10P 插座 `J8`（100M，RMII） |
| **射频** | `CC1101RGPR` Sub-GHz（`AE1` IPEX）、`PN5321A3HN` NFC 13.56 MHz（`AE2` IPEX） |
| **安全 / 存储** | `ATECC608B-TNGTLSS-G`；`W25Q128JVSIQ` 16 MB QSPI；`TF-01A` MicroSD（SDMMC1 4-bit） |
| **摄像头** | `OV2640`（`J9` 24P DVP FPC，DCMI） |
| **USB** | 双 USB-C：`J1` Device/充电/DFU；`J2` Host（`SY6280AAC` 1 A，可接 RTL8187L / RTL8812AU） |
| **电源** | `BQ24075` Power-Path + 2×`TLV62569`（`3V3_SYS` / `3V3_RF` 各 2 A）+ `TPS61022`（`5V_SW` 2 A）+ `CR1220` RTC 备份 |
| **声音** | `MAX98357A` 3 W + PH2.0 喇叭口 `J11`；`INMP441` MEMS 麦克风；`MLT-7525` 蜂鸣器 |
| **时钟与传感** | `DS3231MZ`、`SHT40`、`BH1750FVI`、`LSM6DS3TR-C` |
| **交互 / 灯光** | `EC11` 编码器、Snooze / Func / Reset / Boot0 按键、8× `WS2812B-2020` |
| **规模** | 259 个元件 / 84 种物料 / 204 个网络 / 1062 焊盘 / 1374 过孔 |

## 2. 系统架构

```mermaid
flowchart LR
  subgraph PWR[电源树]
    USBC1[J1 USB-C Device] --> BQ[BQ24075 Power-Path]
    BAT[1S Li-ion] <--> BQ
    BQ --> B1[TLV62569 → 3V3_SYS 2A]
    BQ --> B2[TLV62569 → 3V3_RF 2A · EN_3V3_RF]
    BQ --> BST[TPS61022 → 5V_SW 2A · EN_5V]
    BST --> HOST[SY6280AAC 1A → J2 USB Host]
  end
  subgraph CORE[计算与存储]
    MCU[STM32H743ZIT6 · July 微内核]
    MCU --- QSPI[(W25Q128 16MB)]
    MCU --- TF[(MicroSD 4-bit)]
    MCU --- SE[ATECC608B]
  end
  subgraph RADIO[无线 / 网络]
    ESP[ESP32-S3-WROOM-1]
    CC[CC1101 Sub-GHz]
    NFC[PN5321 NFC]
    ETH[LAN8720A → J8]
    MCU -- SPI4+USART2+RDY --- ESP
    MCU -- SPI2 --- CC
    MCU -- SPI5 --- NFC
    MCU -- RMII --- ETH
  end
  subgraph HMI[人机交互]
    LCD[3.5in SPI TFT + 触摸 J10]
    CAM[OV2640 DVP J9]
    MIC[INMP441] --> ESP
    SPK[MAX98357A → J11]
    MCU --- LCD & CAM & SPK
  end
  subgraph SENS[时钟与传感]
    RTC[DS3231MZ + CR1220]
    ENV[SHT40 / BH1750 / LSM6DS3]
    MCU --- RTC & ENV
  end
```

### 2.1 计算与存储

| 子系统 | 器件 | 说明 |
| --- | --- | --- |
| 主控 | `STM32H743ZIT6` | Cortex-M7F 480 MHz，2 MB Flash / 1 MB RAM；July 微内核 + Shell + lwIP + 防火墙 + HIDS |
| QSPI Flash | `W25Q128JVSIQ` 16 MB | LittleFS / 字库 / OTA / 音频资源 |
| TF 卡 | `TF-01A`（SDMMC1 4-bit，CD=PC13） | 大容量存储 |
| 安全芯片 | `ATECC608B-TNGTLSS-G` | I2C 硬件加密 / TLS 预置证书 |

### 2.2 无线与网络（全部板载直焊）

| 子系统 | 器件 | 总线 | 天线 |
| --- | --- | --- | --- |
| Wi-Fi / BLE 5 | `ESP32-S3-WROOM-1-N16R8` | `SPI4` 数据面 + `USART2` 控制面 + `ESP_AI_RDY` 握手 | 板载天线（`ESP32_ANT_KEEPOUT` 禁布区，外壳勿用金属覆盖） |
| Sub-GHz | `CC1101RGPR` + 26 MHz + LC 巴伦 | `SPI2` | 隐藏 `IPEX-1`（`AE1`） |
| NFC 13.56 MHz | `PN5321A3HN` + 27.12 MHz + EMC 滤波 | `SPI5` | 隐藏 `IPEX-1`（`AE2`） |
| 100M 以太网 | `LAN8720A` + 50 MHz 有源晶振 + `H1102NLT` | RMII | 超薄 10P `A1251WR-S-10P`（`J8`） |

ESP32-S3 双总线设计：**`SPI4` 为高速数据面**（音频流 / 批量数据），**`USART2` 为控制面**（HCI / 命令），配合 `ESP_AI_RDY` 握手线实现流控，为云端 AI API（AuroraOS `ai/february`）预留完整硬件通道。

### 2.3 电源树

```text
J1 USB-C (VBUS_IN) ──┬── BQ24075 Power-Path ── VSYS
1S Li-ion (J3)  ─────┘         │
                               ├─ TLV62569 → 3V3_SYS (2A)   数字主域
                               ├─ TLV62569 → 3V3_RF (2A)    RF 独立域（EN_3V3_RF = PE8 可控）
                               └─ TPS61022 → 5V_SW  (2A)    EN_5V = PE10 可控
                                              ├─ SY6280AAC (1A 限流) → J2 USB Host
                                              ├─ MAX98357A 功放
                                              └─ 5V_LED → WS2812B ×8
DS3231MZ + CR1220 → RTC 独立备份电源
```

设计要点：**插拔电池/USB 不断电**（Power-Path）；`3V3_RF` 独立 Buck + 独立内层电源平面，与 `3V3_SYS` 分域，降低数字噪声对 CC1101 / PN5321 / LAN8720A 的影响；电源遥测齐全（`CHG_STAT`/`PGOOD`/`VBAT_ADC`）。

### 2.4 一键 AI 唤醒（Push-to-Talk）

`SW1`（侧边）→ `KEY_AI_WAKE` → `PA0-WKUP`，按下即可：

1. 把 MCU 从 **Standby** 唤醒；
2. 拉起 `INMP441` I2S 采集；
3. 经 `SPI4` 把音频流交给 ESP32-S3，通过 Wi-Fi 送往云端 AI API；
4. 回复经 `MAX98357A` 播放。

> **状态**：硬件通道（引脚、总线、握手线）已全部连通并通过 DRC；云端 API 的固件实现**尚未编写**（见 [docs/01](docs/01-hardware-architecture.md)）。

### 2.5 刻意取舍

- **无健康/PPG**：按需求去掉心率模块，伪装形态更彻底。
- **I2C 地址无冲突**：`DS3231` `0x68` · `SHT40` `0x44` · `BH1750` `0x23` · `LSM6DS3` `0x6A`（7 位）· `ATECC608B` `0x35`（7 位）+ OV2640 SCCB，全挂在 I2C1。
- **灯环零漏电**：8× `WS2812B-2020` 经 `SN74AHCT1G125` 电平转换 + `SI2301/SI2302` 开关，关机不漏电。

## 3. 总线映射速查

完整逐引脚表见 [docs/02](docs/02-pinout-and-buses.md)（由网表自动生成，焊盘→网络与 PCB 1:1）。

| 总线 | 引脚 | 外设 |
| --- | --- | --- |
| QUADSPI | PF10(CLK) PG6(CS) PD11/12/PE2/PD13(IO0-3) | `W25Q128JVSIQ` 16 MB |
| SDMMC1 4-bit | PC8-PC12 PD2，CD=PC13 | MicroSD |
| SPI (LCD) | PA5 PB5 PB4 PG9/10/8 PE9(BL) | 3.5" SPI TFT（`J10`） |
| I2C4 (Touch) | PF14 PF15 PG0(INT) PG1(RST) | 电容触摸（`J10` 同 FPC） |
| I2C1 | PB8 PB9 | RTC / 传感 / 加密 / 摄像头 SCCB |
| DCMI | PC6/7 PE0/1/4/5/6 PB6 PE5/6, PCLK=PA6, HS=PA4, VS=PB7, XCLK=PA8 | `OV2640`（`J9` 24P） |
| RMII | PA1 PA2 PC1 PA7 PC4/5 PG11/13/14 PG12(NRST) | `LAN8720A` → `J8` |
| USART2 + SPI4 | PD5 PD6 PD3 PG5 PD7 PG4 / PE11-15 | ESP32-S3 |
| SPI2 | PB10 PB12 PC3 PC2 / PF0 PF1(GDO) | CC1101 |
| SPI5 | PF7 PF6 PF9 PF8 / PF12 PF11 | PN5321 |
| SAI/I2S | PB3 PA15 PB2 PD15 / PD0 PD1 PD4 | MAX98357A / INMP441 |
| USB OTG | PA11 PA12 (`J1` Device) / PB14 PB15 (`J2` Host) | 双 USB-C |
| AI 唤醒 | **PA0-WKUP** | `SW1` Push-to-Talk |
| 其它 GPIO | PE3/PE7 灯环 · PE8/PE10 电源使能 · PA3 蜂鸣器 · PF2/PF3 Snooze/Func · PF4/5/13 EC11 · PB0/PB1/PC0 电源遥测 · PG7 RTC_INT · PG15 IMU_INT1 | |
| 调试 | PA13/PA14 SWD · PA9/PA10 USART1 · NRST · BOOT0(`SW5`) | `J5` 6P / `J6` 4P |

## 4. PCB 与叠层

### 4.1 板级参数（导出自 `PCB_Info`）

| 项目 | 值 |
| --- | --- |
| 外形 | 96.0 × 96.0 mm 圆角正方形 R4 mm，4× M2.5 接地安装孔 |
| 元件 | 259（**顶层 21 / 底层 238**，SMT 需双面贴片） |
| 网络 / 焊盘 / 过孔 | 204（未布线 0）/ 1062 / 1374（全通孔 12/20 mil） |
| 铺铜区域 | 5（`GND` ×3 / `3V3_SYS` / `3V3_RF`） |
| 导线总长 | 390,439 mil |

### 4.2 六层叠层（推荐 `JLC06161H-3313`，1.6 mm）

| 层 | 用途 |
| --- | --- |
| L1 Top | 信号 + `GND` 铺铜（屏、按键、麦克风、灯环等正面器件） |
| L2 Inner1 | **`GND` 完整参考平面**（仅主控右侧拥挤处少量短桥，远离 RF / USB / 以太网） |
| L3 Inner2 | `3V3_SYS` 平面 + 内层信号 |
| L4 Inner3 | `3V3_RF` 平面 + 内层信号（RF 独立供电域） |
| L5 Inner4 | 信号 |
| L6 Bottom | 信号 + `GND` 铺铜（**全部核心芯片**） |

### 4.3 布线规则（严格 DRC，未放宽任何规则）

线间 ≥ 4.02 mil · 线到焊盘/过孔 ≥ 6 mil · 孔到孔 ≥ 11.8 mil · 最小线宽 5 mil · 过孔 12/20 mil。
默认规则集为 `JLCPCB Capability (Two Layers Board)`，以 2 层板能力作保守上限校验；6 层实际工艺（≈3.5 mil）余量更大。详见 [docs/04](docs/04-pcb-stackup-and-manufacturing.md)。

## 5. BOM 与采购

- **84 种物料 / 259 个元件**，全部为立创商城（LCSC）编号，完整清单见 [docs/03](docs/03-bom-and-sourcing.md)（含每行 LCSC 购买链接）。
- SMT 下单直接用 `manufacturing/BOM_auroraos-all_V1.0.xlsx` + `PickAndPlace_auroraos-all_V1.0.xlsx`，**双面贴片**（底层 238 件）。
- 关键长周期/注意件：`STM32H743ZIT6`（LQFP-144）、`ESP32-S3-WROOM-1-N16R8`、`LAN8720A`、`ATECC608B-TNGTLSS-G`、`EC11`（阿尔卑斯）、`A1251WR-S-10P` / FPC 座（超薄件，装壳前确认整机厚度）。

## 6. 仓库结构

```text
auroraos-all/
├── LICENSE                                   # Apache-2.0
├── README.md
├── project/
│   ├── ProPrj_auroraos-all_V1.0.epro2        # 嘉立创 EDA 专业版完整工程（6 页原理图 + 6 层 PCB）
│   └── PCB_Info_auroraos-all.txt             # PCB 统计信息
├── docs/
│   ├── 01-hardware-architecture.md           # 架构、框图、器件、一键 AI 唤醒
│   ├── 02-pinout-and-buses.md                # STM32H743 全引脚 + 各芯片引脚表（由网表生成）
│   ├── 03-bom-and-sourcing.md                # 84 种物料 / 259 件 LCSC 采购清单
│   ├── 04-pcb-stackup-and-manufacturing.md   # 叠层、DRC、嘉立创 6 层下单参数
│   ├── 05-firmware-bringup-guide.md          # 烧录、上电自检清单、重新构建
│   └── images/                               # PCB 与 6 页原理图预览图
├── manufacturing/
│   ├── Gerber_auroraos-all_6L_V1.0.zip
│   ├── BOM_auroraos-all_V1.0.xlsx / .csv
│   ├── PickAndPlace_auroraos-all_V1.0.xlsx / .csv
│   ├── Netlist_auroraos-all_V1.0.enet
│   ├── Schematic_auroraos-all_V1.0.pdf       # 6 页原理图
│   ├── PCB_auroraos-all_V1.0.pdf
│   ├── Model3D_auroraos-all_V1.0.step.zip
│   └── InteractiveBOM_auroraos-all_V1.0.html.zip   # 解压后约 168 MB
├── firmware/
│   ├── CMakeLists.txt                        # 独立可复现的 Cortex-M7 构建脚本
│   ├── bsp/ {board.h, autoconf.h, stm32h743_uart.c, linker_stm32h743_clock.ld}
│   └── release/ {*.elf, *.bin, *.hex, *.map, MANIFEST.json, SHA256SUMS.txt, *_v1.0.zip}
└── tools/                                    # AI Agent 驱动 EDA 的脚本（见第 8 节）
    ├── ai-placement/    # 元件摆放 / 网表同步
    ├── ai-routing/      # 自动布线、孤立线头清理、DRC 验证
    ├── eda-export/      # 通过 CLI 导出生产文件
    └── scripts/         # 网表 → 引脚表 / board.h / BOM 文档生成器
```

生产文件与固件二进制亦可在 [Release V1.0](https://github.com/JenCao-Studio/AuroraOS-EDA/releases/tag/V1.0) 直接下载。

## 7. 快速开始

### 7.1 打板 / SMT

1. 上传 `manufacturing/Gerber_auroraos-all_6L_V1.0.zip` 到嘉立创下单：**6 层 · `JLC06161H-3313` · 1.6 mm · 绿色阻焊 · 沉金**（完整下单参数见 [docs/04](docs/04-pcb-stackup-and-manufacturing.md)）。
2. SMT：`manufacturing/BOM_auroraos-all_V1.0.xlsx` + `PickAndPlace_auroraos-all_V1.0.xlsx`，**双面贴片**。
3. `AE1` / `AE2`（IPEX）需接 Sub-GHz / 13.56 MHz 天线。

### 7.2 烧录固件

```bash
# SWD（J5）
STM32_Programmer_CLI -c port=SWD -w firmware/release/auroraos_clock_stm32h743.elf -v -rst
# 或 USB DFU（J1）：按住 SW5（Boot0）上电，用 STM32CubeProgrammer 烧 .hex
```

串口 Shell：`J6`，`USART1`（`PA9`/`PA10`）**115200 8N1**，上电应输出 July 内核启动日志。

### 7.3 上电自检（建议顺序）

1. 不装电池，仅接 `J1`：测 `VBUS_IN`、`VSYS`、`3V3_SYS`（应为 3.3 V）。
2. `PGOOD`/`CHG_STAT` 电平正常后再装 1S 锂电池。
3. 拉高 `EN_3V3_RF`（PE8）测 `3V3_RF`；拉高 `EN_5V`（PE10）测 `5V_SW`。
4. 读 I2C1：`0x23`(BH1750)、`0x35`(ATECC608B)、`0x44`(SHT40)、`0x68`(DS3231)、`0x6A`(LSM6DS3)。
5. 读 `W25Q128JVSIQ` JEDEC ID（`EF 40 18`）。
6. LAN8720A：MDIO 读 PHY ID（`0x0007C0Fx`）。
7. CC1101 读 `PARTNUM`/`VERSION`；PN5321 读固件版本。
8. ESP32-S3：`PD7`(ESP_EN) 复位，`PG4`(ESP_BOOT) 拉低进下载模式，USART2 通信。

### 7.4 从源码重新构建固件

依赖：`arm-none-eabi-gcc` 13.2.rel1、CMake ≥ 3.20、Ninja，以及 [AuroraOS](https://github.com/JenTsao/AuroraOS) 内核源码树（提交 `38ae668`）。

```powershell
$env:Path = "<arm-gnu-toolchain>\bin;<cmake>\bin;<ninja>;" + $env:Path
cmake -S firmware -B build -G Ninja -DCMAKE_SYSTEM_NAME=Generic -DCMAKE_SYSTEM_PROCESSOR=arm `
  -DCMAKE_TRY_COMPILE_TARGET_TYPE=STATIC_LIBRARY `
  -DCMAKE_C_COMPILER=arm-none-eabi-gcc -DCMAKE_CXX_COMPILER=arm-none-eabi-g++ -DCMAKE_ASM_COMPILER=arm-none-eabi-gcc `
  -DAURORAOS_ROOT=<AuroraOS 源码路径，提交 38ae668>
cmake --build build
```

产物：`build/auroraos_clock_stm32h743.{elf,bin,hex,map}`。当前 release ELF 入口 `0x08000040`，text 64.8 KB / data 6.4 KB / bss 44.5 KB。

### 7.5 连接器速查

| 位号 | 用途 |
| --- | --- |
| `J1` / `J2` | USB-C Device（充电/DFU）/ USB Host（1 A 限流） |
| `J3` | 1S 锂电池（PH2.0 4P） |
| `J4` | TF 卡 |
| `J5` | SWD（3V3 / SWDIO / SWCLK / NRST / GND，6P） |
| `J6` | 主控串口 USART1（3V3 / TX / RX / GND） |
| `J7` | ESP32-S3 调试串口 |
| `J8` | 10P 超薄以太网（`A1251WR-S-10P`） |
| `J9` / `J10` | OV2640 24P FPC / 3.5" 屏+触摸 14P FPC |
| `J11` | 喇叭 PH2.0 |
| `J12` | I2C1 扩展（3V3 / SCL / SDA / GND，可接 SSD1306 调试屏） |

## 8. AI Agent 工作流（`tools/`）

整个设计由 AI 通过 `lceda-pro invoke --session <id> --code-file <js>` 调用 EDA API 完成，分四个阶段：

1. **原理图**：按页添加器件 / 网络 / NC 标识（69 个 NC 引脚全部标记），EDA 内 DRC 迭代到 0 错误。
2. **PCB 摆放** [`tools/ai-placement/`](tools/ai-placement/)：网表同步 → 259 个元件分顶/底层摆放（核心芯片全部放底层正面朝上，顶层仅屏座/按键/麦克风/灯环等）→ 修正跨层飞线。
3. **布线** [`tools/ai-routing/`](tools/ai-routing/)：自研 **4 mil 栅格双向 A\*** + "单调原子交换"重布线（失败自动回滚）+ 孤立线头清理，开放网络数 15 → 13 → 8 → 3 → 1 → **0**；最后 `rebuildAllCopperRegions()` 重建 5 个铺铜区并 `save()`。
4. **导出与文档** [`tools/eda-export/`](tools/eda-export/)（Gerber / BOM / 坐标 / 网表 / PDF / STEP / InteractiveBOM）+ [`tools/scripts/`](tools/scripts/)（从网表生成 [docs/02](docs/02-pinout-and-buses.md) 引脚表、`board.h`、BOM 文档）。

> ⚠️ 这些脚本里写有本工程的 UUID / 图元 ID，是**留档与复盘用**，不是通用即插即用工具；`eda-export` 的两个脚本可通用（传入 `-SessionId`）。

重新生成引脚文档与 `board.h`：

```bash
python tools/scripts/gen_docs.py
```

## 9. 验证状态

| 项目 | 结果 | 依据 |
| --- | --- | --- |
| 原理图 | 6 页，259 器件 / 204 网络，0 错误 / 0 悬空 / 0 短路（69 个 NC 引脚已标记） | EDA 内 DRC |
| PCB DRC（严格） | **`true`，0 错误** | `pcb_Drc.check(true,false,false)` |
| 飞线 / 未布线网络 | **0** | `PCB_Info`：`网络 总计 204, 未布线 0` |
| 固件 | **仅编译链接通过**（ELF 入口 `0x08000040`，text 64.8 KB / data 6.4 KB / bss 44.5 KB） | `arm-none-eabi-size` |
| **未验证** | 整板**未经实物打样**；固件**未在本板运行**；屏幕/摄像头/射频/以太网/AI 云端的驱动**尚未实现**；PCB 的信号完整性/阻抗/RF 匹配**未做仿真** | — |

## 10. 已知问题与风险

- AI 云端 API：硬件通道已留，**软件未做**。
- 整板为 AI 生成的首版设计，**未经人工 Layout 评审**；高速 / RF / 电源部分建议由有经验的工程师复核。
- 默认 DRC 规则集为 `JLCPCB Capability (Two Layers Board)`，对 6 层板偏保守，通过不代表满足阻抗/EMC 要求。
- 3D STEP 只包含已绑定 STEP 模型的元件。
- 当前固件时钟树仍为 HSI 64 MHz，HSE 25 MHz → PLL 480 MHz 待实现（见 [docs/05](docs/05-firmware-bringup-guide.md)）。

> ⚠️ **下单前请务必**：① 在嘉立创下单页做 DFM；② 核对 `J9`/`J10` 的 FPC 引脚定义与所购屏幕/摄像头模组一致；③ 核对 `A1251WR-S-10P` 与你的网口线序；④ RF 匹配网络（CC1101 / PN5321 / LAN8720A）按实测微调。

## 11. 许可

- 本仓库（硬件工程、文档、工具脚本）以 **[Apache-2.0](LICENSE)** 开源。
- [AuroraOS 内核源码](https://github.com/JenTsao/AuroraOS)许可以其自身仓库为准。
