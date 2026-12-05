#include "uart.h"
#include "board.h"
#include <stdint.h>

// ============================================================================
// STM32H743ZIT6 Bare-Metal Console UART Driver (USART1: PA9=TX, PA10=RX, AF7)
// Register addresses per ST RM0433 (STM32H742/743/753/750 Reference Manual):
//   RCC    @ 0x58024400 (AHB4ENR +0xE0 bit0=GPIOAEN, APB2ENR +0xF0 bit4=USART1EN)
//   GPIOA  @ 0x58020000 (MODER +0x00, OSPEEDR +0x08, PUPDR +0x0C, AFRH +0x24)
//   USART1 @ 0x40011000 (CR1 +0x00, BRR +0x0C, ISR +0x1C, ICR +0x20, RDR +0x24, TDR +0x28)
// Default HSI clock at reset = 64 MHz -> BRR = 64000000 / 115200 = 556 (0x22C)
// ============================================================================

#define H7_REG(addr) (*(volatile uint32_t*)(uintptr_t)(addr))

#define H7_RCC_AHB4ENR   H7_REG(0x580244E0U)
#define H7_RCC_APB2ENR   H7_REG(0x580244F0U)

#define H7_GPIOA_MODER   H7_REG(0x58020000U)
#define H7_GPIOA_OSPEEDR H7_REG(0x58020008U)
#define H7_GPIOA_PUPDR   H7_REG(0x5802000CU)
#define H7_GPIOA_AFRH    H7_REG(0x58020024U)

#define H7_USART1_CR1    H7_REG(BOARD_UART0_BASE + 0x00U)
#define H7_USART1_BRR    H7_REG(BOARD_UART0_BASE + 0x0CU)
#define H7_USART1_ISR    H7_REG(BOARD_UART0_BASE + 0x1CU)
#define H7_USART1_ICR    H7_REG(BOARD_UART0_BASE + 0x20U)
#define H7_USART1_RDR    H7_REG(BOARD_UART0_BASE + 0x24U)
#define H7_USART1_TDR    H7_REG(BOARD_UART0_BASE + 0x28U)

#define H7_USART_ISR_ORE   (1U << 3)
#define H7_USART_ISR_RXNE  (1U << 5)
#define H7_USART_ISR_TXE   (1U << 7)

void uart_init(void) {
    // 1. Enable GPIOA (AHB4 bit 0) and USART1 (APB2 bit 4) clocks
    H7_RCC_AHB4ENR |= (1U << 0);
    H7_RCC_APB2ENR |= (1U << 4);
    (void)H7_RCC_APB2ENR; // Read-back barrier

    // 2. Configure PA9 (TX) & PA10 (RX) as Alternate Function (mode = 0b10), AF7
    H7_GPIOA_MODER   = (H7_GPIOA_MODER & ~((3U << 18) | (3U << 20))) | ((2U << 18) | (2U << 20));
    H7_GPIOA_OSPEEDR = (H7_GPIOA_OSPEEDR & ~((3U << 18) | (3U << 20))) | ((2U << 18) | (2U << 20));
    H7_GPIOA_PUPDR   = (H7_GPIOA_PUPDR & ~((3U << 18) | (3U << 20))) | (1U << 20); // Pull-up on RX
    H7_GPIOA_AFRH    = (H7_GPIOA_AFRH & ~((0xFU << 4) | (0xFU << 8))) | ((7U << 4) | (7U << 8));

    // 3. Configure USART1: disable -> set BRR (64MHz / 115200 = 556) -> enable TE | RE | UE
    H7_USART1_CR1 = 0U;
    H7_USART1_BRR = (BOARD_SYSCLK_FREQ + (BOARD_UART_BAUDRATE / 2U)) / BOARD_UART_BAUDRATE;
    H7_USART1_ICR = 0xFFFFFFFFU;
    H7_USART1_CR1 = (1U << 3) | (1U << 2) | (1U << 0); // TE | RE | UE
}

void uart_putc(char c) {
    while ((H7_USART1_ISR & H7_USART_ISR_TXE) == 0U) {}
    H7_USART1_TDR = (uint8_t)c;
}

char uart_getc(void) {
    if (H7_USART1_ISR & H7_USART_ISR_ORE) {
        H7_USART1_ICR = H7_USART_ISR_ORE;
    }
    while ((H7_USART1_ISR & H7_USART_ISR_RXNE) == 0U) {}
    return (char)(H7_USART1_RDR & 0xFFU);
}

void uart_puts(const char* s) {
    while (*s) {
        if (*s == '\n') {
            uart_putc('\r');
        }
        uart_putc(*s++);
    }
}

int uart_getc_nb(char* c) {
    if (H7_USART1_ISR & H7_USART_ISR_ORE) {
        H7_USART1_ICR = H7_USART_ISR_ORE;
    }
    if (H7_USART1_ISR & H7_USART_ISR_RXNE) {
        *c = (char)(H7_USART1_RDR & 0xFFU);
        return 1;
    }
    return 0;
}
