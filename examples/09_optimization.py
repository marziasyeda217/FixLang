# Example 9: Optimization (Constant Folding and Dead Code Removal)
# Demonstrates:
# 1. Constant folding: 2 * 3 * 4 is folded at compile time into 24.
# 2. Dead code removal: Statements immediately following a return are eliminated.
# Expected FixLang output: Side-by-side comparison showing folded math and faded dead code.

def compute():
    x = 2 * 3 * 4
    return x
    y = 100
    print(y)

compute()
