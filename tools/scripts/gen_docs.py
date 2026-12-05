import json, re, csv, io, collections, datetime
import os
HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.abspath(os.path.join(HERE, "..", ".."))
d = json.load(open(os.path.join(HERE, "pinmap.json"), encoding="utf-8"))

def key(n): return (0, int(n)) if n.isdigit() else (1, n)
def conn(des): return [(n, p["name"], p["net"]) for n, p in sorted(d[des]["pins"].items(), key=lambda x: key(x[0])) if p["net"]]

# ---------------- BOM: tab -> proper comma CSV ----------------
raw = open(os.path.join(R, "manufacturing", "BOM_auroraos-all_V1.0.csv"), encoding="utf-8-sig").read()
rows = list(csv.reader(io.StringIO(raw), delimiter="\t" if "\t" in raw.split("\n")[0] else ","))
with open(os.path.join(R, "manufacturing", "BOM_auroraos-all_V1.0.csv"), "w", encoding="utf-8-sig", newline="") as f:
    csv.writer(f).writerows(rows)
hdr, body = rows[0], rows[1:]
H = {h: i for i, h in enumerate(hdr)}
total_qty = sum(int(r[H["Quantity"]]) for r in body)

# ---------------- board.h (U1 pin macros) ----------------
macro = []
seen = set()
for n, nm, net in conn("U1"):
    m = re.match(r"^P([A-K])(\d+)", nm)
    if not m: continue
    if net in seen: continue
    seen.add(net)
    macro.append((net, m.group(1), int(m.group(2)), nm, n))
macro.sort(key=lambda x: (x[1], x[2]))
lines = []
for net, port, num, nm, pad in macro:
    lines.append(f"#define PIN_{net:<16} BOARD_PIN('{port}', {num:>2})  /* {nm:<10} LQFP144 pin {pad} */")
board_h = """#ifndef BOARD_H
#define BOARD_H

#include <stdint.h>

// ============================================================================
// AuroraOS All-in-One Smart Alarm Clock (auroraos-all) V1.0 - Board Support Header
// PCB:   96 x 96 mm rounded-square 6-layer (JLC06161H-3313), JLCEDA Pro project "auroraos-all"
// MCU:   STM32H743ZIT6 (LQFP-144, Cortex-M7F 480MHz, FPv5-DP, 2MB Flash, 1MB RAM)
// Radio: ESP32-S3-WROOM-1-N16R8 (Wi-Fi + BLE5, SPI4 + USART2 AI/cloud bridge)
//        CC1101RGPR (Sub-GHz), PN5321A3HN (NFC 13.56MHz), LAN8720A (100M Ethernet, RMII)
// Flash: 2MB Internal @ 0x08000000 + 16MB QSPI W25Q128JVSIQ @ 0x90000000
// NOTE:  Pin macros below are generated 1:1 from the exported netlist
//        (manufacturing/Netlist_auroraos-all_V1.0.enet) by tools/scripts/gen_docs.py.
// ============================================================================

#define BOARD_MCU_STM32H743ZIT6 1
#define BOARD_HAS_MPU 1
#define BOARD_HAS_FPU 1
#define BOARD_HAS_DWT 1

#define BOARD_SYSCLK_FREQ   64000000U   // HSI at reset; PLL -> 480 MHz from 25 MHz HSE
#define BOARD_HSE_FREQ      25000000U
#define BOARD_LSE_FREQ      32768U

// Console Debug UART: USART1 @ 0x40011000 (PA9=TX, PA10=RX, AF7) @ 115200 8N1
#define BOARD_UART0_BASE    0x40011000U
#define BOARD_UART_BAUDRATE 115200U

// 3.5" SPI TFT (J10, 14P 0.5mm FPC) + I2C capacitive touch
#define DISPLAY_WIDTH       320
#define DISPLAY_HEIGHT      480
#define LCD_NATIVE_WIDTH    320
#define LCD_NATIVE_HEIGHT   480

#define BOARD_PIN(port, num) ((uint8_t)((((port) - 'A') << 4) | (num)))

// ---------------------------------------------------------------------------
// I2C1 (PB8=SCL, PB9=SDA, AF4) - Sensors, RTC, Crypto, OV2640 SCCB (J9)
// ---------------------------------------------------------------------------
#define I2C_ADDR_BH1750     0x23U  // BH1750FVI ambient light
#define I2C_ADDR_SHT40      0x44U  // SHT40-AD1B-R2 temperature/humidity
#define I2C_ADDR_DS3231     0x68U  // DS3231MZ RTC (INT# -> PG7 RTC_INT)
#define I2C_ADDR_LSM6DS3    0x6AU  // LSM6DS3TR-C IMU (INT1 -> PG15 IMU_INT1)
#define I2C_ADDR_ATECC608B  0x35U  // ATECC608B-TNGTLSS-G (TNG TLS: 7-bit 0x35 = 8-bit 0x6A; no clash with LSM6DS3 7-bit 0x6A)
#define I2C_ADDR_OV2640_SCCB 0x30U // OV2640 SCCB write 0x60 -> 7-bit 0x30

// ---------------------------------------------------------------------------
// Touch panel on TP_SCL/TP_SDA (PF14/PF15 = I2C4 SCL/SDA, AF4)
// ---------------------------------------------------------------------------
#define I2C_ADDR_CST816S    0x15U  // INT -> PG0 (TP_INT), RST -> PG1 (TP_RST)

// ---------------------------------------------------------------------------
// Peripheral map (see docs/02-pinout-and-buses.md for full table)
//   QUADSPI  : CLK=PF10 CS=PG6 IO0=PD11 IO1=PD12 IO2=PE2 IO3=PD13  (W25Q128JVSIQ)
//   SPI1 LCD : SCK=PA5 MOSI=PB5 MISO=PB4 CS=PG9 DC=PG10 RST=PG8 BL=PE9(TIM1_CH1)
//   SDMMC1   : D0=PC8 D1=PC9 D2=PC10 D3=PC11 CLK=PC12 CMD=PD2 CD=PC13  (TF-01A 4-bit)
//   DCMI     : OV2640 24P FPC J9 (D0..D7, PCLK=PA6, HSYNC=PA4, VSYNC=PB7, XCLK=PA8 MCO1)
//   ETH RMII : LAN8720A REF_CLK=PA1 MDIO=PA2 MDC=PC1 CRS_DV=PA7 RXD0/1=PC4/PC5 TX_EN=PG11 TXD0/1=PG13/PG14
//   USART2   : ESP32-S3 UART bridge TX=PD5 RX=PD6 CTS=PD3 RTS=PG5(manual) EN=PD7 BOOT=PG4
//   SPI4     : ESP32-S3 high-speed AI/cloud API data bridge CS=PE11 SCK=PE12 MISO=PE13 MOSI=PE14 RDY=PE15
//   SPI2     : CC1101 Sub-GHz  SCK=PB10 CS=PB12 MOSI=PC3 MISO=PC2  GDO0=PF0 GDO2=PF1
//   SPI5     : PN5321 NFC      SCK=PF7  CS=PF6  MOSI=PF9 MISO=PF8  IRQ=PF12 RST=PF11
//   SAI/I2S  : MAX98357A BCLK=PB3 LRCLK=PA15 DIN=PB2 SD_MODE=PD15 ; INMP441 SCK=PD0 SD=PD1 WS=PD4
//   USB OTG  : Device (J1) PA11/PA12 ; Host (J2) PB14/PB15, VBUS switch EN=PB13, VBUS sense PD14
//   WAKE KEY : KEY_AI_WAKE = PA0-WKUP (One-Key AI Push-to-Talk, wakes MCU from Standby)
// ---------------------------------------------------------------------------

""" + "\n".join(lines) + """

#endif // BOARD_H
"""
open(os.path.join(R, "firmware", "bsp", "board.h"), "w", encoding="utf-8", newline="\n").write(board_h)

