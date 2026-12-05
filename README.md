# auroraos-all — AuroraOS 全功能方形闹钟伪装板（96 × 96 mm · 6 层）

> 把 **[AuroraOS](https://github.com/JenTsao/AuroraOS)** 的全部硬件能力（**除健康/心率**）塞进一块 **≤100 mm 的方形"闹钟"伪装板**：`STM32H743ZIT6` + `ESP32-S3-N16R8`（Wi-Fi / BLE / 云端 AI 通道）+ `CC1101` Sub-GHz + `PN5321` NFC + `LAN8720A` 100M 以太网 + `OV2640` 摄像头 + 3.5" 屏，全部**芯片级板载直焊**。
> 本工程的 **原理图、6 层 PCB 的元件摆放与走线** 由 AI Agent 通过嘉立创 EDA 专业版 CLI（`lceda-pro invoke`）驱动 EDA API 自动完成，脚本全部开源在 [`tools/`](tools/)。

[![PCB DRC](https://img.shields.io/badge/PCB_DRC-0_Errors_/_0_Ratlines-brightgreen.svg)](#4-验证状态)
[![Layers](https://img.shields.io/badge/Stackup-6_Layers_96x96mm-blue.svg)](docs/04-pcb-stackup-and-manufacturing.md)
[![MCU](https://img.shields.io/badge/MCU-STM32H743ZIT6_+_ESP32--S3-orange.svg)](docs/01-hardware-architecture.md)
[![Firmware](https://img.shields.io/badge/Firmware-ELF_builds,_not_yet_run_on_hardware-yellow.svg)](docs/05-firmware-bringup-guide.md)

![PCB preview](docs/images/pcb_top_preview.webp)

---

## 1. 核心规格

| 项目 | 规格 |
| --- | --- |
| **板卡形态** | **96 × 96 mm** 圆角正方形 **6 层 PCB**（推荐 `JLC06161H-3313`，1.6 mm；4× M2.5 接地安装孔） |
| **主控** | `STM32H743ZIT6`（Cortex-M7F 480 MHz，2 MB Flash / 1 MB RAM） |
| **无线协处理 / AI 通道** | `ESP32-S3-WROOM-1-N16R8`（Wi-Fi + BLE 5；`SPI4` 数据面 + `USART2` 控制面 + `ESP_AI_RDY` 握手，预留云端 AI API） |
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

## 2. 仓库结构

```text
auroraos-all/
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
│   └── InteractiveBOM_auroraos-all_V1.0.html.zip
├── firmware/
│   ├── CMakeLists.txt                        # 独立可复现的 Cortex-M7 构建脚本
│   ├── bsp/ {board.h, autoconf.h, stm32h743_uart.c, linker_stm32h743_clock.ld}
│   └── release/ {*.elf, *.bin, *.hex, *.map, MANIFEST.json, SHA256SUMS.txt, *_v1.0.zip}
└── tools/                                    # AI Agent 驱动 EDA 的脚本（见第 5 节）
    ├── ai-placement/    # 元件摆放 / 网表同步
    ├── ai-routing/      # 自动布线、孤立线头清理、DRC 验证
    ├── eda-export/      # 通过 CLI 导出生产文件
    └── scripts/         # 网表 → 引脚表 / board.h / BOM 文档生成器
```

## 3. 快速开始

### 3.1 打板 / SMT

1. 上传 `manufacturing/Gerber_auroraos-all_6L_V1.0.zip` 到嘉立创下单，**6 层 · `JLC06161H-3313` · 1.6 mm · 绿色阻焊 · 沉金**（详见 [docs/04](docs/04-pcb-stackup-and-manufacturing.md)）。
2. SMT：`manufacturing/BOM_auroraos-all_V1.0.xlsx` + `PickAndPlace_auroraos-all_V1.0.xlsx`（**双面贴片**，238 件在底层）。

### 3.2 固件

```bash
STM32_Programmer_CLI -c port=SWD -w firmware/release/auroraos_clock_stm32h743.elf -v -rst
```

串口 Shell：`J6`，`USART1`（`PA9`/`PA10`）**115200 8N1**。详见 [docs/05](docs/05-firmware-bringup-guide.md)。

### 3.3 常用连接器

| 位号 | 用途 |
| --- | --- |
| `J1` / `J2` | USB-C Device(充电/DFU) / USB Host |
| `J3` | 1S 锂电池（PH2.0 4P：`VBAT_LI`/GND） |
| `J4` | TF 卡 |
| `J5` | SWD（3V3 / SWDIO / SWCLK / NRST / GND） |
| `J6` | 主控串口（3V3 / TX / RX / GND） |
| `J7` | ESP32-S3 调试串口 |
| `J8` | 10P 超薄以太网 |
| `J9` / `J10` | OV2640 24P FPC / 3.5" 屏+触摸 14P FPC |
| `J11` | 喇叭 PH2.0 |
| `J12` | I2C1 扩展（3V3 / SCL / SDA / GND，可接 SSD1306 调试屏） |

## 4. 验证状态

| 项目 | 结果 | 依据 |
| --- | --- | --- |
| 原理图 | 6 页，259 器件 / 204 网络，0 错误 / 0 悬空 / 0 短路（69 个 NC 引脚已标记） | EDA 内 DRC |
| PCB DRC（严格） | **`true`，0 错误** | `pcb_Drc.check(true,false,false)` |
| 飞线 / 未布线网络 | **0** | `PCB_Info`：`网络 总计 204, 未布线 0` |
| 固件 | **仅编译链接通过**（ELF 入口 `0x08000040`，text 64.8 KB / data 6.4 KB / bss 44.5 KB） | `arm-none-eabi-size` |
| **未验证** | 整板**未经实物打样**；固件**未在本板运行**；屏幕/摄像头/射频/以太网/AI 云端的驱动**尚未实现**；PCB 的信号完整性/阻抗/RF 匹配**未做仿真** | — |

> ⚠️ **下单前请务必**：① 在嘉立创下单页做 DFM；② 核对 `J9`/`J10` 的 FPC 引脚定义与所购屏幕/摄像头模组一致；③ 核对 `A1251WR-S-10P` 与你的网口线序；④ RF 匹配网络（CC1101 / PN5321 / LAN8720A）按实测微调。

## 5. AI Agent 工作流（`tools/`）

整个设计由 AI 通过 `lceda-pro invoke --session <id> --code-file <js>` 调用 EDA API 完成：

1. **原理图**：按页添加器件 / 网络 / NC 标识，EDA 内 DRC 迭代到 0 错误。
2. **PCB 摆放**：[`tools/ai-placement/`](tools/ai-placement/) — 网表同步、259 个元件分顶/底层摆放。
3. **布线**：[`tools/ai-routing/`](tools/ai-routing/) — 自研 4 mil 栅格双向 A\* + "单调原子交换"重布线（失败自动回滚）+ 孤立线头清理，开放网络数 15 → 13 → 8 → 3 → 1 → **0**；最后 `rebuildAllCopperRegions()` 重建 5 个铺铜区并 `save()`。
4. **导出与文档**：[`tools/eda-export/`](tools/eda-export/)（Gerber/BOM/坐标/网表/PDF/STEP 等）、[`tools/scripts/`](tools/scripts/)（从网表生成引脚表、`board.h`、BOM 文档）。

> 这些脚本里写有本工程的 UUID / 图元 ID，是**留档与复盘用**，不是通用即插即用工具；`eda-export` 的两个脚本可通用（传入 `-SessionId`）。

重新生成引脚文档与 `board.h`：

```bash
python tools/scripts/gen_docs.py
```

## 6. 已知问题与风险

- AI 云端 API：硬件通道已留，**软件未做**。
- 整板为 AI 生成的首版设计，**未经人工 Layout 评审**；高速 / RF / 电源部分建议由有经验的工程师复核。
- 默认 DRC 规则集为 `JLCPCB Capability (Two Layers Board)`，对 6 层板偏保守，通过不代表满足阻抗/EMC 要求。
- 3D STEP 只包含已绑定 STEP 模型的元件。
- 本仓库（硬件工程、文档与工具脚本）以 **Apache-2.0** 开源，见 [`LICENSE`](LICENSE)；[AuroraOS 内核源码](https://github.com/JenTsao/AuroraOS)许可以其仓库为准。
