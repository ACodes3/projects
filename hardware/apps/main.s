/*
 * main.s
 * STM32H750B-DK igra reakcijskega časa
 *
 * Assembly
 * Izhod na:
 *   - STM32H750B-DK 4.3" 480x272 LCD preko LTDC
 *   - USART3 preko ST-LINK VCP
 *
 * Predpostavke:
 *   TIM2 frekvenca   = 64 MHz
 *   USART3 frekvanca = 64 MHz
 *
 * LCD:
 *   RGB565 okvirni pomnilnik v notranjem AXI SRAM
 *   Naslov okvirnega pomnilnika = 0x24020000
 *   Velikost = 480 * 272 * 2 = 261120 bitov
 *
 */

.syntax unified
.cpu cortex-m7
.thumb

/* ============================================================
   Konstante
   ============================================================ */
.equ LCD_WIDTH,          480
.equ LCD_HEIGHT,         272
.equ LCD_FB,             0x24020000
.equ LCD_LINE_BYTES,     960
.equ LCD_PIXELS,         130560
.equ LCD_WHITE,          0xFFFF
.equ LCD_GREEN,          0x07E0
.equ LCD_BLACK,          0x0000

/* ============================================================
   RCC
   ============================================================ */
.equ RCC_CR,             0x58024400
.equ RCC_PLLCKSELR,      0x58024428
.equ RCC_PLLCFGR,        0x5802442C
.equ RCC_PLL3DIVR,       0x58024440
.equ RCC_PLL3FRACR,      0x58024444
.equ RCC_AHB4ENR,        0x580244E0
.equ RCC_APB3ENR,        0x580244E4
.equ RCC_APB1LENR,       0x580244E8

/* ============================================================
   GPIOB - USART3
   ============================================================ */
.equ GPIOB_MODER,        0x58020400
.equ GPIOB_OTYPER,       0x58020404
.equ GPIOB_OSPEEDR,      0x58020408
.equ GPIOB_PUPDR,        0x5802040C
.equ GPIOB_AFRH,         0x58020424

/* GPIOC - B1 gumb */
.equ GPIOC_MODER,        0x58020800
.equ GPIOC_PUPDR,        0x5802080C
.equ GPIOC_IDR,          0x58020810

/* GPIOD - LCD_DISP = PD7 */
.equ GPIOD_MODER,        0x58020C00
.equ GPIOD_BSRR,         0x58020C18

/* GPIOH - LTDC PH9 */
.equ GPIOH_MODER,        0x58021C00
.equ GPIOH_OSPEEDR,      0x58021C08
.equ GPIOH_AFRH,         0x58021C24

/* GPIOI - LTDC */
.equ GPIOI_MODER,        0x58022000
.equ GPIOI_OSPEEDR,      0x58022008
.equ GPIOI_AFRL,         0x58022020
.equ GPIOI_AFRH,         0x58022024

/* GPIOJ - LTDC + zelena LED PJ2 */
.equ GPIOJ_MODER,        0x58022400
.equ GPIOJ_OSPEEDR,      0x58022408
.equ GPIOJ_BSRR,         0x58022418
.equ GPIOJ_AFRL,         0x58022420
.equ GPIOJ_AFRH,         0x58022424

/* GPIOK - LTDC + LCD_BL = PK0 */
.equ GPIOK_MODER,        0x58022800
.equ GPIOK_OSPEEDR,      0x58022808
.equ GPIOK_BSRR,         0x58022818
.equ GPIOK_AFRL,         0x58022820

/* ============================================================
   TIM2
   ============================================================ */
.equ TIM2_CR1,           0x40000000
.equ TIM2_EGR,           0x40000014
.equ TIM2_CNT,           0x40000024
.equ TIM2_PSC,           0x40000028
.equ TIM2_ARR,           0x4000002C

/* ============================================================
   USART3
   ============================================================ */
.equ USART3_CR1,         0x40004800
.equ USART3_CR2,         0x40004804
.equ USART3_CR3,         0x40004808
.equ USART3_BRR,         0x4000480C
.equ USART3_ISR,         0x4000481C
.equ USART3_TDR,         0x40004828

/* ============================================================
   LTDC
   ============================================================ */
.equ LTDC_BASE,          0x50001000
.equ LTDC_SSCR,          0x50001008
.equ LTDC_BPCR,          0x5000100C
.equ LTDC_AWCR,          0x50001010
.equ LTDC_TWCR,          0x50001014
.equ LTDC_GCR,           0x50001018
.equ LTDC_SRCR,          0x50001024
.equ LTDC_BCCR,          0x5000102C

