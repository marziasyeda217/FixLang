/**
 * FixLang - Phase 3: Semantic Analysis & Symbol Table (js/semantic.js)
 * 
 * 100% Deterministic, Formal Compiler Theory (Dragon Book / Aho-Ullman):
 * 1. Hierarchical Lexical Scoping (Scope Tree with parent pointers).
 * 2. Static Division-by-Zero Detection (Literal 0, Constant Folding, Zero-Valued Identifiers).
 * 3. Undeclared Identifier Detection (NameError with Levenshtein fuzzy matching).
 * 4. Local vs Global Scope Enforcement (Variables in functions not visible globally).
 * 5. Function Arity Checking (Parameter count vs passed arguments count).
 * 6. Return / Break / Continue context validation.
 * 7. Type mismatch detection on binary operations.
 */

class Scope {
  constructor(parent = null, name = 'global') {
    this.parent = parent;
    this.name = name;
    this.symbols = new Map(); // name -> { name, type, line, kind, paramCount, constValue }
  }

  define(name, info) {
    this.symbols.set(name, info);
  }

  lookup(name) {
    if (this.symbols.has(name)) {
      return this.symbols.get(name);
    }
    if (this.parent) {
      return this.parent.lookup(name);
    }
    return null;
  }

  lookupCurrent(name) {
    return this.symbols.get(name) || null;
  }

  getAllVisibleSymbols() {
    const names = new Set(this.symbols.keys());
    if (this.parent) {
      const parentNames = this.parent.getAllVisibleSymbols();
      for (const n of parentNames) names.add(n);
    }
    return Array.from(names);
  }
}

class SemanticAnalyzer {
  constructor(parseTree, rawLines = []) {
    this.tree = parseTree;
    this.rawLines = rawLines;
    this.globalScope = new Scope(null, 'global');
    this.currentScope = this.globalScope;
    this.errors = [];
    this.warnings = [];
    this.functionDepth = 0;
    this.loopDepth = 0;
    this.flattenedSymbols = [];

    // Register standard Python built-ins
    this.registerBuiltins();
  }

  registerBuiltins() {
    const builtins = [
      { name: 'print', type: 'function', kind: 'builtin', paramCount: -1, returnType: 'None' },
      { name: 'input', type: 'function', kind: 'builtin', paramCount: -1, returnType: 'string' },
      { name: 'range', type: 'function', kind: 'builtin', paramCount: -1, returnType: 'range' },
      { name: 'len',   type: 'function', kind: 'builtin', paramCount: 1,  returnType: 'number' },
      { name: 'int',   type: 'function', kind: 'builtin', paramCount: -1, returnType: 'number' },
      { name: 'str',   type: 'function', kind: 'builtin', paramCount: -1, returnType: 'string' },
      { name: 'float', type: 'function', kind: 'builtin', paramCount: -1, returnType: 'number' },
      { name: 'True',  type: 'boolean',  kind: 'constant', paramCount: 0, constValue: 1 },
      { name: 'False', type: 'boolean',  kind: 'constant', paramCount: 0, constValue: 0 }
    ];

    for (const b of builtins) {
      this.globalScope.define(b.name, {
        name: b.name,
        type: b.type,
        line: 0,
        kind: b.kind,
        paramCount: b.paramCount,
        constValue: b.constValue !== undefined ? b.constValue : null
      });
    }
  }

  analyze() {
    if (!this.tree) {
      return { symbolTable: [], errors: [] };
    }

    this.visit(this.tree);

    return {
      symbolTable: this.flattenedSymbols,
      errors: this.errors
    };
  }

