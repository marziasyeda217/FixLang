global.window = global;
require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');
require('../js/semantic.js');

function test(code) {
  console.log('--- TESTING:', code);
  const rawLines = code.split('\n');
  const lex = tokenizeSource(code);
  const parse = parseTokens(lex.tokens, rawLines);
  const sem = analyzeSemantics(parse.tree, rawLines);
  console.log('Parser errors:', parse.errors.map(e => e.title + ' | ' + e.message));
  console.log('Semantic errors:', sem.errors.map(e => e.title + ' | ' + e.message));
}

test('x = 10 / 0');
test('x = 10/0');
test('print(10 / 0)');
test('print(10/0)');
test('x = /0');
test('/0');
test('10/0');