.equ LTDC_L1CR,          0x50001084
.equ LTDC_L1WHPCR,       0x50001088
.equ LTDC_L1WVPCR,       0x5000108C
.equ LTDC_L1CKCR,        0x50001090
.equ LTDC_L1PFCR,        0x50001094
.equ LTDC_L1CACR,        0x50001098
.equ LTDC_L1DCCR,        0x5000109C
.equ LTDC_L1BFCR,        0x500010A0
.equ LTDC_L1CFBAR,       0x500010AC
.equ LTDC_L1CFBLR,       0x500010B0
.equ LTDC_L1CFBLNR,      0x500010B4

/* ============================================================
   Izvorna koda
   ============================================================ */
.section .text
.align 2
.global main
.type main, %function
.thumb_func
main:
    /* Omogočitev GPIOB, GPIOC in GPIOJ za izvirno igro/UART. */
    ldr r0, =RCC_AHB4ENR
    ldr r1, [r0]
    orr r1, r1, #(1 << 1)       /* GPIOB */
    orr r1, r1, #(1 << 2)       /* GPIOC */
    orr r1, r1, #(1 << 9)       /* GPIOJ */
    str r1, [r0]
    ldr r1, [r0]

    /* Omogočitev TIM2 + USART3 časov. */
    ldr r0, =RCC_APB1LENR
    ldr r1, [r0]
    orr r1, r1, #(1 << 0)       /* TIM2 */
    orr r1, r1, #(1 << 18)      /* USART3 */
    str r1, [r0]
    ldr r1, [r0]

    /* PJ2 = izhod, zelena LED z aktivnim nizkim nivojem */
    ldr r0, =GPIOJ_MODER
    ldr r1, [r0]
    bic r1, r1, #(3 << 4)
    orr r1, r1, #(1 << 4)
    str r1, [r0]

    /* PC13 = vhod. */
    ldr r0, =GPIOC_MODER
    ldr r1, [r0]
    bic r1, r1, #(3 << 26)
    str r1, [r0]

    /* PC13 pull-down. */
    ldr r0, =GPIOC_PUPDR
    ldr r1, [r0]
    bic r1, r1, #(3 << 26)
    orr r1, r1, #(2 << 26)
    str r1, [r0]

    /* PB10/PB11 = USART3 AF7. */
    ldr r0, =GPIOB_MODER
    ldr r1, [r0]
    bic r1, r1, #(3 << 20)
    orr r1, r1, #(2 << 20)
    bic r1, r1, #(3 << 22)
    orr r1, r1, #(2 << 22)
    str r1, [r0]

    ldr r0, =GPIOB_OTYPER
    ldr r1, [r0]
    bic r1, r1, #(1 << 10)
    bic r1, r1, #(1 << 11)
    str r1, [r0]

    ldr r0, =GPIOB_OSPEEDR
    ldr r1, [r0]
    bic r1, r1, #(3 << 20)
    orr r1, r1, #(2 << 20)
    bic r1, r1, #(3 << 22)
    orr r1, r1, #(2 << 22)
    str r1, [r0]

    ldr r0, =GPIOB_PUPDR
    ldr r1, [r0]
    bic r1, r1, #(3 << 20)
    bic r1, r1, #(3 << 22)
    str r1, [r0]

    ldr r0, =GPIOB_AFRH
    ldr r1, [r0]
    bic r1, r1, #(0xF << 8)
    orr r1, r1, #(7 << 8)
    bic r1, r1, #(0xF << 12)
    orr r1, r1, #(7 << 12)
    str r1, [r0]

    /*USART3*/
    ldr r0, =USART3_CR1
    movs r1, #0
    str r1, [r0]

    ldr r0, =USART3_CR2
    str r1, [r0]

    ldr r0, =USART3_CR3
    str r1, [r0]

    ldr r0, =USART3_BRR
    ldr r1, =556
    str r1, [r0]

    ldr r0, =USART3_CR1
    movs r1, #1
    orr r1, r1, #(1 << 3)       /* UE + TE */
    str r1, [r0]

    /* TIM2 */
    ldr r0, =TIM2_CR1
    movs r1, #0
    str r1, [r0]

    ldr r0, =TIM2_PSC
    ldr r1, =63999
    str r1, [r0]

    ldr r0, =TIM2_ARR
    ldr r1, =0xFFFFFFFF
    str r1, [r0]

    ldr r0, =TIM2_EGR
    movs r1, #1
    str r1, [r0]

    ldr r0, =TIM2_CNT
    movs r1, #0
    str r1, [r0]

    /* LCD inicializirajte */
    bl LCD_INIT

    bl LED_OFF

    /* UART začetno sporočilo */
    ldr r0, =startup_text
    bl UART_PUTS

    /* LCD naslov */
    movs r0, #0
    bl LCD_CLEAR
    movs r0, #10
    movs r1, #28
    bl LCD_SET_CURSOR
    ldr r0, =startup_lcd_text
    bl LCD_PUTS

