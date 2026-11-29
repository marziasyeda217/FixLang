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

const code = `x = input("Enter name: ")
y = int(input("Enter num: "))
z = x + y
print(z)`;

const lex = tokenizeSource(code);
console.log('Lexer tokens:', lex.tokens.map(t => `${t.type}:${t.value}`));
console.log('Lexer errors:', lex.errors);

const rawLines = code.split(/\r?\n/);
const parse = parseTokens(lex.tokens, rawLines);
console.log('Parser errors:', parse.errors);

const sem = analyzeSemantics(parse.tree, rawLines);
console.log('Semantic errors:', sem.errors);
