const fs = require('fs');
global.window = global;
require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');

const cases = [
  'x = input(',
  'x = int(input()',
  'x = input "hello"'
];
cases.forEach(code => {
  const lex = tokenizeSource(code);
  const parse = parseTokens(lex.tokens, code.split('\n'));
  console.log('CODE:', code);
  console.log('ERRORS:', parse.errors.map(e => ({ line: e.line, title: e.title, message: e.message })));
});
