        .text
        .org 0x20

@--------------------------------------------
@   Program: Prešteje števila, kjer bit0=1, bit6=0, bit7=0
@--------------------------------------------

        .align
        .global _start
_start:

        ldr     r0, =tabela        
        mov     r1, #16            
        mov     r2, #0             

zanka:
        ldrb    r3, [r0], #1      
        tst     r3, #0x01          
        beq     naslednji          

        tst     r3, #0x40          
        bne     naslednji          

        tst     r3, #0x80          
        bne     naslednji          

        add     r2, r2, #1         

naslednji:
        subs    r1, r1, #1         
        bne     zanka              

        @ shrani rezultat v 8-bitno spremenljivko REZ
        ldr     r4, =REZ
        strb    r2, [r4]

konec:
        b       konec              

@--------------------------------------------
        .data
@--------------------------------------------
tabela: .byte 1,100,255,24,88,31,56,192,155,224,48,0,128,99,147,177
REZ:    .byte 0                    