/* ============================================================
   Začetek igre
   ============================================================ */
game_start:
    /* Navodilo je na dnu. Prejšnji rezultat reakcije ostane viden */
    movs r0, #10
    movs r1, #230
    bl LCD_SET_CURSOR
    ldr r0, =press_start_text
    bl LCD_PUTS

    ldr r0, =press_start_text
    bl UART_PUTS

    bl WAIT_BUTTON_PRESS
    bl WAIT_BUTTON_RELEASE

    /* Počistimo staro sporočilo */
    movs r0, #0
    bl LCD_CLEAR

    movs r0, #10
    movs r1, #100
    bl LCD_SET_CURSOR
    ldr r0, =wait_text
    bl LCD_PUTS

    /* Get-ready zamik. */
    ldr r0, =80000000
    bl DELAY

    /* GO: LED sveti in na zaslonu LCD se prikaže sporočilo */
    bl LED_ON

    movs r0, #0
    bl LCD_CLEAR
    movs r0, #210
    movs r1, #110
    bl LCD_SET_CURSOR
    ldr r0, =go_text
    bl LCD_PUTS

    /* Reset in start TIM2. */
    ldr r0, =TIM2_CNT
    movs r1, #0
    str r1, [r0]

    ldr r0, =TIM2_CR1
    ldr r1, [r0]
    orr r1, r1, #1
    str r1, [r0]

    /* Čakajmo na reakcija */
    bl WAIT_BUTTON_PRESS

    /* Ustavi TIM2. */
    ldr r0, =TIM2_CR1
    ldr r1, [r0]
    bic r1, r1, #1
    str r1, [r0]

    /* r4 = reakcijski čas v približno milisekundah */
    ldr r0, =TIM2_CNT
    ldr r4, [r0]

    bl LED_OFF

    /* UART rezultat. */
    ldr r0, =reaction_text
    bl UART_PUTS
    mov r0, r4
    bl UART_PRINT_U32
    ldr r0, =milliseconds_text
    bl UART_PUTS

    /* LCD rezltat */
    movs r0, #0
    bl LCD_CLEAR
    movs r0, #80
    movs r1, #95
    bl LCD_SET_CURSOR
    ldr r0, =reaction_text
    bl LCD_PUTS
    mov r0, r4
    bl LCD_PRINT_U32
    ldr r0, =milliseconds_text
    bl LCD_PUTS

    bl WAIT_BUTTON_RELEASE
    b game_start

.ltorg

/* ============================================================
   LED
   ============================================================ */
.type LED_ON, %function
.thumb_func
LED_ON:
    ldr r0, =GPIOJ_BSRR
    ldr r1, =(1 << 18)          /* reset PJ2 -> LED on */
    str r1, [r0]
    bx lr
.ltorg

.type LED_OFF, %function
.thumb_func
LED_OFF:
    ldr r0, =GPIOJ_BSRR
    movs r1, #(1 << 2)          /* set PJ2 -> LED off */
    str r1, [r0]
    bx lr
.ltorg

/* ============================================================
   Gumb
   ============================================================ */
.type WAIT_BUTTON_PRESS, %function
.thumb_func
WAIT_BUTTON_PRESS:
    ldr r0, =GPIOC_IDR
1:
    ldr r1, [r0]
    tst r1, #(1 << 13)
    beq 1b
    bx lr
.ltorg

.type WAIT_BUTTON_RELEASE, %function
.thumb_func
WAIT_BUTTON_RELEASE:
    ldr r0, =GPIOC_IDR
1:
    ldr r1, [r0]
    tst r1, #(1 << 13)
    bne 1b
    bx lr
.ltorg

/* ============================================================
   Zamuda pri programski opremi
   ============================================================ */
.type DELAY, %function
.thumb_func
DELAY:
    subs r0, r0, #1
    bne DELAY
    bx lr

/* ============================================================
   UART
   ============================================================ */
.type UART_PUTC, %function
.thumb_func
UART_PUTC:
    push {r1, r2, lr}
    ldr r1, =USART3_ISR
1:
    ldr r2, [r1]
    tst r2, #(1 << 7)           /* TXE_TXFNF */
    beq 1b
    ldr r1, =USART3_TDR
    str r0, [r1]
    pop {r1, r2, lr}
    bx lr
.ltorg

.type UART_PUTS, %function
.thumb_func
UART_PUTS:
    push {r1, r2, r3, lr}
    mov r1, r0
