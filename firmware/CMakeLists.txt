cmake_minimum_required(VERSION 3.20)
project(auroraos_clock_stm32h743 C CXX ASM)

set(AURORAOS_ROOT "J:/PROJECT/AuroraOS" CACHE PATH "Path to AuroraOS kernel source tree (git 38ae668); override with -DAURORAOS_ROOT=<path> (see docs/05)")

set(CMAKE_C_STANDARD 11)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_EXTENSIONS OFF)

set(CPU_FLAGS "-mcpu=cortex-m7 -mthumb -mfloat-abi=hard -mfpu=fpv5-sp-d16 -ffreestanding -fno-builtin -fno-common -Wall -Wextra -ffunction-sections -fdata-sections")

configure_file(${CMAKE_CURRENT_SOURCE_DIR}/bsp/autoconf.h ${CMAKE_CURRENT_BINARY_DIR}/autoconf.h COPYONLY)
configure_file(${CMAKE_CURRENT_SOURCE_DIR}/bsp/autoconf.h ${CMAKE_CURRENT_BINARY_DIR}/config/autoconf.h COPYONLY)
configure_file(${CMAKE_CURRENT_SOURCE_DIR}/bsp/linker_stm32h743_clock.ld ${CMAKE_CURRENT_BINARY_DIR}/linker_stm32h743_clock.ld COPYONLY)

set(CMAKE_C_FLAGS   "${CPU_FLAGS} -Oz -flto -g -include autoconf.h -DLUA_32BITS=1 -D_DEFAULT_SOURCE")
set(CMAKE_CXX_FLAGS "${CPU_FLAGS} -fno-exceptions -fno-rtti -fno-threadsafe-statics -Oz -flto -g -include autoconf.h -DLUA_32BITS=1 -D_DEFAULT_SOURCE")
set(CMAKE_ASM_FLAGS "${CPU_FLAGS}")

file(GLOB LWIP_SOURCES
    "${AURORAOS_ROOT}/3rdparty/lwip/src/api/*.c"
    "${AURORAOS_ROOT}/3rdparty/lwip/src/core/*.c"
    "${AURORAOS_ROOT}/3rdparty/lwip/src/core/ipv4/*.c"
    "${AURORAOS_ROOT}/3rdparty/lwip/src/netif/ethernet.c"
)

set(SOURCES
    # STM32H743ZIT6 Clock BSP
    ${CMAKE_CURRENT_SOURCE_DIR}/bsp/stm32h743_uart.c

    # Cortex-M7 Architecture (FPv5-SP + I/D-Cache + MPU)
    ${AURORAOS_ROOT}/arch/arm/cortex-m/cm7/boot.S
    ${AURORAOS_ROOT}/arch/arm/cortex-m/cm7/context_switch.S
    ${AURORAOS_ROOT}/arch/arm/cortex-m/cm7/early_init.cpp
    ${AURORAOS_ROOT}/boot/interrupts.cpp

    # July Microkernel Core
    ${AURORAOS_ROOT}/kernel/mm/memory.cpp
    ${AURORAOS_ROOT}/kernel/mm/mmu.cpp
    ${AURORAOS_ROOT}/kernel/core/libc.cpp
    ${AURORAOS_ROOT}/kernel/core/mutex.cpp
    ${AURORAOS_ROOT}/kernel/core/posix.cpp
    ${AURORAOS_ROOT}/kernel/core/semaphore.cpp
    ${AURORAOS_ROOT}/kernel/core/process_timer.cpp
    ${AURORAOS_ROOT}/kernel/core/ipc.cpp
    ${AURORAOS_ROOT}/kernel/core/cspace.cpp
    ${AURORAOS_ROOT}/kernel/core/device.cpp
    ${AURORAOS_ROOT}/kernel/core/syscalls.c
    ${AURORAOS_ROOT}/kernel/core/syscall_dispatcher.cpp
    ${AURORAOS_ROOT}/kernel/core/syscall_validator.cpp
    ${AURORAOS_ROOT}/kernel/core/watchdog_stub.cpp
    ${AURORAOS_ROOT}/kernel/core/symbol_export.cpp
    ${AURORAOS_ROOT}/kernel/core/ota.cpp
    ${AURORAOS_ROOT}/kernel/task/wait_queue.cpp
    ${AURORAOS_ROOT}/kernel/scheduler/frame_scheduler_v2.cpp
    ${AURORAOS_ROOT}/drivers/gpu/soft_gpu.cpp
    ${AURORAOS_ROOT}/drivers/rf/spectrum_monitor.cpp
    ${AURORAOS_ROOT}/metrics/metrics.cpp
    ${AURORAOS_ROOT}/hal/secure_storage_stub.cpp

    # VFS + LittleFS + SoftBus
    ${AURORAOS_ROOT}/vfs/vfs.cpp
    ${AURORAOS_ROOT}/vfs/ramfs.cpp
    ${AURORAOS_ROOT}/vfs/softbus.cpp
    ${AURORAOS_ROOT}/services/vfs/vfs_service.cpp
    ${AURORAOS_ROOT}/3rdparty/littlefs/lfs.c
    ${AURORAOS_ROOT}/3rdparty/littlefs/lfs_util.c

    # Security + Network (lwIP + Firewall + HIDS + Response)
    ${AURORAOS_ROOT}/security/hids/hids_monitor_task.cpp
    ${AURORAOS_ROOT}/security/response/response_monitor_task.cpp
    ${AURORAOS_ROOT}/adapter/net/sys_arch.cpp
    ${AURORAOS_ROOT}/adapter/net/aurora_dhcp_opts.c
    ${AURORAOS_ROOT}/net/net_client.cpp
    ${AURORAOS_ROOT}/net/firewall/rule_table.cpp
    ${AURORAOS_ROOT}/net/firewall/stateful_inspector.cpp
    ${AURORAOS_ROOT}/net/firewall/traffic_shaper.cpp
    ${AURORAOS_ROOT}/net/firewall/firewall_engine.cpp
    ${AURORAOS_ROOT}/net/firewall/rule_parser.cpp
    ${AURORAOS_ROOT}/services/firewall/firewall_service.cpp
    ${AURORAOS_ROOT}/services/firewall/firewall_client.cpp
    ${AURORAOS_ROOT}/services/firewall/firewall_audit.cpp
    ${AURORAOS_ROOT}/runtime/app_base.cpp
    ${AURORAOS_ROOT}/runtime/aurora_runtime.cpp
    ${AURORAOS_ROOT}/runtime/app_sandbox.cpp
    ${AURORAOS_ROOT}/net/ble/ble_signature.cpp
    ${AURORAOS_ROOT}/3rdparty/ed25519/ed25519.c
    ${LWIP_SOURCES}

    # Apps (Shell + Kernel Main + Net App + Selftest)
    ${AURORAOS_ROOT}/apps/shell.cpp
    ${AURORAOS_ROOT}/apps/kernel_selftest.cpp
    ${AURORAOS_ROOT}/apps/kernel.cpp
    ${AURORAOS_ROOT}/apps/net_app.cpp
)

