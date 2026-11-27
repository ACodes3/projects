        .text
        .global _start
        .align

_start:
        ldr     r0, =niz          
        mov     r1, #10            
        ldrsb   r2, [r0]           
        mov     r3, #0             
        add     r4, r0, #1         
        mov     r5, #1             

zanka:
        ldrsb   r6, [r4], #1       
        cmp     r6, r2             
        bge     naslednji          
        mov     r2, r6             
        mov     r3, r5             
naslednji:
        add     r5, r5, #1
        cmp     r5, r1
        blt     zanka              
        ldrsb   r6, [r0]           
        add     r7, r0, r3         
        strb    r6, [r7]           
        strb    r2, [r0]           

konec:    
        b       konec              

        .data
niz:    .byte  -10,0,30,11,-20,32,-22,76,54,12
