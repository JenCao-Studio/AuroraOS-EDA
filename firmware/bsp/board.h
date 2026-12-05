#ifndef BOARD_H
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

#define PIN_KEY_AI_WAKE      BOARD_PIN('A',  0)  /* PA0-WKUP   LQFP144 pin 34 */
#define PIN_ETH_REF_CLK      BOARD_PIN('A',  1)  /* PA1        LQFP144 pin 35 */
#define PIN_ETH_MDIO         BOARD_PIN('A',  2)  /* PA2        LQFP144 pin 36 */
#define PIN_BUZZER_PWM       BOARD_PIN('A',  3)  /* PA3        LQFP144 pin 37 */
#define PIN_CAM_HSYNC        BOARD_PIN('A',  4)  /* PA4        LQFP144 pin 40 */
#define PIN_LCD_SCK          BOARD_PIN('A',  5)  /* PA5        LQFP144 pin 41 */
#define PIN_CAM_PCLK         BOARD_PIN('A',  6)  /* PA6        LQFP144 pin 42 */
#define PIN_ETH_CRS_DV       BOARD_PIN('A',  7)  /* PA7        LQFP144 pin 43 */
#define PIN_CAM_XCLK         BOARD_PIN('A',  8)  /* PA8        LQFP144 pin 100 */
#define PIN_USART1_TX        BOARD_PIN('A',  9)  /* PA9        LQFP144 pin 101 */
#define PIN_USART1_RX        BOARD_PIN('A', 10)  /* PA10       LQFP144 pin 102 */
#define PIN_USB_DEV_DM       BOARD_PIN('A', 11)  /* PA11       LQFP144 pin 103 */
#define PIN_USB_DEV_DP       BOARD_PIN('A', 12)  /* PA12       LQFP144 pin 104 */
#define PIN_SWDIO            BOARD_PIN('A', 13)  /* PA13       LQFP144 pin 105 */
#define PIN_SWCLK            BOARD_PIN('A', 14)  /* PA14       LQFP144 pin 109 */
#define PIN_SPK_LRCLK        BOARD_PIN('A', 15)  /* PA15       LQFP144 pin 110 */
#define PIN_CHG_STAT         BOARD_PIN('B',  0)  /* PB0        LQFP144 pin 46 */
#define PIN_PGOOD            BOARD_PIN('B',  1)  /* PB1        LQFP144 pin 47 */
#define PIN_SPK_DIN          BOARD_PIN('B',  2)  /* PB2        LQFP144 pin 48 */
#define PIN_SPK_BCLK         BOARD_PIN('B',  3)  /* PB3        LQFP144 pin 133 */
#define PIN_LCD_MISO         BOARD_PIN('B',  4)  /* PB4        LQFP144 pin 134 */
#define PIN_LCD_MOSI         BOARD_PIN('B',  5)  /* PB5        LQFP144 pin 135 */
#define PIN_CAM_D5           BOARD_PIN('B',  6)  /* PB6        LQFP144 pin 136 */
#define PIN_CAM_VSYNC        BOARD_PIN('B',  7)  /* PB7        LQFP144 pin 137 */
#define PIN_I2C1_SCL         BOARD_PIN('B',  8)  /* PB8        LQFP144 pin 139 */
#define PIN_I2C1_SDA         BOARD_PIN('B',  9)  /* PB9        LQFP144 pin 140 */
#define PIN_RF_SPI_SCK       BOARD_PIN('B', 10)  /* PB10       LQFP144 pin 69 */
#define PIN_RF_SPI_CS        BOARD_PIN('B', 12)  /* PB12       LQFP144 pin 73 */
#define PIN_USB_HOST_EN      BOARD_PIN('B', 13)  /* PB13       LQFP144 pin 74 */
#define PIN_USB_HOST_DM      BOARD_PIN('B', 14)  /* PB14       LQFP144 pin 75 */
#define PIN_USB_HOST_DP      BOARD_PIN('B', 15)  /* PB15       LQFP144 pin 76 */
#define PIN_VBAT_ADC         BOARD_PIN('C',  0)  /* PC0        LQFP144 pin 26 */
#define PIN_ETH_MDC          BOARD_PIN('C',  1)  /* PC1        LQFP144 pin 27 */
#define PIN_RF_SPI_MISO      BOARD_PIN('C',  2)  /* PC2_C      LQFP144 pin 28 */
#define PIN_RF_SPI_MOSI      BOARD_PIN('C',  3)  /* PC3_C      LQFP144 pin 29 */
#define PIN_ETH_RXD0         BOARD_PIN('C',  4)  /* PC4        LQFP144 pin 44 */
#define PIN_ETH_RXD1         BOARD_PIN('C',  5)  /* PC5        LQFP144 pin 45 */
#define PIN_CAM_D0           BOARD_PIN('C',  6)  /* PC6        LQFP144 pin 96 */
#define PIN_CAM_D1           BOARD_PIN('C',  7)  /* PC7        LQFP144 pin 97 */
#define PIN_SD_D0            BOARD_PIN('C',  8)  /* PC8        LQFP144 pin 98 */
#define PIN_SD_D1            BOARD_PIN('C',  9)  /* PC9        LQFP144 pin 99 */
#define PIN_SD_D2            BOARD_PIN('C', 10)  /* PC10       LQFP144 pin 111 */
#define PIN_SD_D3            BOARD_PIN('C', 11)  /* PC11       LQFP144 pin 112 */
#define PIN_SD_CLK           BOARD_PIN('C', 12)  /* PC12       LQFP144 pin 113 */
#define PIN_SD_CD            BOARD_PIN('C', 13)  /* PC13       LQFP144 pin 7 */
#define PIN_LSE_IN           BOARD_PIN('C', 14)  /* PC14-OSC32_IN LQFP144 pin 8 */
#define PIN_LSE_OUT          BOARD_PIN('C', 15)  /* PC15-OSC32_OUT LQFP144 pin 9 */
#define PIN_MIC_SCK          BOARD_PIN('D',  0)  /* PD0        LQFP144 pin 114 */
#define PIN_MIC_SD           BOARD_PIN('D',  1)  /* PD1        LQFP144 pin 115 */
#define PIN_SD_CMD           BOARD_PIN('D',  2)  /* PD2        LQFP144 pin 116 */
#define PIN_ESP_UART_CTS     BOARD_PIN('D',  3)  /* PD3        LQFP144 pin 117 */
#define PIN_MIC_WS           BOARD_PIN('D',  4)  /* PD4        LQFP144 pin 118 */
#define PIN_ESP_UART_TX      BOARD_PIN('D',  5)  /* PD5        LQFP144 pin 119 */
#define PIN_ESP_UART_RX      BOARD_PIN('D',  6)  /* PD6        LQFP144 pin 122 */
#define PIN_ESP_EN           BOARD_PIN('D',  7)  /* PD7        LQFP144 pin 123 */
#define PIN_LED_SYS_STAT     BOARD_PIN('D', 10)  /* PD10       LQFP144 pin 79 */
#define PIN_QSPI_IO0         BOARD_PIN('D', 11)  /* PD11       LQFP144 pin 80 */
#define PIN_QSPI_IO1         BOARD_PIN('D', 12)  /* PD12       LQFP144 pin 81 */
#define PIN_QSPI_IO3         BOARD_PIN('D', 13)  /* PD13       LQFP144 pin 82 */
#define PIN_VBUS_DET         BOARD_PIN('D', 14)  /* PD14       LQFP144 pin 85 */
#define PIN_SPK_SD_MODE      BOARD_PIN('D', 15)  /* PD15       LQFP144 pin 86 */
#define PIN_CAM_D2           BOARD_PIN('E',  0)  /* PE0        LQFP144 pin 141 */
#define PIN_CAM_D3           BOARD_PIN('E',  1)  /* PE1        LQFP144 pin 142 */
#define PIN_QSPI_IO2         BOARD_PIN('E',  2)  /* PE2        LQFP144 pin 1 */
#define PIN_LED_DATA         BOARD_PIN('E',  3)  /* PE3        LQFP144 pin 2 */
#define PIN_CAM_D4           BOARD_PIN('E',  4)  /* PE4        LQFP144 pin 3 */
#define PIN_CAM_D6           BOARD_PIN('E',  5)  /* PE5        LQFP144 pin 4 */
#define PIN_CAM_D7           BOARD_PIN('E',  6)  /* PE6        LQFP144 pin 5 */
#define PIN_LED_PWR_EN       BOARD_PIN('E',  7)  /* PE7        LQFP144 pin 58 */
#define PIN_EN_3V3_RF        BOARD_PIN('E',  8)  /* PE8        LQFP144 pin 59 */
#define PIN_LCD_BL_PWM       BOARD_PIN('E',  9)  /* PE9        LQFP144 pin 60 */
#define PIN_EN_5V            BOARD_PIN('E', 10)  /* PE10       LQFP144 pin 63 */
#define PIN_ESP_SPI_CS       BOARD_PIN('E', 11)  /* PE11       LQFP144 pin 64 */
#define PIN_ESP_SPI_SCK      BOARD_PIN('E', 12)  /* PE12       LQFP144 pin 65 */
#define PIN_ESP_SPI_MISO     BOARD_PIN('E', 13)  /* PE13       LQFP144 pin 66 */
#define PIN_ESP_SPI_MOSI     BOARD_PIN('E', 14)  /* PE14       LQFP144 pin 67 */
#define PIN_ESP_AI_RDY       BOARD_PIN('E', 15)  /* PE15       LQFP144 pin 68 */
#define PIN_RF_GDO0          BOARD_PIN('F',  0)  /* PF0        LQFP144 pin 10 */
#define PIN_RF_GDO2          BOARD_PIN('F',  1)  /* PF1        LQFP144 pin 11 */
#define PIN_KEY_SNOOZE       BOARD_PIN('F',  2)  /* PF2        LQFP144 pin 12 */
#define PIN_KEY_FUNC         BOARD_PIN('F',  3)  /* PF3        LQFP144 pin 13 */
#define PIN_EC1_A            BOARD_PIN('F',  4)  /* PF4        LQFP144 pin 14 */
#define PIN_EC1_B            BOARD_PIN('F',  5)  /* PF5        LQFP144 pin 15 */
#define PIN_NFC_SPI_CS       BOARD_PIN('F',  6)  /* PF6        LQFP144 pin 18 */
#define PIN_NFC_SPI_SCK      BOARD_PIN('F',  7)  /* PF7        LQFP144 pin 19 */
#define PIN_NFC_SPI_MISO     BOARD_PIN('F',  8)  /* PF8        LQFP144 pin 20 */
#define PIN_NFC_SPI_MOSI     BOARD_PIN('F',  9)  /* PF9        LQFP144 pin 21 */
#define PIN_QSPI_CLK         BOARD_PIN('F', 10)  /* PF10       LQFP144 pin 22 */
#define PIN_NFC_RST          BOARD_PIN('F', 11)  /* PF11       LQFP144 pin 49 */
#define PIN_NFC_IRQ          BOARD_PIN('F', 12)  /* PF12       LQFP144 pin 50 */
#define PIN_EC1_SW           BOARD_PIN('F', 13)  /* PF13       LQFP144 pin 53 */
#define PIN_TP_SCL           BOARD_PIN('F', 14)  /* PF14       LQFP144 pin 54 */
#define PIN_TP_SDA           BOARD_PIN('F', 15)  /* PF15       LQFP144 pin 55 */
#define PIN_TP_INT           BOARD_PIN('G',  0)  /* PG0        LQFP144 pin 56 */
#define PIN_TP_RST           BOARD_PIN('G',  1)  /* PG1        LQFP144 pin 57 */
#define PIN_CAM_PWDN         BOARD_PIN('G',  2)  /* PG2        LQFP144 pin 87 */
#define PIN_CAM_RST          BOARD_PIN('G',  3)  /* PG3        LQFP144 pin 88 */
#define PIN_ESP_BOOT         BOARD_PIN('G',  4)  /* PG4        LQFP144 pin 89 */
#define PIN_ESP_UART_RTS     BOARD_PIN('G',  5)  /* PG5        LQFP144 pin 90 */
#define PIN_QSPI_CS          BOARD_PIN('G',  6)  /* PG6        LQFP144 pin 91 */
#define PIN_RTC_INT          BOARD_PIN('G',  7)  /* PG7        LQFP144 pin 92 */
#define PIN_LCD_RST          BOARD_PIN('G',  8)  /* PG8        LQFP144 pin 93 */
#define PIN_LCD_CS           BOARD_PIN('G',  9)  /* PG9        LQFP144 pin 124 */
#define PIN_LCD_DC           BOARD_PIN('G', 10)  /* PG10       LQFP144 pin 125 */
#define PIN_ETH_TX_EN        BOARD_PIN('G', 11)  /* PG11       LQFP144 pin 126 */
#define PIN_ETH_NRST         BOARD_PIN('G', 12)  /* PG12       LQFP144 pin 127 */
#define PIN_ETH_TXD0         BOARD_PIN('G', 13)  /* PG13       LQFP144 pin 128 */
#define PIN_ETH_TXD1         BOARD_PIN('G', 14)  /* PG14       LQFP144 pin 129 */
#define PIN_IMU_INT1         BOARD_PIN('G', 15)  /* PG15       LQFP144 pin 132 */
#define PIN_HSE_IN           BOARD_PIN('H',  0)  /* PH0-OSC_IN LQFP144 pin 23 */
#define PIN_HSE_OUT          BOARD_PIN('H',  1)  /* PH1-OSC_OUT LQFP144 pin 24 */

#endif // BOARD_H