1:
    ldrb r0, [r1], #1
    cmp r0, #0
    beq 2f
    bl UART_PUTC
    b 1b
2:
    pop {r1, r2, r3, lr}
    bx lr
.ltorg

.type UART_PRINT_U32, %function
.thumb_func
UART_PRINT_U32:
    push {r3, r4, r5, r6, r7, lr}
    mov r4, r0
    ldr r5, =1000000000
    movs r6, #0
1:
    udiv r7, r4, r5
    cmp r7, #0
    bne 2f
    cmp r6, #0
    bne 2f
    cmp r5, #1
    beq 2f
    b 3f
2:
    movs r6, #1
    add r0, r7, #'0'
    bl UART_PUTC
    mls r4, r7, r5, r4
3:
    mov r0, r5
    movs r1, #10
    udiv r5, r0, r1
    cmp r5, #0
    bne 1b
    pop {r3, r4, r5, r6, r7, lr}
    bx lr
.ltorg

/* ============================================================
   LCD inicializacija
   ============================================================ */
.type LCD_INIT, %function
.thumb_func
LCD_INIT:
    push {r4, r5, r6, r7, r8, lr}

    bl LCD_GPIO_INIT
    bl LCD_PLL3_INIT

    /* Vklop periferne ure LTDC: bit 3 v APB3ENR */
    ldr r0, =RCC_APB3ENR
    ldr r1, [r0]
    orr r1, r1, #(1 << 3)
    str r1, [r0]
    ldr r1, [r0]

    /* Časovni parametri RK043FN48H / STM32H750B-DK, ki jih uporablja ST BSP.
       HSYNC=41, VSYNC=10, efektivni HBP=2, VBP=2,
       aktivna ločljivost=480x272, HFP=32, VFP=2 */
    ldr r0, =LTDC_SSCR
    ldr r1, =0x00280009         /* HSW=40, VSH=9 */
    str r1, [r0]

    ldr r0, =LTDC_BPCR
    ldr r1, =0x002A000B         /* AHBP=42, AVBP=11 */
    str r1, [r0]

    ldr r0, =LTDC_AWCR
    ldr r1, =0x0215011B         /* AAW=533, AAH=283 */
    str r1, [r0]

    ldr r0, =LTDC_TWCR
    ldr r1, =0x022A011D         /* TOTALW=554, TOTALH=285 */
    str r1, [r0]

    /* Črna barva ozadja */
    ldr r0, =LTDC_BCCR
    movs r1, #0
    str r1, [r0]

    /* Ohranimo privzete nastavitve, prisilimo aktivno-nizke signale HS/VS/DE in vhodni pikselni takt */
    ldr r0, =LTDC_GCR
    ldr r1, [r0]
    ldr r2, =0xF0000001
    bic r1, r1, r2
    str r1, [r0]

    /* Okno v celozaslonskem načinu na plasti 1. */
    ldr r0, =LTDC_L1WHPCR
    ldr r1, =0x020A002B         /* stop=522, start=43 */
    str r1, [r0]

    ldr r0, =LTDC_L1WVPCR
    ldr r1, =0x011B000C         /* stop=283, start=12 */
    str r1, [r0]

    /* RGB565 pixel format = 2. */
    ldr r0, =LTDC_L1PFCR
    movs r1, #2
    str r1, [r0]

    /* Alfa konstanta 255. */
    ldr r0, =LTDC_L1CACR
    movs r1, #255
    str r1, [r0]

    /* Privzeta barva plasti = prosojna črna  */
    ldr r0, =LTDC_L1DCCR
    movs r1, #0
    str r1, [r0]

    /* BlendingFactor1=PAxCA (0x600), Factor2=PAxCA (0x007). */
    ldr r0, =LTDC_L1BFCR
    ldr r1, =0x00000607
    str r1, [r0]

    /* Naslov okvirnega pomnilnika */
    ldr r0, =LTDC_L1CFBAR
    ldr r1, =LCD_FB
    str r1, [r0]

    /* Pitch=960 bytes, line length=960+7. */
    ldr r0, =LTDC_L1CFBLR
    ldr r1, =0x03C003C7
    str r1, [r0]

    ldr r0, =LTDC_L1CFBLNR
    ldr r1, =LCD_HEIGHT
    str r1, [r0]

    /* Brez barvne legende  */
    ldr r0, =LTDC_L1CKCR
    movs r1, #0
    str r1, [r0]

    /* Izpraznimo okvirni pomnilnik, preden se vklopi zaslon/osvetlitev ozadja */
    movs r0, #0
    bl LCD_CLEAR

    /* Omogočimo sloj 1. */
    ldr r0, =LTDC_L1CR
    movs r1, #1
    str r1, [r0]

    /* Takojšnji reload. */
    ldr r0, =LTDC_SRCR
    movs r1, #1
    str r1, [r0]

    /* Omogočimo LTDC. */
    ldr r0, =LTDC_GCR
    ldr r1, [r0]
    orr r1, r1, #1
    str r1, [r0]

    /* Vklop zaslona: PD7 = 1. */
    ldr r0, =GPIOD_BSRR
    movs r1, #(1 << 7)
    str r1, [r0]

    /* Osvetlitev ozadja PK0 = 1 (polna moč, brez PWM). */
    ldr r0, =GPIOK_BSRR
    movs r1, #1
    str r1, [r0]

    movs r0, #10
    movs r1, #10
    bl LCD_SET_CURSOR

    pop {r4, r5, r6, r7, r8, lr}
    bx lr
