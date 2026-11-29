const fs = require('fs');
const path = require('path');

// Mock browser globals for Node test
global.window = global;

require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');
require('../js/semantic.js');
require('../js/intermediate.js');
require('../js/optimizer.js');
require('../js/codegen.js');
require('../js/vm.js');

function runTest(name, code, expectedResultType) {
  console.log(`\n========================================`);
  console.log(`TEST: ${name}`);
  console.log(`CODE:\n${code}`);

  const rawLines = code.split(/\r?\n/);

  // 1. Lexer
  const lexResult = tokenizeSource(code);
  const tokens = lexResult.tokens;
  const lexicalErrors = tokens.filter(t => t.isError);

  // 2. Parser
  const parseResult = parseTokens(tokens, rawLines);
  const tree = parseResult.tree;
  const lexErrorsFormatted = lexicalErrors.map(t => {
    const lineText = rawLines[t.line - 1] || '';
    let fixLine = lineText;
    if (t.suggestedFix) {
      fixLine = lineText.replace(t.value, t.suggestedFix);
    }
    return {
      line: t.line,
      column: t.column,
      title: t.title || ('LexicalError: ' + t.errorReason),
      message: t.message || t.errorReason,
      suggestedLine: fixLine
    };
  });
  const lexErrorLines = new Set(lexicalErrors.map(e => e.line));
  const filteredSyntaxErrors = (parseResult.errors || []).filter(e => !lexErrorLines.has(e.line));
  const syntaxErrors = [...lexErrorsFormatted, ...filteredSyntaxErrors];

  // 3. Semantic
  const semanticResult = analyzeSemantics(tree, rawLines);
  const semanticErrors = semanticResult.errors || [];

  const allErrors = [...syntaxErrors, ...semanticErrors];

  console.log(`-> Lexical Errors: ${lexicalErrors.length}`);
  console.log(`-> Syntax Errors:  ${syntaxErrors.length}`);
  console.log(`-> Semantic Errors: ${semanticErrors.length}`);

  if (allErrors.length > 0) {
    allErrors.forEach(err => {
      console.log(`   ❌ [Line ${err.line}] ${err.title}: ${err.message}`);
    });
  } else {
    // 4. TAC & Codegen
    const tac = generateTAC(tree);
    const opt = optimizeTAC(tac);
    const bytecode = generateBytecode(opt.after);
    const vmRes = runVM(bytecode);
    console.log(`   ✅ Execution Success! Output: ${JSON.stringify(vmRes.output)}`);
    console.log(`   Variables:`, vmRes.finalMemory);
  }
}

// Test 1: Division by Zero (The teacher's test!)
runTest("Division by Zero", `x = 10\ny = 0\nz = x / y\nprint(z)`, "semantic");

// Test 2: Literal division by zero
runTest("Literal 10 / 0", `x = 10 / 0\nprint(x)`, "semantic");

// Test 3: Undeclared Variable (NameError)
runTest("Undeclared Variable", `total = 50\nprint(totl)`, "semantic");

// Test 4: Missing Colon Syntax Error
runTest("Missing Colon", `x = 10\nif x > 5\n    print(x)`, "syntax");

// Test 5: Assignment in condition
runTest("Assignment in Condition", `x = 5\nif x = 5:\n    print("equals")`, "syntax");

// Test 6: Lexical Illegal Character
runTest("Illegal Character $", `x = 10 $ 5\nprint(x)`, "lexical");

// Test 7: Clean Valid Calculation
runTest("Valid Computation", `total = 0\nfor i in range(1, 5):\n    total = total + i * 2\nprint(total)`, "success");

// Test 8: Unclosed String
runTest("Unclosed String", `msg = "hello world\nprint(msg)`, "lexical");

// Test 9: Unsupported statement (import)
runTest("Unsupported Feature (import)", `import math\nx = math.sqrt(16)`, "syntax");

// Test 10: Identifier starting with digit (The user's exact case!)
runTest("Identifier starting with digit (2name)", `2name = "Ali"\nprint(2name)`, "lexical");

// Test 11: Fixed version of 2name
runTest("Fixed version (name = Ali)", `name = "Ali"\nprint(name)`, "success");

// Test 12: Function Arity Mismatch
runTest("Function Arity", `def calc(a, b):\n    return a + b\nprint(calc(10))`, "semantic");

// Test 13: Undeclared Function
runTest("Undeclared Function", `say_hello("World")`, "semantic");
