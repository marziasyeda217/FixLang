const fs = require('fs');
global.window = global;
require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');
require('../js/semantic.js');
require('../js/intermediate.js');
require('../js/optimizer.js');
require('../js/codegen.js');
require('../js/vm.js');

const cases = [
  {
    name: '1. Unclosed input() parenthesis',
    code: 'x = input(\nprint(x)'
  },
  {
    name: '2. Unclosed int(input() parenthesis',
    code: 'x = int(input()\nprint(x)'
  },
  {
    name: '3. Input String + Number without int()',
    code: 'n = input("Enter: ")\ny = n + 5\nprint(y)'
  },
  {
    name: '4. Input String subtraction',
    code: 'n = input("Enter: ")\ny = n - 5\nprint(y)'
  },
  {
    name: '5. input() too many arguments',
    code: 'x = input("prompt1", "prompt2")\nprint(x)'
  },
  {
    name: '6. int() missing required argument',
    code: 'x = int()\nprint(x)'
  },
  {
    name: '7. int() too many arguments',
    code: 'x = int(1, 2, 3)\nprint(x)'
  },
  {
    name: '8. Undeclared variable in prompt',
    code: 'x = input(un_declared_prompt)\nprint(x)'
  },
  {
    name: '9. Runtime ValueError on invalid int literal',
    code: 'x = int(input())\nprint(x)',
    inputs: ['not_a_number']
  },
  {
    name: '10. Multiple input errors sorted by line',
    code: 'x = int()\ny = input("a", "b")\nz = x - "str"'
  }
];

cases.forEach(c => {
  console.log('\n----------------------------------------');
  console.log('TEST:', c.name);
  console.log('CODE:\n' + c.code);

  const rawLines = c.code.split(/\r?\n/);
  const lexResult = tokenizeSource(c.code);
  const parseResult = parseTokens(lexResult.tokens, rawLines);
  const semResult = analyzeSemantics(parseResult.tree, rawLines);

  const allErrors = [...(parseResult.errors || []), ...(semResult.errors || [])];
  allErrors.sort((a, b) => (a.line || 0) - (b.line || 0));

  console.log(`Total Errors Detected: ${allErrors.length}`);
  allErrors.forEach(err => {
    console.log(`  -> [Line ${err.line}] [${err.phase || 'syntax'}] ${err.title}: ${err.message || err.reason}`);
    if (err.suggestedLine) {
      console.log(`     Suggested Fix: ${err.suggestedLine.trim()}`);
    }
  });

  if (allErrors.length === 0 && c.inputs) {
    const tac = generateTAC(parseResult.tree);
    const opt = optimizeTAC(tac);
    const bytecode = generateBytecode(opt.after);
    const vmRes = runVM(bytecode, { inputs: c.inputs });
    if (vmRes.runtimeError) {
      console.log(`  -> [Runtime Error] ${vmRes.runtimeError}`);
    }
  }
});