.ltorg

/* ============================================================
   LCD GPIO
   ============================================================ */
.type LCD_GPIO_INIT, %function
.thumb_func
LCD_GPIO_INIT:
    push {r4, r5, r6, r7, lr}
    sub sp, sp, #4              /* ohraniti poravnavo sklada po 8 bajtov */

    /* Omogočimo GPIOD/H/I/J/K clocks. */
    ldr r0, =RCC_AHB4ENR
    ldr r1, [r0]
    ldr r2, =((1 << 3) | (1 << 7) | (1 << 8) | (1 << 9) | (1 << 10))
    orr r1, r1, r2
    str r1, [r0]
    ldr r1, [r0]

    /* Začnimo z izklopljenim zaslonom in osvetlitvijo */
    ldr r0, =GPIOD_BSRR
    ldr r1, =(1 << (16 + 7))
    str r1, [r0]
    ldr r0, =GPIOK_BSRR
    ldr r1, =(1 << 16)
    str r1, [r0]

    /* PH9 -> AF14 LTDC. */
    ldr r0, =GPIOH_MODER
    ldr r1, [r0]
    ldr r2, =0x000C0000
    bic r1, r1, r2
    ldr r2, =0x00080000
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =GPIOH_OSPEEDR
    ldr r1, [r0]
    ldr r2, =0x000C0000
    bic r1, r1, r2
    ldr r2, =0x00080000
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =GPIOH_AFRH
    ldr r1, [r0]
    bic r1, r1, #0xF0
    orr r1, r1, #0xE0
    str r1, [r0]

    /* PI0, PI1, PI9, PI12, PI14, PI15 -> AF14. */
    ldr r0, =GPIOI_MODER
    ldr r1, [r0]
    ldr r2, =0xF30C000F
    bic r1, r1, r2
    ldr r2, =0xA208000A
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =GPIOI_OSPEEDR
    ldr r1, [r0]
    ldr r2, =0xF30C000F
    bic r1, r1, r2
    ldr r2, =0xA208000A
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =GPIOI_AFRL
    ldr r1, [r0]
    bic r1, r1, #0xFF
    orr r1, r1, #0xEE
    str r1, [r0]

    ldr r0, =GPIOI_AFRH
    ldr r1, [r0]
    ldr r2, =0xFF0F00F0
    bic r1, r1, r2
    ldr r2, =0xEE0E00E0
    orr r1, r1, r2
    str r1, [r0]

    /* PJ0, PJ1, PJ3..PJ15 -> AF14; ohranimo PJ2 LED. */
    ldr r0, =GPIOJ_MODER
    ldr r1, [r0]
    ldr r2, =0xFFFFFFCF
    bic r1, r1, r2
    ldr r2, =0xAAAAAA8A
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =GPIOJ_OSPEEDR
    ldr r1, [r0]
    ldr r2, =0xFFFFFFCF
    bic r1, r1, r2
    ldr r2, =0xAAAAAA8A
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =GPIOJ_AFRL
    ldr r1, [r0]
    ldr r2, =0xFFFFF0FF
    bic r1, r1, r2
    ldr r2, =0xEEEEE0EE
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =GPIOJ_AFRH
    ldr r1, =0xEEEEEEEE
    str r1, [r0]

    /* PK2..PK7 -> AF14. */
    ldr r0, =GPIOK_MODER
    ldr r1, [r0]
    ldr r2, =0x0000FFF0
    bic r1, r1, r2
    ldr r2, =0x0000AAA0
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =GPIOK_OSPEEDR
    ldr r1, [r0]
    ldr r2, =0x0000FFF0
    bic r1, r1, r2
    ldr r2, =0x0000AAA0
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =GPIOK_AFRL
    ldr r1, [r0]
    ldr r2, =0xFFFFFF00
    bic r1, r1, r2
    ldr r2, =0xEEEEEE00
    orr r1, r1, r2
    str r1, [r0]

    /* PD7 = izhod za LCD_DISP. */
    ldr r0, =GPIOD_MODER
    ldr r1, [r0]
    ldr r2, =(3 << 14)
    bic r1, r1, r2
    ldr r2, =(1 << 14)
    orr r1, r1, r2
    str r1, [r0]

    /* PK0 = izhod za polno osvetlitev ozadja.*/
    ldr r0, =GPIOK_MODER
    ldr r1, [r0]
    bic r1, r1, #3
    orr r1, r1, #1
    str r1, [r0]

    add sp, sp, #4
    pop {r4, r5, r6, r7, lr}
    bx lr
