# Example 6: Bad Indentation Error
# Demonstrates: Block statement that fails to indent by 4 spaces.
# Expected FixLang output: Diagnoses "Bad Indentation", reports expected INDENT token,
# and proposes indenting the body line by 4 spaces.

if True:
print("This line should be indented")
