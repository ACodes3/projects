.text
.org 0x20

.global _start

_start:
        ldr     r0, =0x12345678     
        ldr     r1, =s1             
        bl      stbigend

end:    b       end


@ -----------------------------------------
@  stbigend
@  r0 – 32-bitno število
@  r1 – pomnilniški naslov
@  Zapiše big-endian: MSB → LSB
@ -----------------------------------------
stbigend:
        mov     r2, r0              

        lsr     r3, r2, #24         
        strb    r3, [r1]            

        lsr     r3, r2, #16         
        strb    r3, [r1, #1]

        lsr     r3, r2, #8          
        strb    r3, [r1, #2]

        strb    r2, [r1, #3]        

        bx      lr


.data
.align
s1:
        .space 4