  visit(node) {
    if (!node) return null;

    switch (node.rule) {
      case 'program':
      case 'statement':
      case 'simple_stmt':
      case 'compound_stmt':
      case 'block':
      case 'arguments':
      case 'parameters':
        for (const child of node.children || []) {
          this.visit(child);
        }
        break;

      case 'assignment':
        this.visitAssignment(node);
        break;

      case 'def_stmt':
        this.visitDefStmt(node);
        break;

      case 'return_stmt':
        this.visitReturnStmt(node);
        break;

      case 'while_stmt':
      case 'for_stmt':
        this.visitLoop(node);
        break;

      case 'if_stmt':
        this.visitIfStmt(node);
        break;

      case 'print_stmt':
        this.visitPrintStmt(node);
        break;

      case 'call':
        this.visitCall(node);
        break;

      case 'expression':
      case 'or_expr':
      case 'and_expr':
      case 'not_expr':
      case 'comparison':
      case 'arithmetic':
      case 'term':
      case 'factor':
      case 'power':
      case 'primary':
        return this.visitExpression(node);

      default:
        // Handle flow control tokens directly
        for (const tok of node.tokens || []) {
          if (tok.value === 'break' || tok.value === 'continue') {
            if (this.loopDepth === 0) {
              this.recordSemanticError({
                line: tok.line,
                column: tok.column,
                title: 'Flow Control Outside Loop',
                reason: `SyntaxError: '${tok.value}' outside loop`,
                suggestedLine: '# ' + (this.rawLines[tok.line - 1] || tok.value),
                confidence: 'HIGH'
              });
            }
          }
        }
        for (const child of node.children || []) {
          this.visit(child);
        }
        break;
    }

    return null;
  }

  // 1. Assignments: x = 10 / 2 or x = 0
  visitAssignment(node) {
    const nameTok = (node.tokens || []).find(t => t.type === 'NAME');
    if (!nameTok) return;

    const varName = nameTok.value;
    const exprChild = (node.children || [])[0];

    // Evaluate right hand side expression
    let exprInfo = null;
    if (exprChild) {
      exprInfo = this.visitExpression(exprChild);
    }

    const inferredType = exprInfo ? exprInfo.type : 'unknown';
    const constValue = (exprInfo && exprInfo.val !== undefined) ? exprInfo.val : null;

    // Define or update in current scope
    const symbolEntry = {
      name: varName,
      type: inferredType,
      line: nameTok.line,
      kind: this.currentScope.name === 'global' ? 'global variable' : 'local variable',
      paramCount: 0,
      constValue: constValue
    };

    this.currentScope.define(varName, symbolEntry);

    // Save to flattened table if not already recorded on this line
    const existingIdx = this.flattenedSymbols.findIndex(s => s.name === varName && s.line === nameTok.line);
    if (existingIdx >= 0) {
      this.flattenedSymbols[existingIdx] = symbolEntry;
    } else {
      this.flattenedSymbols.push(symbolEntry);
    }
  }

  // 2. Function Declarations: def add(a, b):
  visitDefStmt(node) {
    const nameTok = (node.tokens || []).find(t => t.type === 'NAME');
    const paramNode = (node.children || []).find(c => c.rule === 'parameters');
    const paramNames = paramNode ? (paramNode.tokens || []).filter(t => t.type === 'NAME').map(t => t.value) : [];

    const funcName = nameTok ? nameTok.value : 'anonymous';
    const funcEntry = {
      name: funcName,
      type: 'function',
      line: nameTok ? nameTok.line : 1,
      kind: 'function',
      paramCount: paramNames.length
    };

    this.currentScope.define(funcName, funcEntry);
    this.flattenedSymbols.push(funcEntry);

    // Create child scope for function body
    const funcScope = new Scope(this.currentScope, `def ${funcName}`);
    this.currentScope = funcScope;
    this.functionDepth++;

    // Define parameters in function scope
    for (const pName of paramNames) {
      const pEntry = {
        name: pName,
        type: 'parameter',
        line: nameTok ? nameTok.line : 1,
        kind: 'parameter',
        paramCount: 0
      };
      funcScope.define(pName, pEntry);
      this.flattenedSymbols.push(pEntry);
    }

    // Visit function block
    const blockChild = (node.children || []).find(c => c.rule === 'block');
    if (blockChild) {
      this.visit(blockChild);
    }

    // Restore parent scope
    this.functionDepth--;
    this.currentScope = this.currentScope.parent;
  }

  // 3. Return Statements
  visitReturnStmt(node) {
    const returnTok = (node.tokens || []).find(t => t.value === 'return');
    const lineNum = returnTok ? returnTok.line : 1;

    if (this.functionDepth === 0) {
      this.recordSemanticError({
        line: lineNum,
        column: returnTok ? returnTok.column : 1,
        title: 'Return Outside Function',
        reason: 'SyntaxError: "return" outside function',
        suggestedLine: '# ' + (this.rawLines[lineNum - 1] || 'return'),
        confidence: 'HIGH'
      });
    }

    for (const child of node.children || []) {
      this.visitExpression(child);
    }
  }

