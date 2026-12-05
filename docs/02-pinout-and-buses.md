# 02 - 引脚分配与总线（STM32H743ZIT6 + 全部外设）

> 本文件由 [`tools/scripts/gen_docs.py`](../tools/scripts/gen_docs.py) 直接从导出的网表 `manufacturing/Netlist_auroraos-all_V1.0.enet` 与工程符号库生成，**焊盘→网络 1:1 与 PCB 一致**。

## 1. 总线总览

| 总线 | 引脚 | 外设 |
| --- | --- | --- |
| QUADSPI | PF10(CLK) PG6(CS) PD11(IO0) PD12(IO1) PE2(IO2) PD13(IO3) | `W25Q128JVSIQ` 16MB（LittleFS / 字库 / OTA） |
| SDMMC1 (4-bit) | PC8 PC9 PC10 PC11 PC12 PD2，CD=PC13 | `TF-01A` MicroSD |
| SPI (LCD) | PA5(SCK) PB5(MOSI) PB4(MISO) PG9(CS) PG10(DC) PG8(RST) PE9(BL PWM) | 3.5" SPI TFT（`J10` 14P FPC） |
| I2C4 (Touch) | PF14(SCL) PF15(SDA) PG0(INT) PG1(RST) | 电容触摸（`J10` 同一 FPC） |
| I2C1 | PB8(SCL) PB9(SDA) | `DS3231` 0x68 · `SHT40` 0x44 · `BH1750` 0x23 · `LSM6DS3` 0x6A · `ATECC608B` · OV2640 SCCB |
| DCMI | PC6 PC7 PE0 PE1 PE4 PB6 PE5 PE6 (D0–D7) PA6(PCLK) PA4(HS) PB7(VS) PA8(XCLK) PG2(PWDN) PG3(RST) | `OV2640` 24P DVP FPC（`J9`） |
| RMII Ethernet | PA1(REF_CLK) PA2(MDIO) PC1(MDC) PA7(CRS_DV) PC4 PC5(RXD) PG11(TX_EN) PG13 PG14(TXD) PG12(NRST) | `LAN8720A` → `H1102NLT` → `J8` 10P 超薄插座 |
| USART2 + SPI4 | PD5 PD6 PD3 PG5 PD7 PG4 / PE11 PE12 PE13 PE14 PE15 | `ESP32-S3-WROOM-1-N16R8`（Wi-Fi / BLE / **云端 AI API 双总线**） |
| SPI2 | PB10 PB12 PC3 PC2 / PF0 PF1 | `CC1101RGPR` Sub-GHz |
| SPI5 | PF7 PF6 PF9 PF8 / PF12 PF11 | `PN5321A3HN` NFC 13.56MHz |
| SAI / I2S | PB3 PA15 PB2 PD15 / PD0 PD1 PD4 | `MAX98357A` 3W 功放 / `INMP441` MEMS 麦克风 |
| USB OTG | PA11 PA12 (Device `J1`) / PB14 PB15 (Host `J2`) PB13(VBUS_EN) PD14(VBUS_DET) | 双 USB-C（`SY6280AAC` 1A 限流） |
| 一键 AI 唤醒 | **PA0-WKUP** = `KEY_AI_WAKE`（`SW1`，侧边） | Push-to-Talk；可从 Standby 唤醒 |
| 其它 GPIO | PE3 LED_DATA · PE7 LED_PWR_EN · PE8 EN_3V3_RF · PE10 EN_5V · PA3 BUZZER · PF2/PF3 Snooze/Func · PF4/PF5/PF13 EC11 · PB0 CHG_STAT · PB1 PGOOD · PC0 VBAT_ADC · PD10 LED_SYS_STAT · PG7 RTC_INT · PG15 IMU_INT1 | 灯环 / 电源使能 / 按键 / 编码器 / 电源遥测 |
| 调试 | PA13 SWDIO · PA14 SWCLK · PA9/PA10 USART1 · NRST · BOOT0(`SW5`) | `J5` 6P SWD / `J6` 4P 串口 |

## 2. 逐芯片引脚表（仅列出有网络连接的引脚）

### 主控 (`U1` · STM32H743ZIT6)

