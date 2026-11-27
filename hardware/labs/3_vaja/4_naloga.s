.text
.org 0x20

.global _start

_start:
        ldr     r0, =tab8      
        bl      avg8           

end:    b       end


@ -----------------------------------------
@  avg8
@  r0 – kazalec na tabelo osmih bajtov
@  r0 – vrne povprečje
@  r1 – vrne ostanek pri deljenju z 8
@ -----------------------------------------
avg8:
        mov     r2, r0         
        mov     r3, #8         
        mov     r4, #0         

loop:
        ldrb    r5, [r2], #1   
        add     r4, r4, r5     
        subs    r3, r3, #1     
        bne     loop           

        mov     r0, r4, lsr #3     @ povprečje = sum / 8

        @ ostanek = spodnji 3 biti (sum & 7)
        and     r1, r4, #0b111

        bx      lr


.data
.align
tab8:
        .byte 15,120,112,34,55,23,3,6