.ltorg

/* ============================================================
   PLL3 ZA PIKSELNO URO LCD-JA
   ============================================================ */
.type LCD_PLL3_INIT, %function
.thumb_func
LCD_PLL3_INIT:
    push {r4, r5, r6, lr}

    /* Onemogočimo PLL3. */
    ldr r0, =RCC_CR
    ldr r1, [r0]
    bic r1, r1, #(1 << 28)
    str r1, [r0]
1:
    ldr r1, [r0]
    tst r1, #(1 << 29)
    bne 1b

    /* Preberimo že izbrani skupni vir PLL */
    ldr r0, =RCC_PLLCKSELR
    ldr r1, [r0]
    ands r2, r1, #3

    /* Očistimo DIVM3 bits [25:20]. */
    ldr r3, =0x03F00000
    bic r1, r1, r3

    cmp r2, #2                  /* HSE */
    beq 3f
    cmp r2, #1                  /* CSI */
    beq 2f

    /* Default / HSI: M3=16. */
    ldr r3, =(16 << 20)
    orr r1, r1, r3
    str r1, [r0]
    ldr r4, =0x4F0102BF         /* N=192, P=2, Q=2, R=80 */
    b 4f

2:  /* CSI 4 MHz: M3=1. */
    ldr r3, =(1 << 20)
    orr r1, r1, r3
    str r1, [r0]
    ldr r4, =0x4F0102BF
    b 4f

3:  /* HSE 25 MHz: uradna ura */
    ldr r3, =(5 << 20)
    orr r1, r1, r3
    str r1, [r0]
    ldr r4, =0x5201029F         /* N=160, P=2, Q=2, R=83 */

4:
    /* Območje PLL3 = 4..8 MHz, široki VCO, delni izklop, izhod R vklopljen */
    ldr r0, =RCC_PLLCFGR
    ldr r1, [r0]
    ldr r2, =((3 << 10) | (1 << 9) | (1 << 8) | (1 << 24))
    bic r1, r1, r2
    ldr r2, =((2 << 10) | (1 << 24))
    orr r1, r1, r2
    str r1, [r0]

    ldr r0, =RCC_PLL3DIVR
    str r4, [r0]

    ldr r0, =RCC_PLL3FRACR
    movs r1, #0
    str r1, [r0]

    /* Vklopimo PLL3 in počakamo, da je pripravljen */
    ldr r0, =RCC_CR
    ldr r1, [r0]
    orr r1, r1, #(1 << 28)
    str r1, [r0]
5:
    ldr r1, [r0]
    tst r1, #(1 << 29)
    beq 5b

    pop {r4, r5, r6, lr}
    bx lr
.ltorg

/* ============================================================
   LCD DRAWING
   ============================================================ */
.type LCD_CLEAR, %function
.thumb_func
LCD_CLEAR:
    push {r1, r2, r3, lr}
    ldr r1, =LCD_FB
    ldr r2, =LCD_PIXELS
1:
    strh r0, [r1], #2
    subs r2, r2, #1
    bne 1b
    pop {r1, r2, r3, lr}
    bx lr
.ltorg

/* r0=x, r1=y */
.type LCD_SET_CURSOR, %function
.thumb_func
LCD_SET_CURSOR:
    ldr r2, =lcd_cursor_x
    str r0, [r2]
    ldr r2, =lcd_cursor_y
    str r1, [r2]
    bx lr
.ltorg

/* r0 = zero-terminated string */
.type LCD_PUTS, %function
.thumb_func
LCD_PUTS:
    push {r4, r5, r6, lr}
    mov r4, r0
1:
    ldrb r0, [r4], #1
    cmp r0, #0
    beq 2f
    bl LCD_PUTC
    b 1b
2:
    pop {r4, r5, r6, lr}
    bx lr
.ltorg

