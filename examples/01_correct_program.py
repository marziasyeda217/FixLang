# Example 1: Fully Correct Mini Python Program
# Demonstrates: Functions, loops, variable assignment, and print statements.
# Expected FixLang output: Zero syntax errors, builds full parse tree, generates TAC,
# folds constants, and executes on the Stack VM printing 0, 1, 2, 3, 4 and "Finished".

def greet(name):
    print("Welcome")
    return name

total = 0
for i in range(5):
    total = total + i
    print(total)

print("Finished")
