const fs = require('fs');
global.window = global;
require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');
require('../js/semantic.js');

const code = `age = 20
name = "Ali"
print(age + str(name))`;

const rawLines = code.split(/\r?\n/);
const lexResult = tokenizeSource(code);
const parseResult = parseTokens(lexResult.tokens, rawLines);
const semResult = analyzeSemantics(parseResult.tree, rawLines);

console.log('Errors count:', semResult.errors.length);
semResult.errors.forEach(e => {
  console.log('Error title:', e.title);
  console.log('Error reason:', e.reason || e.message);
  console.log('Original line:', e.originalLine);
  console.log('Suggested line:', e.suggestedLine);
});