/* r0 = ASCII karakterji */
.type LCD_PUTC, %function
.thumb_func
LCD_PUTC:
    push {r4, r5, r6, r7, r8, lr}
    mov r4, r0

    cmp r4, #13                 /* CR: ignoriraj */
    beq 9f

    ldr r5, =lcd_cursor_x
    ldr r6, =lcd_cursor_y

    cmp r4, #10                 /* LF */
    bne 2f
    movs r0, #10
    str r0, [r5]
    ldr r1, [r6]
    adds r1, r1, #18
    cmp r1, #250
    itt hi
    movhi r1, #10
    strhi r1, [r6]
    bls 1f
    b 9f
1:
    str r1, [r6]
    b 9f

2:
    ldr r1, [r5]                /* x */
    ldr r2, [r6]                /* y */
    mov r0, r4
    ldr r3, =LCD_WHITE
    bl LCD_DRAW_CHAR

    ldr r0, [r5]
    adds r0, r0, #12
    cmp r0, #468
    bls 8f

    movs r0, #10
    str r0, [r5]
    ldr r1, [r6]
    adds r1, r1, #18
    cmp r1, #250
    itt hi
    movhi r1, #10
    strhi r1, [r6]
    bls 7f
    b 9f
7:
    str r1, [r6]
    b 9f
8:
    str r0, [r5]
9:
    pop {r4, r5, r6, r7, r8, lr}
    bx lr
.ltorg

/*
 * LCD_DRAW_CHAR
 * r0 = ASCII
 * r1 = x
 * r2 = y
 * r3 = RGB565 color
 *
 * 5x7 glyph, drawn 2x -> 10x14 pixels, 12-pixel advance.
 */
.type LCD_DRAW_CHAR, %function
.thumb_func
LCD_DRAW_CHAR:
    push {r4, r5, r6, r7, r8, r9, r10, lr}
    mov r4, r0                  /* char */
    mov r5, r1                  /* x */
    mov r6, r2                  /* y */
    mov r7, r3                  /* color */

    ldr r8, =font_table
1:  /*  Poiščimo zapis s šestimi bajti: ASCII + pet stolpcev */
    ldrb r9, [r8]
    cmp r9, #0xFF
    beq 2f
    cmp r9, r4
    beq 3f
    adds r8, r8, #6
    b 1b
2:
    ldr r8, =font_question
3:
    adds r8, r8, #1
    movs r4, #0                /* stolpec */

4:
    ldrb r9, [r8, r4]
    movs r10, #0               /* vrstica */
