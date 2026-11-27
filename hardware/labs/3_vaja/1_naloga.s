.text
.org 0x20

.global _start

_start:
        mov     r0, #0b01011011     
        ldr     r1, =tab8            
        bl      paser               

end:    b       end                  


@ ---------------------------------------------------
@  Podprogram: paser
@  r0 – vhodno 8-bitno število
@  r1 – kazalec na 8 bajtov izhoda
@  Izhod: v r1..r1+7 se zapiše 8 bitov od MSB proti LSB
@ ---------------------------------------------------
paser:
        mov     r2, #8              

loop:
        lsl     r0, r0, #24          
        lsr     r0, r0, #24          

        @ r0 zdaj vsebuje MSB bit (0 ali 1)
        strb    r0, [r1], #1         

        lsl     r0, r0, #1           
        subs    r2, r2, #1           
        bne     loop                 

        bx      lr


.data
.align
tab8:
        .space 8       
