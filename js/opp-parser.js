/**
 * FixLang - Operator Precedence Parser (OPP) & Bottom-Up Tree Engine
 * 
 * Based on Standard Compiler Construction Theory (Chapter 4: Syntax Analysis):
 * - Bottom-Up Parsing (BUP) / Shift-Reduce (SR) Parsing
 * - Operator Grammar Validation (No epsilon, no adjacent non-terminals)
 * - Operator Relation Table (ORT) with <, =, >, and blank error cells
 * - Operator Function Table (OFT) using f and g functions (O(2n) vs O(n^2))
 * - Real code expression extraction & token mapping
 * - Student-driven interactive node-by-node Bottom-Up Tree derivation
 * - FixLang OPP Error Diagnosis & Panic-Mode Synchronization
 */

const FAMOUS_OPERATOR_GRAMMARS = {
  classic: {
    id: 'classic',
    name: 'Classic Arithmetic (E -> E + E | E * E | id)',
    bnf: 'E -> E + E | E * E | ( E ) | id',
    icon: '📐',
    desc: 'The classic textbook operator grammar from Aho-Ullman (Dragon Book). Operator * takes precedence over +.',
    terminals: ['id', '+', '*', '(', ')', '$'],
    presets: [
      { label: '5 + 9 * 8', expr: '5 + 9 * 8', desc: 'Standard arithmetic: * evaluated before +' },
      { label: 'id + id * id', expr: 'id + id * id', desc: 'Symbolic expression from Chapter 4 slides' },
      { label: '(5 + 9) * 8', expr: '(5 + 9) * 8', desc: 'Parentheses override default precedence' },
      { label: '5 + * 8 (Error)', expr: '5 + * 8', desc: 'Syntax fault: adjacent operators without operand' }
    ],
    ortTable: {
      'id': { 'id': null, '+': '>', '*': '>', '(': null, ')': '>', '$': '>' },
      '+':  { 'id': '<',  '+': '>', '*': '<', '(': '<',  ')': '>', '$': '>' },
      '*':  { 'id': '<',  '+': '>', '*': '>', '(': '<',  ')': '>', '$': '>' },
      '(':  { 'id': '<',  '+': '<', '*': '<', '(': '<',  ')': '=', '$': null },
      ')':  { 'id': null, '+': '>', '*': '>', '(': null, ')': '>', '$': '>' },
      '$':  { 'id': '<',  '+': '<', '*': '<', '(': '<',  ')': null, '$': 'accept' }
    }
  },
  four_function: {
    id: 'four_function',
    name: '4-Function Arithmetic (+, -, *, /)',
    bnf: 'E -> E + E | E - E | E * E | E / E | ( E ) | id',
    icon: '➕',
    desc: 'Full 4-operation arithmetic expression grammar. Precedence: {*, /} > {+, -}. Left-associative.',
    terminals: ['id', '+', '-', '*', '/', '(', ')', '$'],
    presets: [
      { label: '10 + 20 * 3 / 5 - 4', expr: '10 + 20 * 3 / 5 - 4', desc: 'Full 4-operator evaluation' },
      { label: 'a - b * c + d', expr: 'a - b * c + d', desc: 'Standard algebraic precedence' },
      { label: '(x + y) / (z - 1)', expr: '(x + y) / (z - 1)', desc: 'Nested parenthesized expressions' },
      { label: 'a + + b (Error)', expr: 'a + + b', desc: 'Consecutive plus operators error' }
    ],
    ortTable: {
      'id': { 'id': null, '+': '>', '-': '>', '*': '>', '/': '>', '(': null, ')': '>', '$': '>' },
      '+':  { 'id': '<',  '+': '>', '-': '>', '*': '<', '/': '<', '(': '<',  ')': '>', '$': '>' },
      '-':  { 'id': '<',  '+': '>', '-': '>', '*': '<', '/': '<', '(': '<',  ')': '>', '$': '>' },
      '*':  { 'id': '<',  '+': '>', '-': '>', '*': '>', '/': '>', '(': '<',  ')': '>', '$': '>' },
      '/':  { 'id': '<',  '+': '>', '-': '>', '*': '>', '/': '>', '(': '<',  ')': '>', '$': '>' },
      '(':  { 'id': '<',  '+': '<', '-': '<', '*': '<', '/': '<', '(': '<',  ')': '=', '$': null },
      ')':  { 'id': null, '+': '>', '-': '>', '*': '>', '/': '>', '(': null, ')': '>', '$': '>' },
      '$':  { 'id': '<',  '+': '<', '-': '<', '*': '<', '/': '<', '(': '<',  ')': null, '$': 'accept' }
    }
  },
  exponentiation: {
    id: 'exponentiation',
    name: 'Arithmetic with Exponentiation (^)',
    bnf: 'E -> E + E | E * E | E ^ E | ( E ) | id',
    icon: '⚡',
    desc: 'Features right-associative power operator ^ (e.g. 2 ^ 3 ^ 2 evaluates as 2 ^ (3 ^ 2) = 512).',
    terminals: ['id', '+', '*', '^', '(', ')', '$'],
    presets: [
      { label: '2 ^ 3 ^ 2', expr: '2 ^ 3 ^ 2', desc: 'Tests right-associativity (evals to 512)' },
      { label: '5 + 9 * 2 ^ 3', expr: '5 + 9 * 2 ^ 3', desc: 'Exponentiation precedes multiplication' },
      { label: '(a + b) ^ c', expr: '(a + b) ^ c', desc: 'Bracketed base raised to power' },
      { label: 'a ^ ^ b (Error)', expr: 'a ^ ^ b', desc: 'Adjacent operators error' }
    ],
    ortTable: {
      'id': { 'id': null, '+': '>', '*': '>', '^': '>', '(': null, ')': '>', '$': '>' },
      '+':  { 'id': '<',  '+': '>', '*': '<', '^': '<', '(': '<',  ')': '>', '$': '>' },
      '*':  { 'id': '<',  '+': '>', '*': '>', '^': '<', '(': '<',  ')': '>', '$': '>' },
      '^':  { 'id': '<',  '+': '>', '*': '>', '^': '<', '(': '<',  ')': '>', '$': '>' },
      '(':  { 'id': '<',  '+': '<', '*': '<', '^': '<', '(': '<',  ')': '=', '$': null },
      ')':  { 'id': null, '+': '>', '*': '>', '^': '>', '(': null, ')': '>', '$': '>' },
      '$':  { 'id': '<',  '+': '<', '*': '<', '^': '<', '(': '<',  ')': null, '$': 'accept' }
    }
  },
  boolean_logic: {
    id: 'boolean_logic',
    name: 'Propositional Boolean Logic (or, and, not)',
    bnf: 'E -> E or E | E and E | not E | ( E ) | id',
    icon: '🔀',
    desc: 'Propositional logic grammar. Precedence: not (highest) > and > or (lowest).',
    terminals: ['id', 'or', 'and', 'not', '(', ')', '$'],
    presets: [
      { label: 'a and b or c', expr: 'a and b or c', desc: 'AND takes precedence over OR' },
      { label: 'not a and b', expr: 'not a and b', desc: 'NOT binds tighter than AND' },
      { label: '(x or y) and z', expr: '(x or y) and z', desc: 'Parentheses override default precedence' },
      { label: 'a and and b (Error)', expr: 'a and and b', desc: 'Duplicate consecutive operators' }
    ],
    ortTable: {
      'id':  { 'id': null, 'or': '>', 'and': '>', 'not': null, '(': null, ')': '>', '$': '>' },
      'or':  { 'id': '<',  'or': '>', 'and': '<', 'not': '<',  '(': '<',  ')': '>', '$': '>' },
      'and': { 'id': '<',  'or': '>', 'and': '>', 'not': '<',  '(': '<',  ')': '>', '$': '>' },
      'not': { 'id': '<',  'or': '>', 'and': '>', 'not': '<',  '(': '<',  ')': '>', '$': '>' },
      '(':   { 'id': '<',  'or': '<', 'and': '<', 'not': '<',  '(': '<',  ')': '=', '$': null },
      ')':   { 'id': null, 'or': '>', 'and': '>', 'not': null, '(': null, ')': '>', '$': '>' },
      '$':   { 'id': '<',  'or': '<', 'and': '<', 'not': '<',  '(': '<',  ')': null, '$': 'accept' }
    }
  },
  relational: {
    id: 'relational',
    name: 'Relational & Arithmetic: E -> E + E | E * E | E < E | id',
    bnf: 'E -> E + E | E * E | E < E | E == E | ( E ) | id',
    icon: '⚖️',
    desc: 'Mixed arithmetic and comparison grammar. Arithmetic {*, +} binds tighter than comparison {<, ==}.',
    terminals: ['id', '+', '*', '<', '==', '(', ')', '$'],
    presets: [
      { label: '5 + 9 * 8 < 100', expr: '5 + 9 * 8 < 100', desc: 'Arithmetic evaluated before comparison' },
      { label: 'x * 2 == y + 5', expr: 'x * 2 == y + 5', desc: 'Both sides evaluated before equality' },
      { label: '(a + b) < (c * d)', expr: '(a + b) < (c * d)', desc: 'Parenthesized comparisons' }
    ],
    ortTable: {
      'id': { 'id': null, '+': '>', '*': '>', '<': '>', '==': '>', '(': null, ')': '>', '$': '>' },
      '+':  { 'id': '<',  '+': '>', '*': '<', '<': '>', '==': '>', '(': '<',  ')': '>', '$': '>' },
      '*':  { 'id': '<',  '+': '>', '*': '>', '<': '>', '==': '>', '(': '<',  ')': '>', '$': '>' },
      '<':  { 'id': '<',  '+': '<', '*': '<', '<': '>', '==': '>', '(': '<',  ')': '>', '$': '>' },
      '==': { 'id': '<',  '+': '<', '*': '<', '<': '>', '==': '>', '(': '<',  ')': '>', '$': '>' },
      '(':  { 'id': '<',  '+': '<', '*': '<', '<': '<', '==': '<', '(': '<',  ')': '=', '$': null },
      ')':  { 'id': null, '+': '>', '*': '>', '<': '>', '==': '>', '(': null, ')': '>', '$': '>' },
      '$':  { 'id': '<',  '+': '<', '*': '<', '<': '<', '==': '<', '(': '<',  ')': null, '$': 'accept' }
    }
  }
};

