const fs = require('fs');
global.window = global;
require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');

const code = 'age = 20\nname = "Ali"\nprint(age + str(name))';
const lex = tokenizeSource(code);
const parse = parseTokens(lex.tokens, code.split('\n'));
console.log('Parse tree statement 2:', JSON.stringify(parse.tree.children[2], null, 2));
