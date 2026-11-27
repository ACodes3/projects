        .text
        .org 0x20
@--------------------------------------------
@ spremenljivke
@--------------------------------------------
        .data
S1:     .byte   0b11110010      

@--------------------------------------------
@ program
@--------------------------------------------
        .align
        .global _start
_start:

        ldr     r0, =S1          
        ldrb    r1, [r0]         

@ (a) pobriši (postavi na 0) bita 7 in 6
        bic     r1, r1, #0xC0    

@ (b) bite 2, 4 in 5 postavi na 1
        orr     r1, r1, #0x34    

@ (c) bita 0 in 3 obrni (z XOR)
        eor     r1, r1, #0x09    

@ shrani rezultat nazaj v S1
        strb    r1, [r0]

@ (d) preveri ali je bit5 enak 0
        tst     r1, #0x20        
        beq     bit5_je_0        

@ (e) preveri ali je bit5 = 1 in bit2 = 0
        and     r2, r1, #0x24    
        cmp     r2, #0x20        
        beq     bit5_1_bit2_0    

        b       end              

bit5_je_0:
        b       end

bit5_1_bit2_0:
        b       end

end:    
        b       end              
