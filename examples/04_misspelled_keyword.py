# Example 4: Misspelled Keyword Error
# Demonstrates: Levenshtein distance keyword repair for misspelled words (e.g. 'whlie').
# Expected FixLang output: Diagnoses "Misspelled Keyword", calculates edit distance to "while",
# and proposing the fix: "while x < 3:".

x = 0
whlie x < 3:
    x = x + 1
    print(x)
