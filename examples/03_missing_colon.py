# Example 3: Missing Colon Error
# Demonstrates: Compound statement header missing its terminating ':' colon.
# Expected FixLang output: Red error node on while_stmt expecting ':',
# diagnosing "Missing Colon", and proposing the fix: "while x < 3:".

x = 0
while x < 3
    x = x + 1
    print(x)
