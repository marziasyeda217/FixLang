const fs = require('fs');
global.window = global;
require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');

function getNodeText(node) {
  if (!node) return '';
  const getTokens = (n) => {
    let tList = [];
    if (n.tokens) tList = tList.concat(n.tokens);
    if (n.children) {
      for (const c of n.children) tList = tList.concat(getTokens(c));
    }
    return tList;
  };
  const toks = getTokens(node).filter(t => t.type !== 'NEWLINE' && t.type !== 'EOF');
  toks.sort((a, b) => (a.column || 0) - (b.column || 0));
  return toks.map(t => t.raw !== undefined ? t.raw : t.value).join('');
}

const code = `age = 20
name = "Ali"
print(age + str(name))`;

const lex = tokenizeSource(code);
const parse = parseTokens(lex.tokens, code.split('\n'));
const printStmt = parse.tree.children[2].children[0].children[0];
const arithNode = printStmt.children[0].children[0].children[0].children[0].children[0].children[0].children[0];

console.log('Arith rule:', arithNode.rule);
console.log('Child 0 text:', getNodeText(arithNode.children[0]));
console.log('Child 1 text:', getNodeText(arithNode.children[1]));