未列出的引脚均已按 DRC 要求标记为 NC（共 69 个 NC 引脚，0 悬空）。

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | PE2 | `QSPI_IO2` |
| 2 | PE3 | `LED_DATA` |
| 3 | PE4 | `CAM_D4` |
| 4 | PE5 | `CAM_D6` |
| 5 | PE6 | `CAM_D7` |
| 6 | VBAT | `VBAT_RTC` |
| 7 | PC13 | `SD_CD` |
| 8 | PC14-OSC32_IN | `LSE_IN` |
| 9 | PC15-OSC32_OUT | `LSE_OUT` |
| 10 | PF0 | `RF_GDO0` |
| 11 | PF1 | `RF_GDO2` |
| 12 | PF2 | `KEY_SNOOZE` |
| 13 | PF3 | `KEY_FUNC` |
| 14 | PF4 | `EC1_A` |
| 15 | PF5 | `EC1_B` |
| 16 | VSS | `GND` |
| 17 | VDD | `3V3_SYS` |
| 18 | PF6 | `NFC_SPI_CS` |
| 19 | PF7 | `NFC_SPI_SCK` |
| 20 | PF8 | `NFC_SPI_MISO` |
| 21 | PF9 | `NFC_SPI_MOSI` |
| 22 | PF10 | `QSPI_CLK` |
| 23 | PH0-OSC_IN | `HSE_IN` |
| 24 | PH1-OSC_OUT | `HSE_OUT` |
| 25 | NRST | `MCU_NRST` |
| 26 | PC0 | `VBAT_ADC` |
| 27 | PC1 | `ETH_MDC` |
| 28 | PC2_C | `RF_SPI_MISO` |
| 29 | PC3_C | `RF_SPI_MOSI` |
| 30 | VDD | `3V3_SYS` |
| 31 | VSSA | `GND` |
| 32 | VREF+ | `3V3_ANA` |
| 33 | VDDA | `3V3_ANA` |
| 34 | PA0-WKUP | `KEY_AI_WAKE` |
| 35 | PA1 | `ETH_REF_CLK` |
| 36 | PA2 | `ETH_MDIO` |
| 37 | PA3 | `BUZZER_PWM` |
| 38 | VSS | `GND` |
| 39 | VDD | `3V3_SYS` |
| 40 | PA4 | `CAM_HSYNC` |
| 41 | PA5 | `LCD_SCK` |
| 42 | PA6 | `CAM_PCLK` |
| 43 | PA7 | `ETH_CRS_DV` |
| 44 | PC4 | `ETH_RXD0` |
| 45 | PC5 | `ETH_RXD1` |
| 46 | PB0 | `CHG_STAT` |
| 47 | PB1 | `PGOOD` |
| 48 | PB2 | `SPK_DIN` |
| 49 | PF11 | `NFC_RST` |
| 50 | PF12 | `NFC_IRQ` |
| 51 | VSS | `GND` |
| 52 | VDD | `3V3_SYS` |
| 53 | PF13 | `EC1_SW` |
| 54 | PF14 | `TP_SCL` |
| 55 | PF15 | `TP_SDA` |
| 56 | PG0 | `TP_INT` |
| 57 | PG1 | `TP_RST` |
| 58 | PE7 | `LED_PWR_EN` |
| 59 | PE8 | `EN_3V3_RF` |
| 60 | PE9 | `LCD_BL_PWM` |
| 61 | VSS | `GND` |
| 62 | VDD | `3V3_SYS` |
| 63 | PE10 | `EN_5V` |
| 64 | PE11 | `ESP_SPI_CS` |
| 65 | PE12 | `ESP_SPI_SCK` |
| 66 | PE13 | `ESP_SPI_MISO` |
| 67 | PE14 | `ESP_SPI_MOSI` |
| 68 | PE15 | `ESP_AI_RDY` |
| 69 | PB10 | `RF_SPI_SCK` |
| 71 | Vcap_1 | `VCAP1` |
| 72 | VDD | `3V3_SYS` |
| 73 | PB12 | `RF_SPI_CS` |
| 74 | PB13 | `USB_HOST_EN` |
| 75 | PB14 | `USB_HOST_DM` |
| 76 | PB15 | `USB_HOST_DP` |
| 79 | PD10 | `LED_SYS_STAT` |
| 80 | PD11 | `QSPI_IO0` |
| 81 | PD12 | `QSPI_IO1` |
| 82 | PD13 | `QSPI_IO3` |
| 83 | VSS | `GND` |
| 84 | VDD | `3V3_SYS` |
| 85 | PD14 | `VBUS_DET` |
| 86 | PD15 | `SPK_SD_MODE` |
| 87 | PG2 | `CAM_PWDN` |
| 88 | PG3 | `CAM_RST` |
| 89 | PG4 | `ESP_BOOT` |
| 90 | PG5 | `ESP_UART_RTS` |
| 91 | PG6 | `QSPI_CS` |
| 92 | PG7 | `RTC_INT` |
| 93 | PG8 | `LCD_RST` |
| 94 | VSS | `GND` |
| 95 | VDDUSB | `3V3_SYS` |
| 96 | PC6 | `CAM_D0` |
| 97 | PC7 | `CAM_D1` |
| 98 | PC8 | `SD_D0` |
| 99 | PC9 | `SD_D1` |
| 100 | PA8 | `CAM_XCLK` |
| 101 | PA9 | `USART1_TX` |
| 102 | PA10 | `USART1_RX` |
| 103 | PA11 | `USB_DEV_DM` |
| 104 | PA12 | `USB_DEV_DP` |
| 105 | PA13 | `SWDIO` |
| 106 | Vcap_2 | `VCAP2` |
| 107 | VSS | `GND` |
| 108 | VDD | `3V3_SYS` |
| 109 | PA14 | `SWCLK` |
| 110 | PA15 | `SPK_LRCLK` |
| 111 | PC10 | `SD_D2` |
| 112 | PC11 | `SD_D3` |
| 113 | PC12 | `SD_CLK` |
| 114 | PD0 | `MIC_SCK` |
| 115 | PD1 | `MIC_SD` |
| 116 | PD2 | `SD_CMD` |
| 117 | PD3 | `ESP_UART_CTS` |
| 118 | PD4 | `MIC_WS` |
| 119 | PD5 | `ESP_UART_TX` |
| 120 | VSS | `GND` |
| 121 | VDD | `3V3_SYS` |
| 122 | PD6 | `ESP_UART_RX` |
| 123 | PD7 | `ESP_EN` |
| 124 | PG9 | `LCD_CS` |
| 125 | PG10 | `LCD_DC` |
| 126 | PG11 | `ETH_TX_EN` |
| 127 | PG12 | `ETH_NRST` |
| 128 | PG13 | `ETH_TXD0` |
| 129 | PG14 | `ETH_TXD1` |
| 130 | VSS | `GND` |
| 131 | VDD | `3V3_SYS` |
| 132 | PG15 | `IMU_INT1` |
| 133 | PB3 | `SPK_BCLK` |
| 134 | PB4 | `LCD_MISO` |
| 135 | PB5 | `LCD_MOSI` |
| 136 | PB6 | `CAM_D5` |
| 137 | PB7 | `CAM_VSYNC` |
| 138 | BOOT0 | `MCU_BOOT0` |
| 139 | PB8 | `I2C1_SCL` |
| 140 | PB9 | `I2C1_SDA` |
| 141 | PE0 | `CAM_D2` |
| 142 | PE1 | `CAM_D3` |
| 143 | PDR_ON | `3V3_SYS` |
| 144 | VDD | `3V3_SYS` |

