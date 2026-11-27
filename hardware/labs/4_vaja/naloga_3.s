        .data
niz1:   .asciz "Prvi niz"
niz2:   .asciz "Drugi niz_"
        .space 40

        .text
        .global _start
_start:

        LDR     r0, =niz1
        LDR     r1, =niz2
        BL      append_string

stop:   B       stop


@ -------------------------------------------------------
@ PODPROGRAM append_string
@ r0 – naslov izvora
@ r1 – naslov cilja
@ -------------------------------------------------------
append_string:
        PUSH    {r4, lr}

        MOV     r2, r1          @ r2 = kazalec na konec niz2

find_end:
        LDRB    r3, [r2]        @ preberi znak
        CMP     r3, #0
        BEQ     copy_loop       @ <-- POPRAVEK: label mora biti znotraj podprograma
        ADD     r2, r2, #1
        B       find_end


copy_loop:
        LDRB    r3, [r0], #1    @ preberi iz niz1
        STRB    r3, [r2], #1    @ zapiši v niz2
        CMP     r3, #0          @ kopirali zaključno ničlo?
        BNE     copy_loop

        POP     {r4, pc}        @ vrni se
