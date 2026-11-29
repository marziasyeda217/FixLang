# Example 7: Multiple Syntax Errors (Panic Mode Demonstration)
# Demonstrates: Panic-mode error recovery reporting ALL 3 syntax errors in a single run:
# 1. Assignment in condition ('if a = 1:')
# 2. Missing colon ('while b < 10')
# 3. Misspelled keyword ('whlie c > 0:')
# Expected FixLang output: 3 distinct error cards, 3 red error nodes, skipped tokens greyed out.

a = 1
if a = 1:
    print(a)

b = 5
while b < 10
    b = b + 1
    print(b)

c = 3
whlie c > 0:
    c = c - 1
    print(c)
