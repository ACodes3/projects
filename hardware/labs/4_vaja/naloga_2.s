        .data
niz:    .ascii  "ABRAKADABRA"
        .byte   0           @ zaključna ničla
chr:    .byte   'R'         @ iskani znak

        .text
        .global _start
_start:

        LDR     r1, =niz        @ r1 = naslov niza
        LDR     r2, =chr        @ r2 = naslov spremenljivke CHR
        LDRB    r3, [r2]        @ r3 = iskani znak

        MOV     r0, #0          @ r0 = rezultat (indeks), privzeto 0
        MOV     r4, #1          @ r4 = trenutni indeks (1-based)

zanka:
        LDRB    r5, [r1]        @ naloži znak iz niza
        CMP     r5, #0          @ konec niza?
        BEQ     konec           @ če je 0 → konec

        CMP     r5, r3          @ trenutni znak == iskani?
        BNE     nadaljuj
        MOV     r0, r4          @ shrani indeks zadnje najdbe

nadaljuj:
        ADD     r1, r1, #1      @ premakni se na naslednji znak
        ADD     r4, r4, #1      @ index +1
        B       zanka

konec:
        B       konec           @ neskončna zanka (konec programa)