class OperatorPrecedenceParser {
  constructor() {
    this.grammars = FAMOUS_OPERATOR_GRAMMARS;
    this.currentGrammarId = 'classic';
    this.terminals = FAMOUS_OPERATOR_GRAMMARS.classic.terminals;
    this.ortTable = FAMOUS_OPERATOR_GRAMMARS.classic.ortTable;
    
    // Standard ORT table
    // Rows: Stack Top Terminal | Columns: Lookahead Input Terminal
    // '<' = Shift, '>' = Reduce, '=' = Equal/Match, null = Error / Blank Cell
    this.ortTable = {
      'id': { 'id': null, '+': '>', '-': '>', '*': '>', '/': '>', '^': '>', '(': null, ')': '>', '$': '>' },
      '+':  { 'id': '<',  '+': '>', '-': '>', '*': '<', '/': '<', '^': '<', '(': '<',  ')': '>', '$': '>' },
      '-':  { 'id': '<',  '+': '>', '-': '>', '*': '<', '/': '<', '^': '<', '(': '<',  ')': '>', '$': '>' },
      '*':  { 'id': '<',  '+': '>', '-': '>', '*': '>', '/': '>', '^': '<', '(': '<',  ')': '>', '$': '>' },
      '/':  { 'id': '<',  '+': '>', '-': '>', '*': '>', '/': '>', '^': '<', '(': '<',  ')': '>', '$': '>' },
      '^':  { 'id': '<',  '+': '>', '-': '>', '*': '>', '/': '>', '^': '<', '(': '<',  ')': '>', '$': '>' },
      '(':  { 'id': '<',  '+': '<', '-': '<', '*': '<', '/': '<', '^': '<', '(': '<',  ')': '=', '$': null },
      ')':  { 'id': null, '+': '>', '-': '>', '*': '>', '/': '>', '^': '>', '(': null, ')': '>', '$': '>' },
      '$':  { 'id': '<',  '+': '<', '-': '<', '*': '<', '/': '<', '^': '<', '(': '<',  ')': null, '$': 'accept' }
    };

    // Operator Function Table (OFT) from textbook (Aho-Ullman)
    // f = stack priority function, g = input priority function
    this.oftFunctions = {
      f: { 'id': 4, '+': 2, '-': 2, '*': 4, '/': 4, '^': 5, '(': 0, ')': 4, '$': 0 },
      g: { 'id': 5, '+': 1, '-': 1, '*': 3, '/': 3, '^': 4, '(': 5, ')': 0, '$': 0 }
    };

    // Known uncomparable pairs from operator grammar specifications
    this.illegalPairs = [
      { top: 'id', next: 'id', reason: 'Two adjacent operands (id id). In operator grammar, no two variables/operands can be adjacent (ab <> a*b).', fix: 'insert_op' },
      { top: ')', next: 'id', reason: 'Right parenthesis followed immediately by operand without operator: ) id', fix: 'insert_op' },
      { top: 'id', next: '(', reason: 'Operand directly followed by left parenthesis without operator: id (', fix: 'insert_op' },
      { top: ')', next: '(', reason: 'Consecutive brackets without operator: ) (', fix: 'insert_op' },
      { top: '(', next: '$', reason: 'Unclosed parenthesis: ( was opened but reached end of input $ without matching ).', fix: 'close_paren' },
      { top: '$', next: ')', reason: 'Unmatched closing parenthesis: ) encountered with no matching open parenthesis.', fix: 'remove_paren' }
    ];
  }