5:
    movs r0, #1
    lsl r0, r0, r10
    tst r9, r0
    beq 6f

    /* naslov = FB + (y + vrstica*2)*960 + (x + stolpec*2)*2  */
    add r0, r6, r10, lsl #1
    ldr r1, =LCD_LINE_BYTES
    mul r0, r0, r1
    add r0, r0, r5, lsl #1
    add r0, r0, r4, lsl #2
    ldr r1, =LCD_FB
    add r0, r0, r1

    strh r7, [r0]
    strh r7, [r0, #2]
    add r0, r0, #LCD_LINE_BYTES
    strh r7, [r0]
    strh r7, [r0, #2]

6:
    adds r10, r10, #1
    cmp r10, #7
    blo 5b

    adds r4, r4, #1
    cmp r4, #5
    blo 4b

    pop {r4, r5, r6, r7, r8, r9, r10, lr}
    bx lr
.ltorg

/*  r0 = 32-bitno celo število brez predznaka  */
.type LCD_PRINT_U32, %function
.thumb_func
LCD_PRINT_U32:
    push {r4, r5, r6, r7, r8, lr}
    mov r4, r0
    ldr r5, =1000000000
    movs r6, #0
1:
    udiv r7, r4, r5
    cmp r7, #0
    bne 2f
    cmp r6, #0
    bne 2f
    cmp r5, #1
    beq 2f
    b 3f
2:
    movs r6, #1
    add r0, r7, #'0'
    bl LCD_PUTC
    mls r4, r7, r5, r4
3:
    mov r0, r5
    movs r1, #10
    udiv r5, r0, r1
    cmp r5, #0
    bne 1b
    pop {r4, r5, r6, r7, r8, lr}
    bx lr
.ltorg


/* ============================================================
      MINIMALNI STUBI ZA SISTEMSKE KLICE V NEWLIB-U
   ============================================================ */

.global _close
.type _close, %function
.thumb_func
_close:
    mvn r0, #0                 /* return -1 */
    bx lr

.global _lseek
.type _lseek, %function
.thumb_func
_lseek:
    mvn r0, #0                 /* return -1 */
    bx lr

.global _read
.type _read, %function
.thumb_func
_read:
    mvn r0, #0                 /* return -1 */
    bx lr

.global _write
.type _write, %function
.thumb_func
_write:
    mov r0, r2
    bx lr

/* ============================================================
   Spremenljivke
   ============================================================ */
.section .bss
.align 2
lcd_cursor_x:
    .space 4
lcd_cursor_y:
    .space 4

/* ============================================================
   STRINGS + 5x7 FONT
   ============================================================ */
.section .rodata
.align 2

startup_text:
    .asciz "\r\nSTM32H750B-DK Reaction Time Game\r\n"

startup_lcd_text:
    .asciz "STM32H750B-DK\r\nReaction Time Game"

press_start_text:
    .asciz "Press B1 to start...\r\n"

wait_text:
    .asciz "Wait for green LED..."

go_text:
    .asciz "GO!"

reaction_text:
    .asciz "Reaction time: "

milliseconds_text:
    .asciz " ms\r\n"

/*
 * Vsak zapis je:
 *   .byte ASCII, col0, col1, col2, col3, col4
 * Biti 0..6 predstavljajo piksle od zgoraj navzdol.
 * Shranjeni so le znaki, ki jih ta program potrebuje.
 */
font_table:
    .byte ' ', 0x00,0x00,0x00,0x00,0x00
    .byte '!', 0x00,0x00,0x5F,0x00,0x00
    .byte '-', 0x08,0x08,0x08,0x08,0x08
    .byte '.', 0x00,0x60,0x60,0x00,0x00
    .byte ':', 0x00,0x36,0x36,0x00,0x00

    .byte '0', 0x3E,0x51,0x49,0x45,0x3E
    .byte '1', 0x00,0x42,0x7F,0x40,0x00
    .byte '2', 0x42,0x61,0x51,0x49,0x46
    .byte '3', 0x21,0x41,0x45,0x4B,0x31
    .byte '4', 0x18,0x14,0x12,0x7F,0x10
    .byte '5', 0x27,0x45,0x45,0x45,0x39
    .byte '6', 0x3C,0x4A,0x49,0x49,0x30
    .byte '7', 0x01,0x71,0x09,0x05,0x03
    .byte '8', 0x36,0x49,0x49,0x49,0x36
    .byte '9', 0x06,0x49,0x49,0x29,0x1E

    .byte 'A', 0x7E,0x11,0x11,0x11,0x7E
    .byte 'B', 0x7F,0x49,0x49,0x49,0x36
    .byte 'D', 0x7F,0x41,0x41,0x22,0x1C
    .byte 'E', 0x7F,0x49,0x49,0x49,0x41
    .byte 'G', 0x3E,0x41,0x49,0x49,0x7A
    .byte 'H', 0x7F,0x08,0x08,0x08,0x7F
    .byte 'K', 0x7F,0x08,0x14,0x22,0x41
    .byte 'L', 0x7F,0x40,0x40,0x40,0x40
    .byte 'M', 0x7F,0x02,0x0C,0x02,0x7F
    .byte 'O', 0x3E,0x41,0x41,0x41,0x3E
    .byte 'P', 0x7F,0x09,0x09,0x09,0x06
    .byte 'R', 0x7F,0x09,0x19,0x29,0x46
    .byte 'S', 0x46,0x49,0x49,0x49,0x31
    .byte 'T', 0x01,0x01,0x7F,0x01,0x01
    .byte 'W', 0x3F,0x40,0x38,0x40,0x3F

    .byte 'a', 0x20,0x54,0x54,0x54,0x78
    .byte 'c', 0x38,0x44,0x44,0x44,0x20
    .byte 'd', 0x38,0x44,0x44,0x48,0x7F
    .byte 'e', 0x38,0x54,0x54,0x54,0x18
    .byte 'f', 0x08,0x7E,0x09,0x01,0x02
    .byte 'g', 0x0C,0x52,0x52,0x52,0x3E
    .byte 'i', 0x00,0x44,0x7D,0x40,0x00
    .byte 'm', 0x7C,0x04,0x18,0x04,0x78
    .byte 'n', 0x7C,0x08,0x04,0x04,0x78
    .byte 'o', 0x38,0x44,0x44,0x44,0x38
    .byte 'r', 0x7C,0x08,0x04,0x04,0x08
    .byte 's', 0x48,0x54,0x54,0x54,0x20
    .byte 't', 0x04,0x3F,0x44,0x40,0x20
    .byte 'y', 0x0C,0x50,0x50,0x50,0x3C

    .byte 0xFF, 0,0,0,0,0

font_question:
    .byte '?', 0x02,0x01,0x51,0x09,0x06

