global.window = global;
require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');
require('../js/semantic.js');

const code = `a = 10\nb = 0\nresult = a / b\nprint(result)`;
const rawLines = code.split('\n');
const lex = tokenizeSource(code);
const parse = parseTokens(lex.tokens, rawLines);
const sem = analyzeSemantics(parse.tree, rawLines);

console.log('Parser errors:', parse.errors.length);
console.log('Semantic errors:', sem.errors.length);
sem.errors.forEach(e => {
  console.log('Title:', e.title);
  console.log('Message:', e.message);
  console.log('Suggested Line:', e.suggestedLine);
  console.log('Original Line:', e.originalLine);
});
