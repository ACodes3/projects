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
    MOV r6, #48
    MOV r7, #57

zanka_c:
    LDRB r5, [r0], #1
    CMP r5, r6
    BLO preskoci        @ če manjše od 48 → preskoči
    CMP r5, r7
    BHI preskoci        @ če večje od 57 → preskoči

    ADD r2, r2, #1      @ v intervalu [48,57]

preskoci:
    SUBS r1, r1, #1
    BNE zanka_c

    STRB r2, [r4]
end:
    B end
