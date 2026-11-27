.text
.org 0x20
.align
S1: .byte 25
S2: .byte 40

.global _start
_start:
    LDR r0, =S1
    LDR r1, =S2
    LDRB r2, [r0]
    LDRB r3, [r1]

    CMP r2, r3

    SUBHI r2, r2, r3       @ S1 > S2 ?
    STRHIB r2, [r0]

    SUBLO r3, r3, r2       @ S1 < S2 ?
    STRLOB r3, [r1]

end:
    B end
