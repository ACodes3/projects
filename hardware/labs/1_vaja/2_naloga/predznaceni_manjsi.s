.text
.org 0x20

.align
tabela: .byte 0,-5,2,-4,11,12,32,-10,-11,-22

.global _start
_start:
    LDR r0, =tabela
    MOV r1, #-11
    MOV r2, #10
zanka:
    LDRSB r3, [r0], #1
    CMP r3, r1
    BLT najden
    SUBS r2, r2, #1
    BNE zanka
konec:
    B konec
najden:
    B konec