  // Extracts arithmetic/operator expression from active editor code
  extractExpressionFromCode(code) {
    if (!code || typeof code !== 'string') return 'x + y * z';

    const lines = code.split('\n');
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#') || line.startsWith('//')) continue;

      // Check assignment: var = expr
      const assignMatch = line.match(/^\s*(?:(?:int|float|double|auto|let|var)\s+)?([a-zA-Z_]\w*)\s*=\s*(.+?)\s*;?$/);
      if (assignMatch && assignMatch[2]) {
        let expr = assignMatch[2].replace(/;$/, '').trim();
        // Discard function calls or strings
        if (!expr.includes('"') && !expr.includes("'") && !expr.includes('Scanner') && expr.match(/[+\-*/^]/)) {
          return expr;
        }
      }

      // Check print: print(expr) or std::cout << expr
      const printMatch = line.match(/print\s*\((.+?)\)/);
      if (printMatch && printMatch[1] && printMatch[1].match(/[+\-*/^]/)) {
        return printMatch[1].trim();
      }
    }

    return 'total + count * 5';
  }

  // Tokenizes an arithmetic expression into OPP terminals while preserving real names for display
  tokenizeExpression(inputStr, grammarKey = 'classic') {
    const rawTokens = [];
    const text = (inputStr || '').trim();
    let i = 0;

    while (i < text.length) {
      const ch = text[i];
      const next = text[i + 1] || '';

      if (/\s/.test(ch)) {
        i++;
        continue;
      }

      // Check double-char operator ==
      if (ch === '=' && next === '=') {
        rawTokens.push({ type: '==', value: '==', display: '==' });
        i += 2;
        continue;
      }

      // Check double-char operator ** (exponentiation)
      if (ch === '*' && next === '*') {
        rawTokens.push({ type: '^', value: '^', display: '**' });
        i += 2;
        continue;
      }

      // Check multi-char word or numeric literal (e.g. 5, 9, 8, id, or, and, not)
      if (/[a-zA-Z_0-9]/.test(ch)) {
        let val = '';
        while (i < text.length && /[a-zA-Z_0-9]/.test(text[i])) {
          val += text[i];
          i++;
        }
        if (grammarKey === 'boolean_logic' && ['or', 'and', 'not'].includes(val.toLowerCase())) {
          rawTokens.push({ type: val.toLowerCase(), value: val.toLowerCase(), display: val.toLowerCase() });
        } else {
          rawTokens.push({ type: 'id', value: val, display: val });
        }
        continue;
      }

      // Check standard single char operators and parens
      if (['+', '-', '*', '/', '^', '<', '(', ')', '$'].includes(ch)) {
        rawTokens.push({ type: ch, value: ch, display: ch });
        i++;
        continue;
      }

      // Skip invalid single characters or treat as unknown
      rawTokens.push({ type: 'UNKNOWN', value: ch, display: ch });
      i++;
    }

    // Ensure ending with $ if not present
    if (rawTokens.length === 0 || rawTokens[rawTokens.length - 1].type !== '$') {
      rawTokens.push({ type: '$', value: '$', display: '$' });
    }

    return rawTokens;
  }

  // Retrieves relation from ORT
  getRelation(topTerminal, lookahead) {
    if (!this.ortTable[topTerminal]) return null;
    return this.ortTable[topTerminal][lookahead] || null;
  }

  // Validates if a grammar satisfies Operator Grammar rules
  validateOperatorGrammar(productions) {
    const issues = [];
    productions.forEach(prod => {
      // Rule 1: No epsilon productions
      if (!prod.rhs || prod.rhs.length === 0 || prod.rhs.includes('ε') || prod.rhs.includes('epsilon')) {
        issues.push(`Production ${prod.lhs} -> ε violates Rule 1 (No null/epsilon productions allowed in Operator Grammar).`);
      }
      // Rule 2: No adjacent non-terminals (e.g. EAE)
      for (let i = 0; i < prod.rhs.length - 1; i++) {
        if (this.isNonTerminal(prod.rhs[i]) && this.isNonTerminal(prod.rhs[i + 1])) {
          issues.push(`Adjacent non-terminals [${prod.rhs[i]} ${prod.rhs[i + 1]}] in ${prod.lhs} -> ${prod.rhs.join(' ')} violates Rule 2 (No adjacent variables).`);
        }
      }
    });

    return {
      isValid: issues.length === 0,
      issues: issues,
      grammarName: 'Standard Operator Grammar: E -> E + E | E * E | ( E ) | id'
    };
  }

  isNonTerminal(sym) {
    return /^[A-Z]$/.test(sym);
  }

  // Parses an expression step-by-step and records complete Shift-Reduce trace & Bottom-Up Tree
  parse(inputStr, grammarKey = 'classic') {
    const grammar = this.grammars[grammarKey] || this.grammars['classic'];
    this.currentGrammarId = grammar.id;
    this.terminals = grammar.terminals;
    this.ortTable = grammar.ortTable;

    const tokens = this.tokenizeExpression(inputStr, grammar.id);
    const steps = [];
    let nextNodeId = 1;

    // Stack holds items: { symbol, display, isTerminal, node }
    const stack = [{ 
      symbol: '$', 
      display: '$', 
      isTerminal: true, 
      node: null 
    }];

    let ip = 0;
    let stepCount = 1;
    const maxSteps = 80;

    // Helper to get top terminal on stack
    const getTopTerminal = () => {
      for (let j = stack.length - 1; j >= 0; j--) {
        if (stack[j].isTerminal) {
          return { terminal: stack[j].symbol, index: j, item: stack[j] };
        }
      }
      return { terminal: '$', index: 0, item: stack[0] };
    };

    // Helper to extract active top roots of current bottom-up forest
    const getActiveForest = () => {
      const roots = [];
      stack.forEach(s => {
        if (s.symbol !== '$' && s.node) {
          roots.push(s.node);
        }
      });
      return JSON.parse(JSON.stringify(roots));
    };

    // Step 1: Initial state before any shift or reduce
    // The stack contains ONLY the dollar symbol ($) before OPP starts!
    const initialLookahead = tokens[0] || { type: '$', value: '$', display: '$' };
    const initialRel = this.getRelation('$', initialLookahead.type);
    steps.push({
      step: 1,
      stackStr: '$',
      inputStr: tokens.map(t => t.display).join(' '),
      topTerminal: '$',
      lookahead: initialLookahead.type,
      relation: initialRel,
      action: 'INITIAL (Stack has only $)',
      calculation: `Initial state: Stack contains only base marker $. Next token to process: "${initialLookahead.display}".`,
      handle: 'Initial Stack: [$]',
      stack: [{ symbol: '$', display: '$', isTerminal: true, node: null }],
      tableCoord: { row: '$', col: initialLookahead.type },
      treeForest: [],
      activeNode: null,
      isSuccess: false,
      isError: false
    });

    while (stepCount < maxSteps) {
      stepCount++;
      const topInfo = getTopTerminal();
      const currentToken = tokens[ip] || { type: '$', value: '$', display: '$' };
      const relation = this.getRelation(topInfo.terminal, currentToken.type);

      // Current snapshot for UI
      const currentStackDisplay = stack.map(s => s.symbol).join(' ');
      const remainingInputDisplay = tokens.slice(ip).map(t => t.display).join(' ');

      // Case 1: ACCEPT ($ with $ and only E on stack)
      if (topInfo.terminal === '$' && currentToken.type === '$' && (stack.length === 2 && stack[1].symbol === 'E')) {
        const completedTree = stack[1].node;

        steps.push({
          step: stepCount,
          stackStr: currentStackDisplay,
          inputStr: remainingInputDisplay,
          topTerminal: topInfo.terminal,
          lookahead: currentToken.type,
          relation: 'accept',
          action: 'ACCEPT',
          calculation: `f($)=0, g($)=0 => ACCEPT`,
          handle: 'Full Bottom-Up Derivation Tree Complete',
          stack: stack.map(s => ({ ...s })),
          tableCoord: { row: '$', col: '$' },
          treeForest: [completedTree],
          activeNode: completedTree,
          isSuccess: true,
          isError: false
        });
        break;
      }

      // Case 2: ERROR (Blank cell in ORT or illegal symbol)
      if (!relation) {
        let errorTitle = 'OPP Syntax Error (Blank Relation in ORT)';
        let errorReason = `No precedence relation defined between stack terminal "${topInfo.terminal}" and input "${currentToken.display}".`;
        let suggestedFix = inputStr;

        const illegalMatch = this.illegalPairs.find(p => p.top === topInfo.terminal && p.next === currentToken.type);
        if (illegalMatch) {
          errorTitle = `Illegal Adjacent Terminals (${topInfo.terminal} ${currentToken.display})`;
          errorReason = illegalMatch.reason;
        }

        // Generate algorithmic fix
        if (topInfo.terminal === 'id' && currentToken.type === 'id') {
          // Missing operator between identifiers: e.g. "x y" -> "x + y"
          suggestedFix = inputStr.replace(/([a-zA-Z_0-9]+)\s+([a-zA-Z_0-9]+)/, '$1 + $2');
        } else if (topInfo.terminal === '(' && currentToken.type === '$') {
          // Unclosed bracket
          suggestedFix = inputStr.trimEnd() + ')';
        } else if (topInfo.terminal === '$' && currentToken.type === ')') {
          // Stray closing bracket
          suggestedFix = inputStr.replace(/\)/, '');
        } else if (['+', '-', '*', '/'].includes(topInfo.terminal) && ['+', '-', '*', '/'].includes(currentToken.type)) {
          // Adjacent operators like "+ *"
          suggestedFix = inputStr.replace(/([+\-*/^])\s*([+\-*/^])/, '$1 1 $2');
        }

        const currentForest = getActiveForest();
        // Synthesize an explicit Red Error Node for the bottom-up tree
        const errorNode = {
          id: `node_err_${stepCount}`,
          label: '❌ Syntax Error',
          display: 'Cannot be parsed further',
          isError: true,
          errorTitle: errorTitle,
          errorReason: errorReason,
          suggestedFix: suggestedFix,
          children: currentForest.length > 0 ? currentForest : []
        };

        steps.push({
          step: stepCount,
          stackStr: currentStackDisplay,
          inputStr: remainingInputDisplay,
          topTerminal: topInfo.terminal,
          lookahead: currentToken.type,
          relation: 'ERROR',
          action: 'ERROR',
          calculation: `ORT[${topInfo.terminal}][${currentToken.type}] = BLANK (Undefined Relation)`,
          handle: `Syntax Fault: Uncomparable Terminal Pair (${topInfo.terminal} ${currentToken.display})`,
          stack: stack.map(s => ({ ...s })),
          tableCoord: { row: topInfo.terminal, col: currentToken.type },
          treeForest: [errorNode],
          activeNode: errorNode,
          isSuccess: false,
          isError: true,
          errorTitle: errorTitle,
          errorReason: errorReason,
          suggestedFix: suggestedFix
        });
        break;
      }

      // Case 3: SHIFT (relation is '<' or '=')
      if (relation === '<' || relation === '=') {
        const fVal = this.oftFunctions.f[topInfo.terminal] ?? 0;
        const gVal = this.oftFunctions.g[currentToken.type] ?? 0;

        const leafNode = {
          id: `node_${nextNodeId++}`,
          label: currentToken.display,
          display: currentToken.display,
          type: currentToken.type,
          isLeaf: true,
          children: []
        };

        // Push shifted symbol onto stack with its node
        stack.push({
          symbol: currentToken.type,
          display: currentToken.display,
          isTerminal: currentToken.type !== 'E',
          node: leafNode
        });

        const updatedForest = getActiveForest();

        steps.push({
          step: stepCount,
          stackStr: currentStackDisplay,
          inputStr: remainingInputDisplay,
          topTerminal: topInfo.terminal,
          lookahead: currentToken.type,
          relation: relation,
          action: `SHIFT (${currentToken.display})`,
          calculation: `f(${topInfo.terminal})=${fVal} < g(${currentToken.type})=${gVal} => SHIFT`,
          handle: `Shifted terminal '${currentToken.display}' onto stack`,
          stack: stack.map(s => ({ ...s })),
          tableCoord: { row: topInfo.terminal, col: currentToken.type },
          treeForest: updatedForest,
          activeNode: leafNode,
          isSuccess: false,
          isError: false
        });

        ip++;
        continue;
      }

      // Case 4: REDUCE (relation is '>')
      if (relation === '>') {
        const fVal = this.oftFunctions.f[topInfo.terminal] ?? 0;
        const gVal = this.oftFunctions.g[currentToken.type] ?? 0;

        let handleString = '';
        let reducedNode = null;

        // Subcase 4A: Top is 'id' -> Reduce id to E
        if (stack.length > 0 && stack[stack.length - 1].symbol === 'id') {
          const popped = stack.pop();
          handleString = `${popped.display} -> E`;
          reducedNode = {
            id: `node_${nextNodeId++}`,
            label: `E`,
            display: `E (${popped.display})`,
            isLeaf: false,
            children: [popped.node]
          };

          stack.push({
            symbol: 'E',
            display: 'E',
            isTerminal: false,
            node: reducedNode
          });
        }
        // Subcase 4B: Top is 'E op E' -> Reduce E op E to E
        else if (stack.length >= 3 && stack[stack.length - 1].symbol === 'E' &&
                 stack[stack.length - 3].symbol === 'E' &&
                 ['+', '-', '*', '/', '^', 'and', 'or', '<', '=='].includes(stack[stack.length - 2].symbol)) {
          const rightE = stack.pop();
          const op = stack.pop();
          const leftE = stack.pop();

          handleString = `E ${op.display} E -> E`;
          reducedNode = {
            id: `node_${nextNodeId++}`,
            label: `E`,
            display: `E (${op.display})`,
            opSymbol: op.display,
            isLeaf: false,
            children: [leftE.node, op.node, rightE.node]
          };

          stack.push({
            symbol: 'E',
            display: 'E',
            isTerminal: false,
            node: reducedNode
          });
        }
        // Subcase 4B2: Unary prefix 'not E' -> Reduce not E to E
        else if (stack.length >= 2 && stack[stack.length - 1].symbol === 'E' &&
                 stack[stack.length - 2].symbol === 'not') {
          const rightE = stack.pop();
          const op = stack.pop();

          handleString = `not E -> E`;
          reducedNode = {
            id: `node_${nextNodeId++}`,
            label: `E`,
            display: `not E`,
            opSymbol: 'not',
            isLeaf: false,
            children: [op.node, rightE.node]
          };

          stack.push({
            symbol: 'E',
            display: 'E',
            isTerminal: false,
            node: reducedNode
          });
        }
        // Subcase 4C: Parentheses '( E )' -> Reduce ( E ) to E
        else if (stack.length >= 3 && stack[stack.length - 1].symbol === ')' &&
                 stack[stack.length - 2].symbol === 'E' &&
                 stack[stack.length - 3].symbol === '(') {
          const closeP = stack.pop();
          const insideE = stack.pop();
          const openP = stack.pop();

          handleString = `( E ) -> E`;
          reducedNode = {
            id: `node_${nextNodeId++}`,
            label: 'E',
            display: 'E (parenthesized)',
            isLeaf: false,
            children: [openP.node, insideE.node, closeP.node]
          };

          stack.push({
            symbol: 'E',
            display: 'E',
            isTerminal: false,
            node: reducedNode
          });
        }
        // Invalid Reduction Handle: Only id, E op E, and ( E ) are valid productions!
        else {
          let errorTitle = 'OPP Reduction Fault (Invalid Grammar Handle)';
          let errorReason = `Cannot reduce stack [${currentStackDisplay}]. Operator Grammar strictly allows: E -> id | E + E | E - E | E * E | E / E | ( E ).`;
          let suggestedFix = inputStr;

          if (stack.length >= 2 && ['+', '-', '*', '/', '^'].includes(stack[stack.length - 1].symbol)) {
            const danglingOp = stack[stack.length - 1].symbol;
            errorTitle = `Missing Operand after '${danglingOp}'`;
            errorReason = `Operator '${danglingOp}' has no right-hand operand to reduce with (consecutive or trailing operator).`;
            suggestedFix = inputStr.replace(/([+\-*/^])\s*([+\-*/^])+/g, '$1').replace(/([+\-*/^])\s*$/, '$1 0');
          } else if (stack.some(s => s.symbol === '(') && !stack.some(s => s.symbol === ')')) {
            errorTitle = 'Unclosed Parenthesis';
            errorReason = 'Left parenthesis "(" has no matching right parenthesis ")".';
            suggestedFix = inputStr.trimEnd() + ')';
          } else if (stack.length >= 2 && stack[stack.length - 1].symbol === ')' && stack[stack.length - 2].symbol === '(') {
            errorTitle = 'Empty Parentheses';
            errorReason = 'Empty parentheses "()" contains no operand or expression to reduce.';
            suggestedFix = inputStr.replace(/\(\s*\)/, '(0)');
          } else {
            // General repair: fix consecutive operators or missing operand
            suggestedFix = inputStr.replace(/([+\-*/^])\s*([+\-*/^])+/g, '$1');
          }

          const currentForest = getActiveForest();
          const errorNode = {
            id: `node_err_${stepCount}`,
            label: '❌ Syntax Error',
            display: 'Cannot be parsed further',
            isError: true,
            errorTitle: errorTitle,
            errorReason: errorReason,
            suggestedFix: suggestedFix,
            children: currentForest.length > 0 ? currentForest : []
          };

          steps.push({
            step: stepCount,
            stackStr: currentStackDisplay,
            inputStr: remainingInputDisplay,
            topTerminal: topInfo.terminal,
            lookahead: currentToken.type,
            relation: 'ERROR',
            action: 'ERROR (Invalid Reduction)',
            calculation: `Stack [${currentStackDisplay}] contains no valid reduction handle -> PARSE FAULT`,
            handle: `Syntax Fault: Cannot reduce handle in stack`,
            stack: stack.map(s => ({ ...s })),
            tableCoord: { row: topInfo.terminal, col: currentToken.type },
            treeForest: [errorNode],
            activeNode: errorNode,
            isSuccess: false,
            isError: true,
            errorTitle: errorTitle,
            errorReason: errorReason,
            suggestedFix: suggestedFix
          });
          break;
        }

        const updatedForest = getActiveForest();

        steps.push({
          step: stepCount,
          stackStr: currentStackDisplay,
          inputStr: remainingInputDisplay,
          topTerminal: topInfo.terminal,
          lookahead: currentToken.type,
          relation: '>',
          action: `REDUCE (${handleString})`,
          calculation: `f(${topInfo.terminal})=${fVal} > g(${currentToken.type})=${gVal} => REDUCE`,
          handle: `Reduced handle: ${handleString}`,
          stack: stack.map(s => ({ ...s })),
          tableCoord: { row: topInfo.terminal, col: currentToken.type },
          treeForest: updatedForest,
          activeNode: reducedNode,
          isSuccess: false,
          isError: false
        });

        // Reduction does not advance input pointer!
        continue;
      }
    }

    // Check if terminated without accepting or flagging error
    let lastStep = steps.length > 0 ? steps[steps.length - 1] : null;
    let isAccepted = lastStep ? !!lastStep.isSuccess : false;
    let hasError = lastStep ? !!lastStep.isError : false;

    if (!isAccepted && !hasError) {
      const currentForest = getActiveForest();
      const errNode = {
        id: `node_err_${stepCount + 1}`,
        label: '❌ Syntax Error',
        display: 'Cannot be parsed further',
        isError: true,
        errorTitle: 'Incomplete Expression',
        errorReason: 'Input terminated before the expression could be fully reduced to start symbol E.',
        suggestedFix: inputStr,
        children: currentForest
      };
      const errorStep = {
        step: stepCount + 1,
        stackStr: stack.map(s => s.symbol).join(' '),
        inputStr: '$',
        topTerminal: getTopTerminal().terminal,
        lookahead: '$',
        relation: 'ERROR',
        action: 'ERROR',
        calculation: 'Input ended prematurely without reducing to E',
        handle: 'Incomplete parse tree',
        stack: stack.map(s => ({ ...s })),
        tableCoord: null,
        treeForest: [errNode],
        activeNode: errNode,
        isSuccess: false,
        isError: true,
        errorTitle: 'Incomplete Expression',
        errorReason: 'Input terminated before the expression could be fully reduced to start symbol E.',
        suggestedFix: inputStr
      };
      steps.push(errorStep);
      lastStep = errorStep;
      hasError = true;
    }

    const finalTree = (lastStep && lastStep.treeForest && lastStep.treeForest.length > 0)
      ? lastStep.treeForest[0]
      : null;

    return {
      expression: inputStr,
      steps: steps,
      totalSteps: steps.length,
      finalTree: finalTree,
      isAccepted: isAccepted,
      success: isAccepted,
      hasError: hasError,
      error: (hasError && lastStep) ? {
        title: lastStep.errorTitle,
        reason: lastStep.errorReason,
        suggestedFix: lastStep.suggestedFix
      } : null,
      lastStep: lastStep
    };
  }

  // Runs panic-mode recovery on an erroneous expression and returns repaired parse
  parseWithPanicRecovery(inputStr, grammarKey = 'classic') {
    const original = this.parse(inputStr, grammarKey);
    if (original.isAccepted || !original.error || !original.error.suggestedFix) {
      return {
        original: original,
        repaired: original,
        isRepaired: false
      };
    }

    let fixedExpr = original.error.suggestedFix;
    // Enhanced Panic-Mode repair heuristics
    if (fixedExpr === inputStr || !this.parse(fixedExpr, grammarKey).isAccepted) {
      // Fix adjacent operators: e.g. x + + y -> x + y
      fixedExpr = inputStr.replace(/([+\-*/^])\s*([+\-*/^])+/g, '$1');
      // Fix trailing operator: e.g. x + -> x + 0
      fixedExpr = fixedExpr.replace(/([+\-*/^])\s*$/, '$1 0');
      // Fix leading operator: e.g. + x -> 0 + x
      fixedExpr = fixedExpr.replace(/^\s*([+\-*/^])/, '0 $1');
      // Fix unclosed paren: (x + y -> (x + y)
      if (fixedExpr.includes('(') && !fixedExpr.includes(')')) fixedExpr += ')';
    }
    const repaired = this.parse(fixedExpr, grammarKey);

    return {
      original: original,
      repaired: repaired,
      fixedExpression: fixedExpr,
      isRepaired: repaired.isAccepted
    };
  }

  cloneTreeNodes(nodes) {
    return JSON.parse(JSON.stringify(nodes));
  }
}

// Global OPP parser instance
if (typeof window !== 'undefined') {
  window.FAMOUS_OPERATOR_GRAMMARS = FAMOUS_OPERATOR_GRAMMARS;
  window.oppParser = new OperatorPrecedenceParser();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { OperatorPrecedenceParser, FAMOUS_OPERATOR_GRAMMARS };
}
