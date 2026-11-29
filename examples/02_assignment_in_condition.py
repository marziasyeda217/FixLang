# Example 2: Assignment in Condition Error
# Demonstrates: Accidental single '=' used in an if statement condition instead of '=='.
# Expected FixLang output: Red error node at comparison, diagnosing "Assignment in Condition",
# and proposing the fix: "if x == 5:" with High confidence.

x = 5
if x = 5:
    print("x is five")
