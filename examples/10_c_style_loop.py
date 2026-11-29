# Example 10: C-Style Loop Syntax Error
# Demonstrates: Student accidentally writing C/Java-style for(i =0; i<=10; i++) syntax.
# Expected FixLang output:
# 1. Diagnoses C-Style For Loop, explains Python uses range(), suggests "for i in range(11):"
# 2. Diagnoses Bad Indentation on print(i), suggests 4-space indentation.

for(i =0; i<=10; i++):
print(i)
