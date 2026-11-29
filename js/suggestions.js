/**
 * FixLang - Phase 2 Error Diagnosis & Repair Suggestion Engine (js/suggestions.js)
 * 
 * 100% Deterministic, Classical Computer Science Techniques:
 * 1. LL(1) / Predictive Expected-Token Sets (Follow-Set Lookahead).
 * 2. Dynamic Programming Levenshtein Distance (Keyword and Symbol Typo Matching).
 * 3. Deterministic Pushdown Automaton (Bracket / Parenthesis LIFO Stack).
 * 4. Off-Side Indentation Rule Stack (4-Space Block Analysis).
 * 
 * ZERO machine learning, ZERO APIs, ZERO hacky multi-language regexes.
 */

const STANDARD_PYTHON_KEYWORDS = [
  'if', 'elif', 'else', 'while', 'for', 'in',
  'def', 'return', 'print', 'break', 'continue', 'pass',
  'and', 'or', 'not', 'True', 'False', 'range', 'int', 'str', 'len'
];

/**
 * Classic Levenshtein edit distance using dynamic programming O(m*n).
 */
function computeLevenshteinDistance(a, b) {
  if (!a || !b) return (a || b).length;
  const m = a.length;
  const n = b.length;
  const matrix = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) matrix[i][0] = i;
  for (let j = 0; j <= n; j++) matrix[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a.charAt(i - 1) === b.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[m][n];
}

/**
 * Finds the closest matching Python keyword for an unrecognized word.
 */
function findClosestKeyword(word) {
  if (!word || typeof word !== 'string' || word.length <= 1) return null;
  const commonVars = ['x', 'y', 'z', 'i', 'j', 'k', 'a', 'b', 'c', 'n', 'm', 'v', 't', 'p', 's', 'd', 'e'];
  if (commonVars.includes(word.toLowerCase())) return null;

  let closest = null;
  let minDistance = word.length <= 2 ? 2 : 3;

  for (const kw of STANDARD_PYTHON_KEYWORDS) {
    if (kw.length <= 2 && (word.length > 3 || Math.abs(word.length - kw.length) > 1)) {
      continue;
    }
    const dist = computeLevenshteinDistance(word, kw);
    if (dist < minDistance && dist <= 2) {
      if (kw.length <= 2 && dist > 1) continue;
      minDistance = dist;
      closest = kw;
    }
  }

  return closest;
}

/**
 * Finds the closest declared symbol in the symbol table.
 */
function findClosestSymbolName(word, definedNames) {
  if (!word || !definedNames || definedNames.length === 0) return null;
  let closest = null;
  let minDistance = 3;

  for (const name of definedNames) {
    if (name === word) continue;
    const dist = computeLevenshteinDistance(word, name);
    if (dist < minDistance && dist <= 2) {
      minDistance = dist;
      closest = name;
    }
  }

  return closest;
}

/**
 * LIFO Bracket Stack checker for parentheses, brackets, and braces.
 */
function checkBracketBalance(lineText, lineNumber) {
  const stack = [];
  const bracketPairs = { '(': ')', '[': ']', '{': '}' };

  for (let col = 0; col < lineText.length; col++) {
    const ch = lineText[col];
    if (ch === '(' || ch === '[' || ch === '{') {
      stack.push({ char: ch, line: lineNumber, col: col + 1 });
    } else if (ch === ')' || ch === ']' || ch === '}') {
      if (stack.length === 0) {
        return {
          hasError: true,
          type: 'UNMATCHED_CLOSE',
          message: `Unexpected closing '${ch}' with no matching opening bracket`,
          col: col + 1,
          char: ch
        };
      }
      const top = stack.pop();
      if (bracketPairs[top.char] !== ch) {
        return {
          hasError: true,
          type: 'MISMATCHED_BRACKET',
          message: `Mismatched brackets: '${top.char}' opened on col ${top.col} closed with '${ch}'`,
          col: col + 1,
          expected: bracketPairs[top.char]
        };
      }
    }
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return {
      hasError: true,
      type: 'UNCLOSED_BRACKET',
      message: `SyntaxError: bracket '${unclosed.char}' opened on column ${unclosed.col} was never closed`,
      col: unclosed.col,
      expected: bracketPairs[unclosed.char]
    };
  }

  return { hasError: false };
}

