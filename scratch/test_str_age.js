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

const code = `age = 20
name = "Ali"
print(str(age) + name)`;

const rawLines = code.split(/\r?\n/);
const lexResult = tokenizeSource(code);
const parseResult = parseTokens(lexResult.tokens, rawLines);
const semResult = analyzeSemantics(parseResult.tree, rawLines);

console.log('Errors count:', semResult.errors.length);
if (semResult.errors.length > 0) {
  console.log('Error:', semResult.errors[0]);
} else {
  const tac = generateTAC(parseResult.tree);
  const opt = optimizeTAC(tac);
  const bytecode = generateBytecode(opt.after);
  const vmRes = runVM(bytecode);
  console.log('VM Output:', vmRes.output);
  console.log('VM Memory:', vmRes.finalMemory);
}