add_executable(auroraos_clock_stm32h743.elf ${SOURCES})

target_include_directories(auroraos_clock_stm32h743.elf PRIVATE
    ${CMAKE_CURRENT_BINARY_DIR}
    ${CMAKE_CURRENT_SOURCE_DIR}/bsp
    ${AURORAOS_ROOT}
    ${AURORAOS_ROOT}/config
    ${AURORAOS_ROOT}/boot
    ${AURORAOS_ROOT}/kernel
    ${AURORAOS_ROOT}/kernel/core
    ${AURORAOS_ROOT}/kernel/mm
    ${AURORAOS_ROOT}/kernel/task
    ${AURORAOS_ROOT}/kernel/scheduler
    ${AURORAOS_ROOT}/kernel/interrupt
    ${AURORAOS_ROOT}/syscall
    ${AURORAOS_ROOT}/vfs
    ${AURORAOS_ROOT}/apps
    ${AURORAOS_ROOT}/apps/clock
    ${AURORAOS_ROOT}/apps/watch
    ${AURORAOS_ROOT}/net
    ${AURORAOS_ROOT}/net/firewall
    ${AURORAOS_ROOT}/net/scanner
    ${AURORAOS_ROOT}/net/wireless
    ${AURORAOS_ROOT}/drivers/usb
    ${AURORAOS_ROOT}/drivers/display
    ${AURORAOS_ROOT}/drivers/sensor
    ${AURORAOS_ROOT}/drivers/input
    ${AURORAOS_ROOT}/drivers/rtc
    ${AURORAOS_ROOT}/adapter/net
    ${AURORAOS_ROOT}/3rdparty/lwip/src/include
    ${AURORAOS_ROOT}/3rdparty/littlefs
    ${AURORAOS_ROOT}/arch/arm/cortex-m/cm7
)

target_compile_definitions(auroraos_clock_stm32h743.elf PRIVATE
    CONFIG_OTA_DEV_MODE=1
    DEBUG_BYPASS_SOFTBUS_KEY
    CONFIG_KERNEL_SELFTEST=1
    BOARD_MCU_STM32H743ZIT6=1
)

target_link_options(auroraos_clock_stm32h743.elf PRIVATE
    -T ${CMAKE_CURRENT_BINARY_DIR}/linker_stm32h743_clock.ld
    -nostartfiles
    -Wl,--gc-sections
    -Wl,-Map=${CMAKE_CURRENT_BINARY_DIR}/auroraos_clock_stm32h743.map
    -flto
    --specs=nosys.specs
)

add_custom_command(TARGET auroraos_clock_stm32h743.elf POST_BUILD
    COMMAND arm-none-eabi-objcopy -O binary $<TARGET_FILE:auroraos_clock_stm32h743.elf> ${CMAKE_CURRENT_BINARY_DIR}/auroraos_clock_stm32h743.bin
    COMMAND arm-none-eabi-objcopy -O ihex   $<TARGET_FILE:auroraos_clock_stm32h743.elf> ${CMAKE_CURRENT_BINARY_DIR}/auroraos_clock_stm32h743.hex
    COMMAND arm-none-eabi-size $<TARGET_FILE:auroraos_clock_stm32h743.elf>
    COMMENT "Generating STM32H743ZIT6 BIN/HEX and printing section sizes..."
)