  // 4. Loops (while, for)
  visitLoop(node) {
    if (node.rule === 'for_stmt') {
      const iterVarTok = (node.tokens || []).find(t => t.type === 'NAME');
      if (iterVarTok) {
        const iterEntry = {
          name: iterVarTok.value,
          type: 'number',
          line: iterVarTok.line,
          kind: 'loop variable',
          paramCount: 0,
          constValue: null
        };
        this.currentScope.define(iterVarTok.value, iterEntry);
        this.flattenedSymbols.push(iterEntry);
      }
    }

    this.loopDepth++;
    for (const child of node.children || []) {
      this.visit(child);
    }
    this.loopDepth--;
  }

  // 5. If Statements
  visitIfStmt(node) {
    for (const child of node.children || []) {
      this.visit(child);
    }
  }

  // 6. Print Statements: print(x, 10 / 2)
  visitPrintStmt(node) {
    for (const child of node.children || []) {
      this.visitExpression(child);
    }
  }

  // 7. Function Calls: add(x, y)
  visitCall(node) {
    const nameTok = (node.tokens || []).find(t => t.type === 'NAME');
    if (!nameTok) return;

    const funcName = nameTok.value;
    const symbol = this.currentScope.lookup(funcName);

    const argsNode = (node.children || []).find(c => c.rule === 'arguments');
    const argChildren = argsNode ? (argsNode.children || []) : [];
    const actualCount = argChildren.length;

    // Check if function is declared
    if (!symbol) {
      const known = this.currentScope.getAllVisibleSymbols();
      const closest = this.findClosestMatch(funcName, known);
      const rawLine = this.rawLines[nameTok.line - 1] || '';
      let fixedLine = rawLine;
      if (closest) {
        fixedLine = rawLine.replace(new RegExp('\\b' + funcName + '\\b'), closest);
      } else {
        fixedLine = `def ${funcName}(): pass\n${rawLine}`;
      }
      this.recordSemanticError({
        line: nameTok.line,
        column: nameTok.column,
        title: 'SemanticError: NameError (Undefined Function)',
        reason: closest
          ? `NameError: name '${funcName}' is not defined. Did you mean '${closest}'?`
          : `NameError: name '${funcName}' is not defined`,
        whyError: `Function '${funcName}' is not declared in current or enclosing symbol tables.`,
        compilerConcept: 'Symbol Table Scope Resolution: Function identifier lookup failed.',
        suggestedLine: fixedLine,
        manualFix: closest ? `Did you mean '${closest}'? Replace '${funcName}' with '${closest}'` : `Define function '${funcName}' before calling it`,
        confidence: closest ? 'HIGH' : 'LOW'
      });
    } else if (symbol.kind === 'function' && symbol.paramCount >= 0) {
      if (actualCount !== symbol.paramCount) {
        const rawLine = this.rawLines[nameTok.line - 1] || '';
        let fixedLine = rawLine;
        if (symbol.paramCount === 0) {
          fixedLine = rawLine.replace(new RegExp(funcName + '\\s*\\(.*?\\)'), `${funcName}()`);
        } else if (actualCount < symbol.paramCount) {
          const needed = symbol.paramCount - actualCount;
          const dummyArgs = Array(needed).fill('0').join(', ');
          fixedLine = rawLine.replace(new RegExp(funcName + '\\s*\\((.*?)\\)'), (m, p1) => {
            return p1.trim() ? `${funcName}(${p1.trim()}, ${dummyArgs})` : `${funcName}(${dummyArgs})`;
          });
        } else {
          fixedLine = rawLine.replace(new RegExp(funcName + '\\s*\\((.*?)\\)'), (m, p1) => {
            const parts = p1.split(',').map(s => s.trim());
            return `${funcName}(${parts.slice(0, symbol.paramCount).join(', ')})`;
          });
        }

        this.recordSemanticError({
          line: nameTok.line,
          column: nameTok.column,
          title: 'SemanticError: TypeError (Argument Count Mismatch)',
          reason: `TypeError: ${funcName}() takes ${symbol.paramCount} positional argument(s) but ${actualCount} were given`,
          whyError: `Function '${funcName}' requires exactly ${symbol.paramCount} argument(s), but ${actualCount} were supplied.`,
          compilerConcept: 'Static Type Checking & Function Signature Arity: Symbol table verifies parameter count.',
          suggestedLine: fixedLine,
          manualFix: `Pass exactly ${symbol.paramCount} argument(s) to ${funcName}()`,
          confidence: 'HIGH'
        });
      }
    }

    // Builtin Arity Constraints for input() and int()
    if (funcName === 'input' && actualCount > 1) {
      const rawLine = this.rawLines[nameTok.line - 1] || '';
      this.recordSemanticError({
        line: nameTok.line,
        column: nameTok.column,
        title: 'SemanticError: TypeError (Argument Count Mismatch)',
        reason: `TypeError: input expected at most 1 argument, got ${actualCount}`,
        whyError: `The built-in 'input([prompt])' function accepts at most 1 optional string prompt argument.`,
        compilerConcept: 'Function Signature Arity: Built-in function arity constraints enforcement.',
        suggestedLine: rawLine.replace(/input\(.*?\)/, 'input()'),
        manualFix: `Pass at most 1 prompt string argument to input()`,
        confidence: 'HIGH'
      });
    } else if (funcName === 'int') {
      if (actualCount === 0) {
        const rawLine = this.rawLines[nameTok.line - 1] || '';
        this.recordSemanticError({
          line: nameTok.line,
          column: nameTok.column,
          title: 'SemanticError: TypeError (Missing Required Argument)',
          reason: `TypeError: int() expected at least 1 argument, got 0`,
          whyError: `The built-in 'int(x)' function requires a numeric string or expression to convert.`,
          compilerConcept: 'Function Signature Arity: Built-in type casting requires an input operand.',
          suggestedLine: rawLine.replace(/int\(\s*\)/, 'int(0)'),
          manualFix: `Provide an argument to int(), e.g. int(input())`,
          confidence: 'HIGH'
        });
      } else if (actualCount > 2) {
        const rawLine = this.rawLines[nameTok.line - 1] || '';
        this.recordSemanticError({
          line: nameTok.line,
          column: nameTok.column,
          title: 'SemanticError: TypeError (Argument Count Mismatch)',
          reason: `TypeError: int() takes at most 2 arguments (${actualCount} given)`,
          whyError: `The built-in 'int(x[, base])' function accepts at most 2 arguments.`,
          compilerConcept: 'Function Signature Arity: Built-in function arity constraints enforcement.',
          suggestedLine: rawLine,
          manualFix: `Pass at most 2 arguments to int()`,
          confidence: 'HIGH'
        });
      }
    }

    // Visit all arguments to catch undeclared variables or division by zero inside arguments!
    for (const arg of argChildren) {
      this.visitExpression(arg);
    }

    // Return inferred type of function call
    let callType = 'unknown';
    if (funcName === 'input') callType = 'string';
    else if (funcName === 'int' || funcName === 'float' || funcName === 'len') callType = 'number';
    else if (funcName === 'str') callType = 'string';
    else if (symbol && symbol.returnType) callType = symbol.returnType;
    else if (symbol && symbol.kind === 'function') callType = 'number';

    return { type: callType, val: undefined };
  }

