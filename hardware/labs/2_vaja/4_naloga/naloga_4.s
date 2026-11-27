        .text
        .org 0x20
@--------------------------------------------
@ SPREMENLJIVKE
@--------------------------------------------
        .data
niz:    .ascii  "OR: petek 12-14"   
        .byte   0                   

@--------------------------------------------
@ PROGRAM
@--------------------------------------------
        .align
        .global _start
_start:

        ldr     r0, =niz            
        mov     r1, #0              

zanka:
        ldrb    r2, [r0, r1]        
        cmp     r2, #0              
        beq     end                 

        @ preveri, ali je znak med 'a' (97) in 'z' (122)
        cmp     r2, #'a'
        blt     naslednji           
        cmp     r2, #'z'
        bgt     naslednji          

        @ če smo tukaj, je znak mala črka
        bic     r2, r2, #0x20       
        strb    r2, [r0, r1]        

naslednji:
        add     r1, r1, #1          
        b       zanka               

end:
        b       end                 