### ESP32-S3 模组 (`U2` · ESP32-S3-WROOM-1-N16R8)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | - | `GND` |
| 2 | - | `3V3_RF` |
| 3 | - | `ESP_EN` |
| 10 | - | `ESP_UART_RX` |
| 11 | - | `ESP_UART_TX` |
| 13 | - | `ESP_UART_RTS` |
| 14 | - | `ESP_UART_CTS` |
| 18 | - | `ESP_SPI_CS` |
| 19 | - | `ESP_SPI_MOSI` |
| 20 | - | `ESP_SPI_SCK` |
| 21 | - | `ESP_SPI_MISO` |
| 22 | - | `ESP_AI_RDY` |
| 27 | - | `ESP_BOOT` |
| 36 | - | `ESP_DBG_RX` |
| 37 | - | `ESP_DBG_TX` |
| 40 | - | `GND` |
| 41 | - | `GND` |

### CC1101 Sub-GHz (`U10` · CC1101RGPR)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | SCLK | `RF_SPI_SCK` |
| 2 | SO(GDO1) | `RF_SPI_MISO` |
| 3 | GDO2 | `RF_GDO2` |
| 4 | DVDD | `3V3_RF` |
| 5 | DCOUPL | `CC_DCOUPL` |
| 6 | GDO0(ATEST) | `RF_GDO0` |
| 7 | CSn | `RF_SPI_CS` |
| 8 | XOSC_Q1 | `RF_X1` |
| 9 | AVDD | `3V3_RF` |
| 10 | XOSC_Q2 | `RF_X2` |
| 11 | AVDD | `3V3_RF` |
| 12 | RF_P | `RF_P` |
| 13 | RF_N | `RF_N` |
| 14 | AVDD | `3V3_RF` |
| 15 | AVDD | `3V3_RF` |
| 16 | GND | `GND` |
| 17 | RBIAS | `CC_RBIAS` |
| 18 | DGUARD | `3V3_RF` |
| 19 | GND | `GND` |
| 20 | SI | `RF_SPI_MOSI` |
| 21 | EP | `GND` |