  // 8. Expression Traversal & Division-by-Zero / Undeclared Variable Checker
  visitExpression(node) {
    if (!node) return null;

    if (node.rule === 'call') {
      const callRes = this.visitCall(node);
      return callRes || { type: 'unknown', val: undefined };
    }

    // A. Leaf Check: Identifier (Variable Name)
    for (const tok of node.tokens || []) {
      if (tok.type === 'NAME') {
        const varName = tok.value;
        const symbol = this.currentScope.lookup(varName);

        if (!symbol) {
          const known = this.currentScope.getAllVisibleSymbols();
          const closest = this.findClosestMatch(varName, known);
          const rawLine = this.rawLines[tok.line - 1] || '';
          let fixedLine = rawLine;
          if (closest) {
            fixedLine = rawLine.replace(new RegExp('\\b' + varName + '\\b'), closest);
          } else {
            fixedLine = `${varName} = 0\n${rawLine}`;
          }

          this.recordSemanticError({
            line: tok.line,
            column: tok.column,
            title: 'SemanticError: NameError (Undeclared Variable)',
            reason: closest
              ? `NameError: name '${varName}' is not defined. Did you mean '${closest}'?`
              : `NameError: name '${varName}' is not defined`,
            whyError: `Variable '${varName}' is referenced before assignment or is not declared in accessible scope.`,
            compilerConcept: 'Static Symbol Table Lookup: Variable identifiers must be declared before reference.',
            suggestedLine: fixedLine,
            manualFix: closest ? `Did you mean '${closest}'? Change '${varName}' to '${closest}'` : `Declare '${varName}' before reference, e.g. ${varName} = 0`,
            confidence: closest ? 'HIGH' : 'LOW'
          });
          return { type: 'unknown', val: undefined };
        } else {
          return {
            type: symbol.type || 'unknown',
            val: symbol.constValue !== null ? symbol.constValue : undefined
          };
        }
      }

      if (tok.type === 'NUMBER') {
        return { type: 'number', val: Number(tok.value) };
      }

      if (tok.type === 'STRING') {
        return { type: 'string', val: String(tok.value) };
      }
    }

    // B. Check for Operator Nodes & Division by Zero!
    // In our AST, arithmetic and term nodes have operator tokens (+, -, *, /, //, %)
    const opToken = (node.tokens || []).find(t => ['/', '//', '%', '*', '+', '-'].includes(t.value));

    if (opToken && (opToken.value === '/' || opToken.value === '//' || opToken.value === '%')) {
      // Find left and right child expressions
      const children = node.children || [];
      let rightChild = null;

      if (children.length >= 2) {
        rightChild = children[1];
      } else if (children.length === 1) {
        rightChild = children[0];
      }

      // Check right side for zero
      const rightResult = rightChild ? this.visitExpression(rightChild) : null;

      let isZero = false;
      let divisorName = null;

      // Extract divisor token (variable name or number) from rightChild
      const findDivisorToken = (n) => {
        if (!n) return null;
        for (const t of n.tokens || []) {
          if (t.type === 'NAME' || t.type === 'NUMBER') return t;
        }
        for (const c of n.children || []) {
          const found = findDivisorToken(c);
          if (found) return found;
        }
        return null;
      };

      const divisorTok = findDivisorToken(rightChild);
      if (divisorTok) {
        divisorName = String(divisorTok.value);
      }

      if (rightResult && rightResult.val === 0) {
        isZero = true;
      }

      // Token check fallback: any literal '0'
      if (!isZero && divisorTok && divisorTok.type === 'NUMBER' && Number(divisorTok.value) === 0) {
        isZero = true;
        divisorName = '0';
      }

      // Also inspect rawLine directly for simple / 0 patterns as bulletproof safety
      if (!isZero && this.rawLines[opToken.line - 1]) {
        const lineText = this.rawLines[opToken.line - 1];
        if (lineText.match(/\/\s*0(?![0-9.])/)) {
          isZero = true;
          divisorName = '0';
        }
      }

      if (isZero) {
        const lineText = this.rawLines[opToken.line - 1] || '';
        let fixedLine = lineText;

        if (divisorName && divisorName !== '0') {
          // Replace '/ b' with '/ 1'
          fixedLine = lineText.replace(new RegExp('\\/\\s*' + divisorName + '\\b'), '/ 1');
          if (fixedLine === lineText) {
            fixedLine = lineText.replace(new RegExp('\\b' + divisorName + '\\b'), '1');
          }
        } else {
          // Literal 0 -> replace with 1
          fixedLine = lineText.replace(/\/\s*0\b/, '/ 1');
        }

        // Generic fallback to guarantee line actually changes
        if (fixedLine === lineText && lineText.includes('/')) {
          fixedLine = lineText.replace(/\/\s*([a-zA-Z_]\w*|\d+)/, '/ 1');
        }

        const reasonMsg = divisorName && divisorName !== '0'
          ? `ZeroDivisionError: division by zero. Variable '${divisorName}' evaluates to 0. Division by '${divisorName}' is undefined.`
          : `ZeroDivisionError: division by zero. Division by 0 is undefined.`;

        this.recordSemanticError({
          line: opToken.line,
          column: opToken.column,
          title: 'SemanticError: ZeroDivisionError (Division by Zero)',
          reason: reasonMsg,
          whyError: `In mathematics and Python semantics, division by zero is undefined. Divisor '${divisorName || '0'}' evaluates to 0 at runtime.`,
          compilerConcept: 'Static Semantic Value Propagation & Constant Folding: Denominator was evaluated to constant 0.',
          suggestedLine: fixedLine,
          manualFix: divisorName && divisorName !== '0'
            ? `Change variable '${divisorName}' to non-zero, or replace '${divisorName}' with 1: ${fixedLine.trim()}`
            : `Change denominator from 0 to a non-zero value: ${fixedLine.trim()}`,
          confidence: 'HIGH'
        });
      }
    }

    // C. Static Type Checking & Constant Folding for +, -, *
    if (opToken && ['+', '-', '*'].includes(opToken.value)) {
      const children = node.children || [];
      if (children.length >= 2) {
        const leftRes = this.visitExpression(children[0]);
        const rightRes = this.visitExpression(children[1]);

        if (leftRes && rightRes) {
          // String + Number or Number + String type mismatch check
          if (opToken.value === '+' && ((leftRes.type === 'string' && rightRes.type === 'number') || (leftRes.type === 'number' && rightRes.type === 'string'))) {
            const rawLine = this.rawLines[opToken.line - 1] || '';
            const leftText = this.getNodeText(children[0]);
            const rightText = this.getNodeText(children[1]);
            const isLeftNum = leftRes.type === 'number';

            let reasonMsg = '';
            let fixedLine = rawLine;
            let whyExplanation = '';
            let fixGuide = '';

            if (isLeftNum) {
              // LEFT is number, RIGHT is string (e.g. age + str(name) or 20 + "Ali")
              reasonMsg = "TypeError: unsupported operand type(s) for +: 'int' and 'str'";
              whyExplanation = `Left operand '${leftText}' is an integer (int), while right operand '${rightText}' is a string (str). Python cannot add an integer and a string. To concatenate, convert '${leftText}' to a string using str(${leftText}).`;
              fixGuide = `Convert '${leftText}' with str(${leftText})`;
              fixedLine = rawLine.replace(new RegExp('\\b' + leftText + '\\b'), `str(${leftText})`);
            } else {
              // LEFT is string, RIGHT is number (e.g. "Age: " + age or num + 10)
              reasonMsg = 'TypeError: can only concatenate str (not "int") to str';
              const leftSymbol = this.currentScope.lookup(leftText);
              if (leftSymbol && leftSymbol.kind !== 'builtin' && rawLine.includes('=')) {
                whyExplanation = `Variable '${leftText}' is a string (str), while '${rightText}' is an integer (int). If arithmetic addition was intended, convert '${leftText}' using int(${leftText}).`;
                fixGuide = `Convert '${leftText}' with int(${leftText})`;
                fixedLine = rawLine.replace(new RegExp('\\b' + leftText + '\\b'), `int(${leftText})`);
              } else {
                whyExplanation = `Left operand '${leftText}' is a string, but right operand '${rightText}' is an integer. Python requires explicit string casting str(${rightText}) to concatenate.`;
                fixGuide = `Convert '${rightText}' with str(${rightText})`;
                fixedLine = rawLine.replace(new RegExp('\\b' + rightText + '\\b'), `str(${rightText})`);
              }
            }

            this.recordSemanticError({
              line: opToken.line,
              column: opToken.column,
              title: 'SemanticError: TypeError (Type Mismatch)',
              reason: reasonMsg,
              whyError: whyExplanation,
              compilerConcept: 'Static Type Consistency & Operator Overloading: Signatures must match (str, str) or (num, num).',
              suggestedLine: fixedLine,
              manualFix: fixGuide,
              confidence: 'HIGH'
            });
            return { type: 'string', val: undefined };
          }

          // Unsupported string arithmetic for -, *, /, //, %
          if (['-', '*', '/', '//', '%'].includes(opToken.value) && (leftRes.type === 'string' || rightRes.type === 'string')) {
            const rawLine = this.rawLines[opToken.line - 1] || '';
            const leftText = this.getNodeText(children[0]);
            const rightText = this.getNodeText(children[1]);
            const strOperandText = leftRes.type === 'string' ? leftText : rightText;
            const fixedLine = rawLine.replace(new RegExp('\\b' + strOperandText + '\\b'), `int(${strOperandText})`);

            this.recordSemanticError({
              line: opToken.line,
              column: opToken.column,
              title: 'SemanticError: TypeError (Unsupported Operand)',
              reason: `TypeError: unsupported operand type(s) for ${opToken.value}: '${leftRes.type === 'string' ? 'str' : 'int'}' and '${rightRes.type === 'string' ? 'str' : 'int'}'`,
              whyError: `Strings do not support arithmetic '${opToken.value}'. Convert input string '${strOperandText}' to a number using int(${strOperandText}).`,
              compilerConcept: 'Type System Operator Resolution: Binary operator undefined for string operands.',
              suggestedLine: fixedLine,
              manualFix: `Convert '${strOperandText}' with int(${strOperandText}) before '${opToken.value}'`,
              confidence: 'HIGH'
            });
            return { type: 'number', val: undefined };
          }

          // Constant folding for numeric operations
          if (typeof leftRes.val === 'number' && typeof rightRes.val === 'number') {
            let foldedVal;
            if (opToken.value === '+') foldedVal = leftRes.val + rightRes.val;
            if (opToken.value === '-') foldedVal = leftRes.val - rightRes.val;
            if (opToken.value === '*') foldedVal = leftRes.val * rightRes.val;
            return { type: 'number', val: foldedVal };
          }

          if (leftRes.type === 'string' || rightRes.type === 'string') {
            return { type: 'string', val: undefined };
          }
          return { type: 'number', val: undefined };
        }
      }
    }

    // Recursively visit all child sub-expressions
    let lastResult = null;
    for (const child of node.children || []) {
      lastResult = this.visitExpression(child) || lastResult;
    }

    return lastResult;
  }

