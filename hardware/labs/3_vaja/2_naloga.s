.text
.org 0x20

.global _start

_start:
        ldr     r1, =s1          
        bl      ldbigend         

end:    b       end


@ -----------------------------------------
@  ldbigend
@  r1 – kaže na 4 bajte v big-endian zapisu
@  r0 – vrne sestavljeno 32-bitno število
@ -----------------------------------------
ldbigend:
        ldrb    r2, [r1]         
        lsl     r0, r2, #24      

        ldrb    r2, [r1, #1]     
        lsl     r2, r2, #16
        orr     r0, r0, r2

        ldrb    r2, [r1, #2]     
        lsl     r2, r2, #8
        orr     r0, r0, r2

        ldrb    r2, [r1, #3]     
        orr     r0, r0, r2

        bx      lr


.data
.align
s1:
        .word 0x78563412
