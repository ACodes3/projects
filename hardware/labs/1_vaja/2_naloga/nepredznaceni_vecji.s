.text
.org 0x20

.align
tabela: .byte 23,54,2,76,53,57,5,1,0,11

.global _start
_start:
    LDR r0, =tabela
    MOV r1, #60
    MOV r2, #10
zanka:
    LDRB r3, [r0], #1
    CMP r3, r1
    BHI najden         
    SUBS r2, r2, #1
    BNE zanka
konec:
    B konec
najden:
    B konec