### PN5321 NFC (`U11` · PN5321A3HN/C106,55)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | DVSS | `GND` |
| 3 | TVSS1 | `GND` |
| 4 | TX1 | `NFC_TX1` |
| 5 | TVDD | `3V3_RF` |
| 6 | TX2 | `NFC_TX2` |
| 7 | TVSS2 | `GND` |
| 8 | AVDD | `3V3_RF` |
| 9 | VMID | `NFC_VMID` |
| 10 | RX | `NFC_RX` |
| 11 | AVSS | `GND` |
| 14 | OSCIN | `NFC_X1` |
| 15 | OSCOUT | `NFC_X2` |
| 16 | I0 | `GND` |
| 17 | I1 | `3V3_RF` |
| 18 | TESTEN | `GND` |
| 23 | PVDD | `3V3_RF` |
| 25 | P70_IRQ | `NFC_IRQ` |
| 27 | NSS/P50_SCL/HSU_RX | `NFC_SPI_CS` |
| 28 | MOSI/SDA/HSU_TX | `NFC_SPI_MOSI` |
| 29 | MISO/P71 | `NFC_SPI_MISO` |
| 30 | SCK/P72 | `NFC_SPI_SCK` |
| 37 | SVDD | `NFC_SVDD` |
| 38 | RSTPD_N | `NFC_RST` |
| 39 | DVDD | `3V3_RF` |
| 40 | VBAT | `3V3_RF` |
| 41 | EP | `GND` |

### LAN8720A (`U12` · LAN8720A-CP-TR)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | VDD2A | `3V3_RF` |
| 2 | LED2/nINTSEL | `ETH_LED_ACT` |
| 3 | LED1/REGOFF | `ETH_LED_LINK` |
| 5 | XTAL1/CLKIN | `ETH_REF_CLK` |
| 6 | VDDCR | `ETH_VDDCR` |
| 7 | RXD1/MODE1 | `ETH_RXD1` |
| 8 | RXD0/MODE0 | `ETH_RXD0` |
| 9 | VDDIO | `3V3_RF` |
| 10 | RXER/PHYAD0 | `ETH_PHYAD0` |
| 11 | CRS_DV/MODE2 | `ETH_CRS_DV` |
| 12 | MDIO | `ETH_MDIO` |
| 13 | MDC | `ETH_MDC` |
| 14 | nINT/REFCLKO | `ETH_NINT` |
| 15 | nRST | `ETH_NRST` |
| 16 | TXEN | `ETH_TX_EN` |
| 17 | TXD0 | `ETH_TXD0` |
| 18 | TXD1 | `ETH_TXD1` |
| 19 | VDD1A | `3V3_RF` |
| 20 | TXN | `MDI_TXN` |
| 21 | TXP | `MDI_TXP` |
| 22 | RXN | `MDI_RXN` |
| 23 | RXP | `MDI_RXP` |
| 24 | RBIAS | `ETH_RBIAS` |
| 25 | EP | `GND` |

### MAX98357A (`U13` · MAX98357AETE+T)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | DIN | `SPK_DIN` |
| 2 | GAIN_SLOT | `SPK_GAIN` |
| 3 | GND | `GND` |
| 4 | SD_MODE# | `SPK_SD_MODE` |
| 7 | VDD | `5V_SW` |
| 8 | VDD | `5V_SW` |
| 9 | OUTP | `SPK_P` |
| 10 | OUTN | `SPK_N` |
| 11 | GND | `GND` |
| 14 | LRCLK | `SPK_LRCLK` |
| 15 | GND | `GND` |
| 16 | BCLK | `SPK_BCLK` |
| 17 | EP | `GND` |

### INMP441 (`U14` · INMP441)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | SCK | `MIC_SCK` |
| 2 | SD | `MIC_SD` |
| 3 | WS | `MIC_WS` |
| 4 | L/R | `GND` |
| 5 | GND | `GND` |
| 6 | GND | `GND` |
| 7 | VDD | `3V3_SYS` |
| 8 | CHIPEN | `3V3_SYS` |
| 9 | GND | `GND` |

### ATECC608B (`U4` · ATECC608B-TNGTLSS-G)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 4 | GND | `GND` |
| 5 | SDA | `I2C1_SDA` |
| 6 | SCL | `I2C1_SCL` |
| 8 | VCC | `3V3_SYS` |

