const fs = require('fs');
const path = require('path');

global.window = global;

require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');
require('../js/semantic.js');
require('../js/intermediate.js');
require('../js/optimizer.js');
require('../js/codegen.js');
require('../js/vm.js');

const code = `def calculate(n):
    return n * 2

total = 0
for i in range(1, 5):
    total = total + calculate(i)
    print(total)

print("Done")`;

const rawLines = code.split(/\r?\n/);
const lexResult = tokenizeSource(code);
const parseResult = parseTokens(lexResult.tokens, rawLines);
const tree = parseResult.ast || parseResult.tree;
const semResult = analyzeSemantics(tree, rawLines);
console.log('Semantic errors:', semResult.errors);

const tac = generateTAC(tree);
console.log('TAC Instructions:');
tac.forEach((ins, idx) => console.log(idx + ':', ins));

const opt = optimizeTAC(tac);
console.log('\nOptimized TAC:');
opt.after.forEach((ins, idx) => console.log(idx + ':', ins));

const bytecode = generateBytecode(opt.after);
console.log('\nBytecode:');
bytecode.forEach((b, idx) => console.log(idx + ':', b));

const vmRes = runVM(bytecode);
console.log('\nVM Result Output:', vmRes.output);
console.log('VM Memory:', vmRes.finalMemory);
console.log('VM Trace count:', vmRes.trace ? vmRes.trace.length : 'no trace');