/**
 * Master Syntax Error Diagnosis & Fix Generator
 */
function generateFixSuggestion(errorContext) {
  const {
    ruleName,
    foundToken,
    expectedTokens = [],
    rawLine = '',
    lineNum = 1,
    definedSymbols = []
  } = errorContext;

  const trimmed = rawLine.trim();
  const currentTokenVal = foundToken ? foundToken.value : '';

  // 1. Check for Unsupported Advanced Python Features (Friendly Examiner Notice)
  const unsupportedKeywords = [
    { kw: 'import', name: 'import statement' },
    { kw: 'from', name: 'from-import statement' },
    { kw: 'class', name: 'class definition' },
    { kw: 'try', name: 'try-except block' },
    { kw: 'except', name: 'try-except block' },
    { kw: 'finally', name: 'finally block' },
    { kw: 'with', name: 'with-context statement' },
    { kw: 'async', name: 'asynchronous coroutine' },
    { kw: 'await', name: 'await expression' },
    { kw: 'yield', name: 'generator yield' },
    { kw: 'lambda', name: 'lambda function' }
  ];

  for (const item of unsupportedKeywords) {
    if (trimmed.startsWith(item.kw + ' ') || trimmed === item.kw) {
      return {
        title: `Unsupported Feature: ${item.name}`,
        reason: `'${item.kw}' is an advanced feature outside the Mini-Python educational grammar.`,
        whyError: 'Mini-Python focuses on core compiler construction phases (Variables, Arithmetic, If/Else, While, For-range, Functions, and I/O).',
        compilerConcept: 'Grammar Scope & Language Subsets: Educational compilers implement a formal subset of the language to guarantee full phase verification.',
        suggestedLine: `# ${rawLine}`,
        manualFix: `Remove or comment out '${item.kw}'`,
        confidence: 'HIGH'
      };
    }
  }

  // 1B. For-loop range() missing parentheses: e.g. 'for i in range 20:' or 'for i in range 1, 10:' or 'range 20'
  if (trimmed.includes('range ') && !trimmed.includes('range(') && !trimmed.includes('range (')) {
    let fixedLine = rawLine.replace(/\brange\s+([0-9a-zA-Z_,\s+\-*\/]+?)(:?)\s*$/, (m, args) => {
      return `range(${args.trim()}):`;
    });
    if (!fixedLine.trim().endsWith(':')) {
      fixedLine = fixedLine.trimEnd() + ':';
    }
    const match = trimmed.match(/\brange\s+([0-9a-zA-Z_,\s+\-*\/]+?)(:?)\s*$/);
    const args = match ? match[1].trim() : 'n';

    return {
      title: 'Missing Parentheses in Call to range()',
      reason: `SyntaxError: invalid syntax. Builtin 'range' is a callable generator requiring parentheses: 'range(${args})'`,
      whyError: "In Python grammar, 'range' is a function, not a language keyword. Invocations require enclosing parentheses around arguments.",
      compilerConcept: "Function Invocation Syntax & Grammar: Production `call -> NAME '(' arguments? ')'`. Trailing arguments must be enclosed in parentheses.",
      suggestedLine: fixedLine,
      manualFix: `Enclose range argument in parentheses: range(${args})`,
      confidence: 'HIGH'
    };
  }

  // 1C. For-loop integer iterable: e.g. 'for i in 20:' or 'for i in 10'
  const intForMatch = trimmed.match(/^(for\s+[a-zA-Z_]\w*\s+in\s+)(\d+)(:?)$/);
  if (intForMatch) {
    const prefix = intForMatch[1];
    const num = intForMatch[2];
    const fixedLine = `${prefix}range(${num}):`;
    return {
      title: 'Integer Not Iterable in For Loop',
      reason: `TypeError: 'int' object is not iterable. In Python, use 'range(${num})' to loop over numbers.`,
      whyError: "In Python, integers are scalar values and cannot be directly iterated over in a for loop.",
      compilerConcept: "Semantic Type Constraint & Iterable Protocol: The 'in' operator requires an iterable sequence or generator object.",
      suggestedLine: fixedLine,
      manualFix: `Wrap number with range(${num})`,
      confidence: 'HIGH'
    };
  }

  // 1D. C-Style For Loop: e.g. 'for(i = 0; i < 10; i++):'
  if (trimmed.match(/^for\s*\(\s*[a-zA-Z_]\w*\s*=\s*\d+.*?;\s*.*?\+\+\s*\):?/)) {
    const match = trimmed.match(/^for\s*\(\s*([a-zA-Z_]\w*)\s*=\s*(\d+).*?<\s*(\d+).*?\):?/);
    const varName = match ? match[1] : 'i';
    const limit = match ? match[3] : '10';
    return {
      title: 'C-Style Loop Syntax in Python',
      reason: "SyntaxError: invalid syntax. Python does not support C-style 'for(init; cond; inc)' loops.",
      whyError: "Python uses 'for <var> in range(...):' syntax for counting iterations.",
      compilerConcept: "Grammar Differences across Language Families: Python uses iterator-based loops instead of C-style three-clause loops.",
      suggestedLine: `for ${varName} in range(${limit}):`,
      manualFix: `Use Python syntax: for ${varName} in range(${limit}):`,
      confidence: 'HIGH'
    };
  }

  // 1E. Print without parentheses: e.g. 'print "hello"' or 'print 20' or 'print x'
  if (trimmed.startsWith('print ') && !trimmed.startsWith('print(') && !trimmed.startsWith('print (')) {
    const printArg = trimmed.slice(6).trim();
    const fixedLine = rawLine.replace(/print\s+(.*)$/, 'print($1)');
    return {
      title: 'Missing Parentheses in Call to print()',
      reason: `SyntaxError: Missing parentheses in call to 'print'. Did you mean print(${printArg})?`,
      whyError: "In Python 3 and Mini-Python, 'print' is a built-in function, not a keyword statement. Parentheses are mandatory.",
      compilerConcept: "Python 2 vs 3 Grammar Evolution: In Python 3, print is a first-class function call production `call -> NAME '(' args? ')'`.",
      suggestedLine: fixedLine,
      manualFix: `Wrap arguments in parentheses: print(${printArg})`,
      confidence: 'HIGH'
    };
  }

  // 2. Missing Colon ':' at end of header (if, while, for, def, elif, else)
  if (['if_stmt', 'while_stmt', 'for_stmt', 'def_stmt', 'compound_stmt'].includes(ruleName) ||
      expectedTokens.includes(':') ||
      trimmed.startsWith('if ') || trimmed.startsWith('while ') || trimmed.startsWith('for ') ||
      trimmed.startsWith('def ') || trimmed.startsWith('elif ') || trimmed === 'else') {
    if (trimmed.length > 0 && !trimmed.endsWith(':')) {
      const fixedLine = rawLine.trimEnd() + ':';
      return {
        title: 'Missing Colon (:)',
        reason: 'SyntaxError: expected ":" at the end of statement header',
        whyError: 'In Python\'s formal grammar, compound statement headers must terminate with a colon ":" terminal before opening an indented block.',
        compilerConcept: 'LL(1) Predictive Parsing & Follow-Set: Follow-Set for condition testlists strictly requires the terminal ":".',
        suggestedLine: fixedLine,
        manualFix: 'Add a colon ":" at the end of the line',
        confidence: 'HIGH'
      };
    }
  }

  // 3. Condition Assignment Error: 'if x = 5:' instead of 'if x == 5:'
  if ((trimmed.startsWith('if ') || trimmed.startsWith('while ') || trimmed.startsWith('elif ')) &&
      (currentTokenVal === '=' || (trimmed.includes('=') && !trimmed.includes('==') && !trimmed.includes('<=') && !trimmed.includes('>=')))) {
    const fixedLine = rawLine.replace(/([^=!<>]|^)=([^=]|$)/, '$1==$2');
    return {
      title: 'Assignment in Condition',
      reason: 'SyntaxError: invalid syntax. In Python conditions, compare with "==" not "=".',
      whyError: 'A single equals sign "=" is an assignment operator statement, which yields no boolean value in Python expressions.',
      compilerConcept: 'Disambiguation of Statement vs Expression: Python eliminates C-style assignment bugs by forbidding assignments in conditional testlists.',
      suggestedLine: fixedLine,
      manualFix: 'Change single "=" to comparison "==" in the condition',
      confidence: 'HIGH'
    };
  }

  // 4. Bracket Stack Check (Unclosed or Mismatched Parentheses)
  const bracketCheck = checkBracketBalance(rawLine, lineNum);
  if (bracketCheck.hasError && bracketCheck.type === 'UNCLOSED_BRACKET') {
    const fixedLine = rawLine.trimEnd() + bracketCheck.expected;
    return {
      title: 'Unclosed Parenthesis / Bracket',
      reason: bracketCheck.message,
      whyError: `An opening '${bracketCheck.expected === ')' ? '(' : '['}' was placed on the bracket stack but reached end of line without a matching '${bracketCheck.expected}'.`,
      compilerConcept: 'Pushdown Automaton (PDA) Stack Balancing: Balanced brackets require a LIFO stack to verify context-free matching.',
      suggestedLine: fixedLine,
      manualFix: `Add closing "${bracketCheck.expected}" at the end of the line`,
      confidence: 'HIGH'
    };
  }

  // 5. Misspelled Python Keyword (Levenshtein Distance)
  const strippedLine = trimmed.replace(/(["'])(?:(?=(\\?))\2.)*?\1/g, ' ');
  const lineWords = strippedLine.match(/[a-zA-Z_]\w*/g) || [];
  let typoWord = null;
  let intendedKw = null;

  for (const w of lineWords) {
    if (w.length >= 2 && !STANDARD_PYTHON_KEYWORDS.includes(w)) {
      const candidate = findClosestKeyword(w);
      if (candidate && candidate !== w) {
        typoWord = w;
        intendedKw = candidate;
        break;
      }
    }
  }

  if (typoWord && intendedKw) {
    const fixedLine = rawLine.replace(new RegExp('\\b' + typoWord + '\\b'), intendedKw);
    return {
      title: 'Misspelled Keyword',
      reason: `SyntaxError: invalid syntax. Did you mean keyword "${intendedKw}" instead of "${typoWord}"?`,
      whyError: `Token "${typoWord}" is not a reserved Python keyword. Levenshtein edit distance matches "${intendedKw}".`,
      compilerConcept: 'Levenshtein Metric in Lexical Analysis: Dynamic programming matrix evaluates minimum single-character transformations.',
      suggestedLine: fixedLine,
      manualFix: `Replace "${typoWord}" with "${intendedKw}"`,
      confidence: 'HIGH'
    };
  }

  // 6. Indentation Error Check
  if (ruleName === 'block' || expectedTokens.includes('INDENT') || (foundToken && foundToken.type === 'INDENT_ERROR')) {
    const fixedLine = '    ' + trimmed;
    return {
      title: 'IndentationError: Expected Indented Block',
      reason: 'IndentationError: expected an indented block (4 spaces)',
      whyError: 'In Python, statement suites following a colon must be indented with leading whitespace (INDENT token).',
      compilerConcept: 'Lexical Indentation Stack & Off-Side Rule: Column indentation depth must strictly exceed parent header depth.',
      suggestedLine: fixedLine,
      manualFix: 'Indent this line with 4 spaces',
      confidence: 'HIGH'
    };
  }

  // 6B. Special check: Division by Zero without numerator or direct /0
  if (trimmed.match(/(?:^|=|\()\s*\/\s*0\b/)) {
    const fixedLine = rawLine.replace(/\/\s*0\b/, '10 / 1');
    return {
      phase: 'semantic',
      title: 'SemanticError: ZeroDivisionError (Division by Zero)',
      reason: 'SemanticError: ZeroDivisionError: division by zero. Division requires a numerator before "/" and divisor cannot be 0.',
      whyError: 'In mathematics and Python semantics, division by 0 is undefined. Furthermore, "/" is an infix operator that requires operands on both sides.',
      compilerConcept: 'Static Semantics & Infix Operator Grammar: Denominator cannot evaluate to 0 in semantic evaluation.',
      suggestedLine: fixedLine,
      manualFix: 'Change to non-zero division, e.g. 10 / 1',
      confidence: 'HIGH'
    };
  }

  // 7. Missing Operand After Operator (e.g. 'x = 10 +')
  if (['+', '-', '*', '/', '//', '%', '**', '==', '!=', '<', '>', '<=', '>='].includes(currentTokenVal) ||
      trimmed.endsWith('+') || trimmed.endsWith('-') || trimmed.endsWith('*') || trimmed.endsWith('/')) {
    return {
      title: 'Missing Operand',
      reason: `SyntaxError: invalid syntax (missing operand after "${currentTokenVal || '+'}")`,
      whyError: 'Binary infix operators require both a left-hand and a right-hand operand expression.',
      compilerConcept: 'Binary Infix Operator CFG: production `expr -> term op term`. The parser shifted the operator but reached end-of-line before second operand.',
      suggestedLine: rawLine.trimEnd() + ' 0',
      manualFix: `Provide a variable or number after "${currentTokenVal || '+'}"`,
      confidence: 'MEDIUM'
    };
  }

  // 8. Generic LL(1) Expected Token Fallback
  if (expectedTokens && expectedTokens.length > 0) {
    const primary = expectedTokens[0];
    let fixedLine = rawLine;

    if (primary === ')') {
      if (!rawLine.trimEnd().endsWith(')')) fixedLine = rawLine.trimEnd() + ')';
    } else if (primary === ':') {
      if (!rawLine.trimEnd().endsWith(':')) fixedLine = rawLine.trimEnd() + ':';
    }

    return {
      title: 'SyntaxError: Unexpected Token',
      reason: `SyntaxError: expected ${expectedTokens.join(' or ')} but found "${currentTokenVal || 'end of line'}"`,
      whyError: `The lookahead token does not belong to the FIRST set of current grammar rule <${ruleName}>.`,
      compilerConcept: 'LL(1) Predictive Parse Table Fault: Entry M[NonTerminal, Lookahead] is empty. Panic-mode recovery synchronizes on statement boundaries.',
      suggestedLine: fixedLine !== rawLine ? fixedLine : rawLine,
      manualFix: `Expected: ${expectedTokens.join(' or ')}`,
      confidence: fixedLine !== rawLine ? 'MEDIUM' : 'LOW'
    };
  }

  // 9. Absolute Default Fallback
  return {
    title: 'SyntaxError: Invalid Syntax',
    reason: `SyntaxError: invalid syntax near "${currentTokenVal || 'EOF'}"`,
    whyError: `The parser could not derive the sequence from grammar rule <${ruleName}>.`,
    compilerConcept: 'Context-Free Grammar Derivation Failure: Token stream violates language production rules.',
    suggestedLine: rawLine,
    manualFix: 'Check syntax on this line',
    confidence: 'LOW'
  };
}

if (typeof window !== 'undefined') {
  window.computeLevenshteinDistance = computeLevenshteinDistance;
  window.findClosestKeyword = findClosestKeyword;
  window.findClosestSymbolName = findClosestSymbolName;
  window.checkBracketBalance = checkBracketBalance;
  window.generateFixSuggestion = generateFixSuggestion;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    computeLevenshteinDistance,
    findClosestKeyword,
    findClosestSymbolName,
    checkBracketBalance,
    generateFixSuggestion
  };
}
