.data
.align
tabela: .byte 1,100,255,24,88,31,56,192,155,224,48,0,128,99,147,177
REZ:    .byte 0

.text
.global _start
_start:
    LDR r0, =tabela     
    LDR r4, =REZ        
    MOV r1, #16         @ # elt v tabele
    MOV r2, #0          @ števec = 0
    MOV r3, #90         @ meja

zanka_a:
    LDRSB r5, [r0], #1  @ predznačeno 8-bitno vrednost
    CMP r5, r3
    ADDGT r2, r2, #1    @ če je večje od 90, povečaj števec
    SUBS r1, r1, #1
    BNE zanka_a

    STRB r2, [r4]       @ shrani rezultat v REZ
end:
    B end
