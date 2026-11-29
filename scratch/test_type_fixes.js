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

const testCases = [
  'age = 20\nname = "Ali"\nprint(age + str(name))',
  'age = 20\nname = "Ali"\nprint(name + age)',
  'num = input("Enter: ")\ntotal = num + 10',
  'num = input("Enter: ")\ndiff = num - 5'
];

testCases.forEach((code, idx) => {
  const lines = code.split('\n');
  const targetLine = lines[lines.length - 1];
  console.log(`\nTest ${idx + 1}: ${targetLine}`);
  
  // Test replacement logic
  if (idx === 0) {
    // age + str(name): left is age (number), right is str(name) (string)
    const fixed = targetLine.replace(/\bage\b/, 'str(age)');
    console.log('Fixed:', fixed);
  } else if (idx === 1) {
    // name + age: left is name (string), right is age (number)
    const fixed = targetLine.replace(/\bage\b/, 'str(age)');
    console.log('Fixed:', fixed);
  } else if (idx === 2) {
    // num + 10: left is num (from input), right is 10
    const fixed = targetLine.replace(/\bnum\b/, 'int(num)');
    console.log('Fixed:', fixed);
  } else if (idx === 3) {
    // num - 5: left is num (from input), right is 5
    const fixed = targetLine.replace(/\bnum\b/, 'int(num)');
    console.log('Fixed:', fixed);
  }
});
