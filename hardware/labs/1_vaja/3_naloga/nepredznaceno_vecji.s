.data
.align 4
tabela: .byte 1,100,255,24,88,31,56,192,155,224,48,0,128,99,147,177
REZ:    .byte 0

.text
.align 4
.global _start
_start:
    LDR r0, =tabela
    LDR r4, =REZ
    MOV r1, #16
    MOV r2, #0
    MOV r3, #100

zanka_b:
    LDRB r5, [r0], #1   @ naloži nepredznačeno
    CMP r5, r3
    ADDHI r2, r2, #1    @ če je večje (unsigned higher)
    SUBS r1, r1, #1
    BNE zanka_b

    STRB r2, [r4]
end:
    B end