  // Helper to extract exact source code text of an AST node
  getNodeText(node) {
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

  // Levenshtein fuzzy match finder
  findClosestMatch(word, candidates) {
    if (!word || !candidates || candidates.length === 0) return null;
    let closest = null;
    let minDistance = 3;

    for (const c of candidates) {
      if (c === word) continue;
      const dist = this.computeLevenshtein(word, c);
      if (dist < minDistance && dist <= 2) {
        minDistance = dist;
        closest = c;
      }
    }
    return closest;
  }

  computeLevenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (a[i - 1] === b[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1];
        } else {
          dp[i][j] = Math.min(
            dp[i - 1][j] + 1,     // deletion
            dp[i][j - 1] + 1,     // insertion
            dp[i - 1][j - 1] + 1  // substitution
          );
        }
      }
    }
    return dp[m][n];
  }

  recordSemanticError(info) {
    const formattedTitle = info.title.startsWith('SemanticError')
      ? info.title
      : `SemanticError: ${info.title}`;

    this.errors.push({
      phase: 'semantic',
      line: info.line,
      column: info.column || 1,
      title: formattedTitle,
      message: info.reason,
      whyError: info.whyError || info.reason,
      compilerConcept: info.compilerConcept || 'Static Semantic Analysis & Scoping Validation',
      suggestedLine: info.suggestedLine,
      manualFix: info.suggestedLine ? `Change line to: ${info.suggestedLine.trim()}` : '',
      originalLine: this.rawLines[info.line - 1] || '',
      confidence: info.confidence || 'HIGH'
    });
  }
}

