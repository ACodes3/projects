.text
.org 0x20
@ spremenljivke
.align
S1: .byte 25     @ primer vrednosti
S2: .byte 40

.global _start
_start:
    LDR r0, =S1
    LDR r1, =S2
    LDRB r2, [r0]    
    LDRB r3, [r1]    

    CMP r2, r3       @ primerjaj S1 in S2
    BHI s1_vecji     @ če je S1 > S2, skoči tja
    BLO s2_vecji     @ če je S1 < S2, skoči tja

enaka:
    B end

s1_vecji:
    SUB r2, r2, r3
    STRB r2, [r0]
    B end

s2_vecji:
    SUB r3, r3, r2
    STRB r3, [r1]
    B end

end:
    B end
