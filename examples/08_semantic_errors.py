# Example 8: Semantic Errors
# Demonstrates: Static semantic analysis checks:
# 1. Undeclared variable 'totl' (suggests defined symbol 'total' via Levenshtein distance)
# 2. Type mismatch adding string "5" to integer 3 (suggests int("5") + 3)
# 3. Return statement outside a function
# Expected FixLang output: Detected semantic issues, suggested type casts, symbol table visualization.

total = 100
print(totl)

result = "5" + 3
return 42
