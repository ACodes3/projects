.text
.org 0x20

.align
.global _start
_start:

    MOV  R0, #0        @ naloži 0
    SUBS R0, R0, #1    @ odštej 1
    ADDS R0, R0, #2    @ prištej 2

end: 
    b end
