.text
.org 0x20
.align
S1: .byte -25
S2: .byte 40

.global _start
_start:
    LDR r0, =S1
    LDR r1, =S2
    LDRSB r2, [r0]     @ predznačeno S1
    LDRSB r3, [r1]     @ predznačeno S2

    CMP r2, r3
    BGT s1_vecji       @ >
    BLT s2_vecji       @ <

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