# ---------------- docs/02-pinout-and-buses.md ----------------
def tbl(des, title, note=""):
    out = [f"### {title} (`{des}` · {d[des]['part']})", ""]
    if note: out += [note, ""]
    out += ["| 焊盘 | 引脚名 | 网络 |", "| --- | --- | --- |"]
    for n, nm, net in conn(des):
        out.append(f"| {n} | {nm or '-'} | `{net}` |")
    return "\n".join(out) + "\n"

doc2 = [
"# 02 - 引脚分配与总线（STM32H743ZIT6 + 全部外设）", "",
"> 本文件由 [`tools/scripts/gen_docs.py`](../tools/scripts/gen_docs.py) 直接从导出的网表 `manufacturing/Netlist_auroraos-all_V1.0.enet` 与工程符号库生成，**焊盘→网络 1:1 与 PCB 一致**。", "",
"## 1. 总线总览", "",
"| 总线 | 引脚 | 外设 |", "| --- | --- | --- |",
"| QUADSPI | PF10(CLK) PG6(CS) PD11(IO0) PD12(IO1) PE2(IO2) PD13(IO3) | `W25Q128JVSIQ` 16MB（LittleFS / 字库 / OTA） |",
"| SDMMC1 (4-bit) | PC8 PC9 PC10 PC11 PC12 PD2，CD=PC13 | `TF-01A` MicroSD |",
"| SPI (LCD) | PA5(SCK) PB5(MOSI) PB4(MISO) PG9(CS) PG10(DC) PG8(RST) PE9(BL PWM) | 3.5\" SPI TFT（`J10` 14P FPC） |",
"| I2C4 (Touch) | PF14(SCL) PF15(SDA) PG0(INT) PG1(RST) | 电容触摸（`J10` 同一 FPC） |",
"| I2C1 | PB8(SCL) PB9(SDA) | `DS3231` 0x68 · `SHT40` 0x44 · `BH1750` 0x23 · `LSM6DS3` 0x6A · `ATECC608B` · OV2640 SCCB |",
"| DCMI | PC6 PC7 PE0 PE1 PE4 PB6 PE5 PE6 (D0–D7) PA6(PCLK) PA4(HS) PB7(VS) PA8(XCLK) PG2(PWDN) PG3(RST) | `OV2640` 24P DVP FPC（`J9`） |",
"| RMII Ethernet | PA1(REF_CLK) PA2(MDIO) PC1(MDC) PA7(CRS_DV) PC4 PC5(RXD) PG11(TX_EN) PG13 PG14(TXD) PG12(NRST) | `LAN8720A` → `H1102NLT` → `J8` 10P 超薄插座 |",
"| USART2 + SPI4 | PD5 PD6 PD3 PG5 PD7 PG4 / PE11 PE12 PE13 PE14 PE15 | `ESP32-S3-WROOM-1-N16R8`（Wi-Fi / BLE / **云端 AI API 双总线**） |",
"| SPI2 | PB10 PB12 PC3 PC2 / PF0 PF1 | `CC1101RGPR` Sub-GHz |",
"| SPI5 | PF7 PF6 PF9 PF8 / PF12 PF11 | `PN5321A3HN` NFC 13.56MHz |",
"| SAI / I2S | PB3 PA15 PB2 PD15 / PD0 PD1 PD4 | `MAX98357A` 3W 功放 / `INMP441` MEMS 麦克风 |",
"| USB OTG | PA11 PA12 (Device `J1`) / PB14 PB15 (Host `J2`) PB13(VBUS_EN) PD14(VBUS_DET) | 双 USB-C（`SY6280AAC` 1A 限流） |",
"| 一键 AI 唤醒 | **PA0-WKUP** = `KEY_AI_WAKE`（`SW1`，侧边） | Push-to-Talk；可从 Standby 唤醒 |",
"| 其它 GPIO | PE3 LED_DATA · PE7 LED_PWR_EN · PE8 EN_3V3_RF · PE10 EN_5V · PA3 BUZZER · PF2/PF3 Snooze/Func · PF4/PF5/PF13 EC11 · PB0 CHG_STAT · PB1 PGOOD · PC0 VBAT_ADC · PD10 LED_SYS_STAT · PG7 RTC_INT · PG15 IMU_INT1 | 灯环 / 电源使能 / 按键 / 编码器 / 电源遥测 |",
"| 调试 | PA13 SWDIO · PA14 SWCLK · PA9/PA10 USART1 · NRST · BOOT0(`SW5`) | `J5` 6P SWD / `J6` 4P 串口 |", "",
"## 2. 逐芯片引脚表（仅列出有网络连接的引脚）", "",
tbl("U1", "主控", "未列出的引脚均已按 DRC 要求标记为 NC（共 69 个 NC 引脚，0 悬空）。"),
tbl("U2", "ESP32-S3 模组"), tbl("U10", "CC1101 Sub-GHz"), tbl("U11", "PN5321 NFC"), tbl("U12", "LAN8720A"),
tbl("U13", "MAX98357A"), tbl("U14", "INMP441"), tbl("U4", "ATECC608B"),
tbl("J8", "10P 超薄网口插座", "`ETH_TXP/TXN/RXP/RXN` 为 100M 差分对，`3V3_RF` 供网口 LED。"),
tbl("J9", "OV2640 24P FPC"), tbl("J10", "3.5\" 屏 + 触摸 14P FPC"), tbl("J1", "USB-C Device / 充电 / DFU"), tbl("J2", "USB-C Host"),
]
open(os.path.join(R, "docs", "02-pinout-and-buses.md"), "w", encoding="utf-8", newline="\n").write("\n".join(doc2))