/**
 * Top-level semantic analysis runner
 */
function analyzeSemantics(parseTree, rawLines = []) {
  const analyzer = new SemanticAnalyzer(parseTree, rawLines);
  const result = analyzer.analyze();

  // Additional static scan: Type mismatch in string concatenation (e.g. "hello" + 5)
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const match = line.match(/(["'].*?["'])\s*\+\s*(\d+)|(\d+)\s*\+\s*(["'].*?["'])/);
    if (match) {
      result.errors.push({
        phase: 'semantic',
        line: i + 1,
        column: 1,
        title: 'SemanticError: TypeError (Type Mismatch)',
        message: 'TypeError: can only concatenate str (not "int") to str',
        whyError: 'Python is strongly typed. Implicit coercion between string and numeric types is prohibited in binary arithmetic.',
        compilerConcept: 'Static Type Checking in Semantic Analysis: The operator + is overloaded, but type signature requires (str, str) or (int, int).',
        suggestedLine: line.replace(/\+\s*(\d+)/, '+ str($1)').replace(/(\d+)\s*\+\s*(["'])/, 'str($1) + $2'),
        manualFix: 'Cast number with str(number)',
        originalLine: line,
        confidence: 'HIGH'
      });
    }
  }

  return result;
}

if (typeof window !== 'undefined') {
  window.SemanticAnalyzer = SemanticAnalyzer;
  window.analyzeSemantics = analyzeSemantics;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SemanticAnalyzer, analyzeSemantics };
}
