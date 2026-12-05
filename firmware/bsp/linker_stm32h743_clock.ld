/* ============================================================================
 * AuroraOS All-in-One Clock (auroraos-all) V1.0 — STM32H743ZIT6 Linker Script
 *
 * Physical Memory Map (STM32H743ZIT6 LQFP144, 2MB Flash / 1MB RAM):
 *   FLASH      : 0x08000000, 2 MB    (Bank1 1MB + Bank2 1MB; July Microkernel + apps)
 *   DTCM_RAM   : 0x20000000, 128 KB  (Zero-wait-state: data/bss/heap/stack)
 *   AXI_SRAM   : 0x24000000, 512 KB  (3.5" 320x480 RGB565 FrameBuffer, DCMI frames, DMA)
 *   SRAM1..3   : 0x30000000, 288 KB  (Ethernet / SDMMC / SAI DMA buffers)
 *   QSPI_FLASH : 0x90000000, 16 MB   (W25Q128JVSIQ: LittleFS / .afont / OTA / Audio)
 * ============================================================================ */

MEMORY
{
    FLASH      (rx)  : ORIGIN = 0x08000000, LENGTH = 2048K
    RAM        (rwx) : ORIGIN = 0x20000000, LENGTH = 128K
    AXI_SRAM   (rwx) : ORIGIN = 0x24000000, LENGTH = 512K
    SRAM123    (rwx) : ORIGIN = 0x30000000, LENGTH = 288K
    QSPI_FLASH (rx)  : ORIGIN = 0x90000000, LENGTH = 16M
}

_stack_size = 0x1000; /* 4 KB MSP boot stack in DTCM */

_flash_start = ORIGIN(FLASH);
_flash_end   = ORIGIN(FLASH) + LENGTH(FLASH);

SECTIONS
{
    .isr_vector : {
        . = ALIGN(4);
        KEEP(*(.isr_vector))
        . = ALIGN(4);
    } > FLASH

    .text : {
        . = ALIGN(4);
        *(.text)
        *(.text*)
        *(.rodata)
        *(.rodata*)
        . = ALIGN(4);
    } > FLASH

    .ARM.exidx : {
        __exidx_start = .;
        *(.ARM.exidx* .gnu.linkonce.armexidx.*)
        __exidx_end = .;
    } > FLASH

    _sidata = LOADADDR(.data);

    .data : {
        . = ALIGN(8);
        _sdata = .;
        *(.fastram.data)
        *(.dtcm.data)
        *(.data)
        *(.data*)
        . = ALIGN(8);
        _edata = .;
    } > RAM AT> FLASH

    .bss : {
        . = ALIGN(8);
        _sbss = .;
        __bss_start__ = _sbss;
        *(.fastram)
        *(.fastram*)
        *(.dtcm)
        *(.dtcm*)
        *(.ccmram)
        *(.ccmram*)
        *(.bss)
        *(.bss*)
        *(COMMON)
        . = ALIGN(8);
        _ebss = .;
        __bss_end__ = _ebss;
    } > RAM

    /* AXI SRAM: 3.5" LCD FrameBuffer, OV2640 DCMI frame buffers, font LRU */
    .axi_sram (NOLOAD) : {
        . = ALIGN(32);
        _saxi = .;
        *(.axi_sram)
        *(.axi_sram*)
        . = ALIGN(32);
        _eaxi = .;
    } > AXI_SRAM

    /* SRAM1-3 (D2 domain): ETH / SDMMC1 / SAI / DCMI DMA buffers */
    .sram123 (NOLOAD) : {
        . = ALIGN(32);
        _ssram123 = .;
        *(.sram123)
        *(.sram123*)
        . = ALIGN(32);
        _esram123 = .;
    } > SRAM123

    . = ALIGN(8);
    end = .;
    _end = .;
    __end__ = .;
    _heap_start = .;

    _estack = ORIGIN(RAM) + LENGTH(RAM);
    _heap_end = _estack - _stack_size;
}
