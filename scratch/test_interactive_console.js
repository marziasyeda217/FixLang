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

const code = `a = int(input("Enter first number: "))
b = int(input("Enter second number: "))
total = a + b
print("Total sum:")
print(total)`;

const rawLines = code.split(/\r?\n/);
const lexResult = tokenizeSource(code);
const parseResult = parseTokens(lexResult.tokens, rawLines);
const semResult = analyzeSemantics(parseResult.tree, rawLines);
const tac = generateTAC(parseResult.tree);
const opt = optimizeTAC(tac);
const bytecode = generateBytecode(opt.after);

console.log('--- STARTING INTERACTIVE VM RUN (No window.prompt!) ---');
// Run in interactive mode
const vm = new VirtualMachine(bytecode, { interactive: true });
let res = vm.run();

console.log('Step 1 status:', res.status, '| Prompt requested:', res.prompt);
console.log('Output so far:', res.output);

if (res.status === 'WAITING_INPUT') {
  console.log('\n--- SIMULATING USER TYPING 15 IN CONSOLE & PRESSING ENTER ---');
  res = vm.resumeWithInput('15');
  console.log('Step 2 status:', res.status, '| Prompt requested:', res.prompt);
  console.log('Output so far:', res.output);
}

if (res.status === 'WAITING_INPUT') {
  console.log('\n--- SIMULATING USER TYPING 25 IN CONSOLE & PRESSING ENTER ---');
  res = vm.resumeWithInput('25');
  console.log('Step 3 status:', res.status);
  console.log('Final output:');
  res.output.forEach(o => console.log('  > ' + o));
  console.log('Final Memory:', res.finalMemory);
}