### 10P 超薄网口插座 (`J8` · A1251WR-S-10P)

`ETH_TXP/TXN/RXP/RXN` 为 100M 差分对，`3V3_RF` 供网口 LED。

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | 1 | `ETH_TXP` |
| 2 | 2 | `ETH_TXN` |
| 3 | 3 | `ETH_RXP` |
| 4 | 4 | `ETH_RXN` |
| 5 | 5 | `ETH_LED_LINK` |
| 6 | 6 | `ETH_LED_ACT` |
| 7 | 7 | `3V3_RF` |
| 8 | 8 | `GND` |
| 9 | 9 | `GND` |
| 10 | 10 | `GND` |
| 11 | 11 | `GND` |
| 12 | 12 | `GND` |

### OV2640 24P FPC (`J9` · FPC-05F-24PH20)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 2 | 2 | `GND` |
| 3 | 3 | `I2C1_SDA` |
| 4 | 4 | `3V3_SYS` |
| 5 | 5 | `I2C1_SCL` |
| 6 | 6 | `CAM_RST` |
| 7 | 7 | `CAM_VSYNC` |
| 8 | 8 | `CAM_PWDN` |
| 9 | 9 | `CAM_HSYNC` |
| 10 | 10 | `3V3_SYS` |
| 11 | 11 | `3V3_SYS` |
| 12 | 12 | `CAM_D7` |
| 13 | 13 | `CAM_XCLK` |
| 14 | 14 | `CAM_D6` |
| 15 | 15 | `GND` |
| 16 | 16 | `CAM_D5` |
| 17 | 17 | `CAM_PCLK` |
| 18 | 18 | `CAM_D4` |
| 19 | 19 | `CAM_D0` |
| 20 | 20 | `CAM_D3` |
| 21 | 21 | `CAM_D1` |
| 22 | 22 | `CAM_D2` |
| 23 | 23 | `GND` |
| 25 | 25 | `GND` |
| 26 | 26 | `GND` |

### 3.5" 屏 + 触摸 14P FPC (`J10` · FPC-05F-14PH20)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | 1 | `3V3_SYS` |
| 2 | 2 | `GND` |
| 3 | 3 | `LCD_SCK` |
| 4 | 4 | `LCD_MOSI` |
| 5 | 5 | `LCD_MISO` |
| 6 | 6 | `LCD_CS` |
| 7 | 7 | `LCD_DC` |
| 8 | 8 | `LCD_RST` |
| 9 | 9 | `LCD_BL_PWM` |
| 10 | 10 | `TP_SCL` |
| 11 | 11 | `TP_SDA` |
| 12 | 12 | `TP_INT` |
| 13 | 13 | `TP_RST` |
| 14 | 14 | `GND` |
| 15 | 15 | `GND` |
| 16 | 16 | `GND` |

### USB-C Device / 充电 / DFU (`J1` · TYPE-C-31-M-12)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | EH | `GND` |
| 2 | EH | `GND` |
| 3 | EH | `GND` |
| 4 | EH | `GND` |
| A1B12 | GND | `GND` |
| A4B9 | VBUS | `VBUS_IN` |
| A5 | CC1 | `USB1_CC1` |
| A6 | DP1 | `USB1_DP_RAW` |
| A7 | DN1 | `USB1_DN_RAW` |
| B1A12 | GND | `GND` |
| B4A9 | VBUS | `VBUS_IN` |
| B5 | CC2 | `USB1_CC2` |
| B6 | DP2 | `USB1_DP_RAW` |
| B7 | DN2 | `USB1_DN_RAW` |

### USB-C Host (`J2` · TYPE-C-31-M-12)

| 焊盘 | 引脚名 | 网络 |
| --- | --- | --- |
| 1 | EH | `GND` |
| 2 | EH | `GND` |
| 3 | EH | `GND` |
| 4 | EH | `GND` |
| A1B12 | GND | `GND` |
| A4B9 | VBUS | `VBUS_HOST` |
| A5 | CC1 | `USB2_CC1` |
| A6 | DP1 | `USB2_DP_RAW` |
| A7 | DN1 | `USB2_DN_RAW` |
| B1A12 | GND | `GND` |
| B4A9 | VBUS | `VBUS_HOST` |
| B5 | CC2 | `USB2_CC2` |
| B6 | DP2 | `USB2_DP_RAW` |
| B7 | DN2 | `USB2_DN_RAW` |