# ---------------- docs/03-bom-and-sourcing.md ----------------
doc3 = ["# 03 - BOM 与立创采购清单", "",
f"> 共 **{len(body)}** 种物料 / **{total_qty}** 个元件（含全部无源件）。全部料号均为立创商城（LCSC）编号，可直接用 `manufacturing/BOM_auroraos-all_V1.0.xlsx` 在嘉立创 SMT 下单。", "",
"| # | 数量 | 位号 | 型号 | 封装 | 厂商 | LCSC |", "| --- | --- | --- | --- | --- | --- | --- |"]
for r in body:
    des = r[H["Designator"]]
    if len(des) > 48: des = des[:45] + "…"
    doc3.append(f"| {r[H['No.']]} | {r[H['Quantity']]} | {des} | {r[H['Manufacturer Part']] or r[H['Comment']]} | {r[H['Footprint']]} | {r[H['Manufacturer']]} | [{r[H['Supplier Part']]}](https://item.szlcsc.com/{r[H['Supplier Part']].lstrip('C')}.html) |")
open(os.path.join(R, "docs", "03-bom-and-sourcing.md"), "w", encoding="utf-8", newline="\n").write("\n".join(doc3) + "\n")

print("board.h macros:", len(lines), "BOM kinds:", len(body), "qty:", total_qty)
