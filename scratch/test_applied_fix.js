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
print(str(age) + str(name))`;

const rawLines = code.split(/\r?\n/);
const lex = tokenizeSource(code);
const parse = parseTokens(lex.tokens, rawLines);
const sem = analyzeSemantics(parse.tree, rawLines);

console.log('Errors count after fix:', sem.errors.length);
if (sem.errors.length === 0) {
  const tac = generateTAC(parse.tree);
  const opt = optimizeTAC(tac);
  const bytecode = generateBytecode(opt.after);
  const vmRes = runVM(bytecode);
  console.log('VM Output:', vmRes.output);
  console.log('VM Memory:', vmRes.finalMemory);
}
