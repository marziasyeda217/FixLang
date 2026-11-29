/**
 * FixLang - Phase 4: Intermediate Code Generation (Three-Address Code)
 * 
 * What this file does:
 * Translates the high-level Parse Tree into simple linear Three-Address Code (TAC).
 * In TAC, each instruction has at most one operator and at most three operands.
 * Example:
 *   x = (a + b) * 5
 * Becomes:
 *   t1 = a + b
 *   t2 = t1 * 5
 *   x = t2
 * 
 * Every TAC instruction links back to its source line so the UI can highlight it.
 */

class TACGenerator {
  constructor(parseTree) {
    this.tree = parseTree;
    this.instructions = [];
    this.tempCounter = 1;
    this.labelCounter = 1;
  }

  // Generates a fresh temporary variable name (t1, t2, ...)
  newTemp() {
    return 't' + (this.tempCounter++);
  }

  // Generates a fresh jump label name (L1, L2, ...)
  newLabel() {
    return 'L' + (this.labelCounter++);
  }

  // Appends a TAC instruction object
  emit(op, arg1 = null, arg2 = null, result = null, sourceLine = 1) {
    const inst = {
      index: this.instructions.length + 1,
      op: op,
      arg1: arg1,
      arg2: arg2,
      result: result,
      sourceLine: sourceLine,
      text: this.formatInstruction(op, arg1, arg2, result)
    };
    this.instructions.push(inst);
    return result;
  }

  // Formats the instruction as readable text
  formatInstruction(op, arg1, arg2, result) {
    switch (op) {
      case '=':
        return `${result} = ${arg1}`;
      case '+':
      case '-':
      case '*':
      case '/':
      case '//':
      case '%':
      case '**':
      case '==':
      case '!=':
      case '<':
      case '>':
      case '<=':
      case '>=':
      case 'and':
      case 'or':
        return `${result} = ${arg1} ${op} ${arg2}`;
      case 'not':
      case 'neg':
        return `${result} = ${op} ${arg1}`;
      case 'LABEL':
        return `${arg1}:`;
      case 'GOTO':
        return `goto ${arg1}`;
      case 'IF_FALSE':
        return `if_false ${arg1} goto ${arg2}`;
      case 'PRINT':
        return `print ${arg1}`;
      case 'RETURN':
        return arg1 ? `return ${arg1}` : 'return';
      case 'CALL':
        return result ? `${result} = call ${arg1}(${arg2})` : `call ${arg1}(${arg2})`;
      default:
        return `${op} ${arg1 || ''} ${arg2 || ''}`;
    }
  }

  // Generates TAC for the entire AST
  generate() {
    if (!this.tree) return [];
    this.visit(this.tree);
    return this.instructions;
  }

  // Recursively translates nodes
  visit(node) {
    if (!node) return null;

    switch (node.rule) {
      case 'program':
        for (const child of node.children) this.visit(child);
        break;

      case 'statement':
      case 'simple_stmt':
      case 'compound_stmt':
      case 'block':
        for (const child of node.children) this.visit(child);
        break;

      case 'assignment':
        this.visitAssignment(node);
        break;

      case 'print_stmt':
        this.visitPrint(node);
        break;

      case 'return_stmt':
        this.visitReturn(node);
        break;

      case 'if_stmt':
        this.visitIf(node);
        break;

      case 'while_stmt':
        this.visitWhile(node);
        break;

      case 'for_stmt':
        this.visitFor(node);
        break;

      case 'def_stmt':
        this.visitDef(node);
        break;

      default:
        return this.visitExpression(node);
    }
  }

  // Assignment: x = expr
  visitAssignment(node) {
    const nameTok = node.tokens.find(t => t.type === 'NAME');
    const opTok = node.tokens.find(t => ['=', '+=', '-=', '*=', '/='].includes(t.value));
    const exprChild = node.children[0];
    const sourceLine = nameTok ? nameTok.line : 1;

    if (!nameTok || !exprChild) return;

    const rhsTemp = this.visitExpression(exprChild);

    if (opTok && opTok.value !== '=') {
      const basicOp = opTok.value.charAt(0);
      const intermediateTemp = this.newTemp();
      this.emit(basicOp, nameTok.value, rhsTemp, intermediateTemp, sourceLine);
      this.emit('=', intermediateTemp, null, nameTok.value, sourceLine);
    } else {
      this.emit('=', rhsTemp, null, nameTok.value, sourceLine);
    }
  }

  // Print: print(a, b)
  visitPrint(node) {
    const sourceLine = node.tokens[0] ? node.tokens[0].line : 1;
    const argsNode = node.children.find(c => c.rule === 'arguments');

    if (argsNode && argsNode.children.length > 0) {
      for (const argChild of argsNode.children) {
        const argTemp = this.visitExpression(argChild);
        this.emit('PRINT', argTemp, null, null, sourceLine);
      }
    } else {
      this.emit('PRINT', '""', null, null, sourceLine);
    }
  }

  // Return: return x
  visitReturn(node) {
    const sourceLine = node.tokens[0] ? node.tokens[0].line : 1;
    let retTemp = null;
    if (node.children.length > 0) {
      retTemp = this.visitExpression(node.children[0]);
    }
    this.emit('RETURN', retTemp, null, null, sourceLine);
  }

  // If statement with optional elif and else
  visitIf(node) {
    const sourceLine = node.tokens[0] ? node.tokens[0].line : 1;
    const condChild = node.children.find(c => c.rule === 'expression');
    const blockChild = node.children.find(c => c.rule === 'block');

    const condTemp = this.visitExpression(condChild);
    const labelElse = this.newLabel();
    const labelEnd = this.newLabel();

    this.emit('IF_FALSE', condTemp, labelElse, null, sourceLine);
    this.visit(blockChild);
    this.emit('GOTO', labelEnd, null, null, sourceLine);

    this.emit('LABEL', labelElse, null, null, sourceLine);
    this.emit('LABEL', labelEnd, null, null, sourceLine);
  }

  // While loop: while cond: block
  visitWhile(node) {
    const sourceLine = node.tokens[0] ? node.tokens[0].line : 1;
    const condChild = node.children.find(c => c.rule === 'expression');
    const blockChild = node.children.find(c => c.rule === 'block');

    const labelStart = this.newLabel();
    const labelEnd = this.newLabel();

    this.emit('LABEL', labelStart, null, null, sourceLine);
    const condTemp = this.visitExpression(condChild);
    this.emit('IF_FALSE', condTemp, labelEnd, null, sourceLine);

    this.visit(blockChild);
    this.emit('GOTO', labelStart, null, null, sourceLine);
    this.emit('LABEL', labelEnd, null, null, sourceLine);
  }

  // For loop: for i in range(start, stop): block
  visitFor(node) {
    const sourceLine = node.tokens[0] ? node.tokens[0].line : 1;
    const varTok = node.tokens.find(t => t.type === 'NAME');
    const exprChild = node.children.find(c => c.rule === 'expression');
    const blockChild = node.children.find(c => c.rule === 'block');
    const varName = varTok ? varTok.value : 'i';

    // Extract range arguments if exprChild is a range(...) call
    let startVal = 0;
    let limitVal = 10;
    let stepVal = 1;

    const findCall = (n) => {
      if (!n) return null;
      if (n.rule === 'call') return n;
      for (const ch of n.children || []) {
        const found = findCall(ch);
        if (found) return found;
      }
      return null;
    };

    const callNode = findCall(exprChild);
    if (callNode) {
      const argsNode = (callNode.children || []).find(c => c.rule === 'arguments');
      const argChildren = argsNode ? (argsNode.children || []) : [];
      if (argChildren.length === 1) {
        startVal = 0;
        limitVal = this.visitExpression(argChildren[0]);
      } else if (argChildren.length >= 2) {
        startVal = this.visitExpression(argChildren[0]);
        limitVal = this.visitExpression(argChildren[1]);
        if (argChildren.length >= 3) {
          stepVal = this.visitExpression(argChildren[2]);
        }
      }
    } else {
      limitVal = this.visitExpression(exprChild);
    }

    // Initialize iterator to startVal
    this.emit('=', startVal, null, varName, sourceLine);

    const labelStart = this.newLabel();
    const labelEnd = this.newLabel();

    this.emit('LABEL', labelStart, null, null, sourceLine);
    const condTemp = this.newTemp();
    this.emit('<', varName, limitVal, condTemp, sourceLine);
    this.emit('IF_FALSE', condTemp, labelEnd, null, sourceLine);

    this.visit(blockChild);

    // Increment iterator by stepVal
    const nextVal = this.newTemp();
    this.emit('+', varName, stepVal, nextVal, sourceLine);
    this.emit('=', nextVal, null, varName, sourceLine);
    this.emit('GOTO', labelStart, null, null, sourceLine);
    this.emit('LABEL', labelEnd, null, null, sourceLine);
  }

  // Function definition
  visitDef(node) {
    const nameTok = node.tokens.find(t => t.type === 'NAME');
    const sourceLine = nameTok ? nameTok.line : 1;
    const funcName = nameTok ? nameTok.value : 'func';
    const labelFuncEnd = this.newLabel();

    this.emit('GOTO', labelFuncEnd, null, null, sourceLine);
    this.emit('LABEL', funcName, null, null, sourceLine);

    // Bind parameters from caller activation record
    const paramNode = node.children.find(c => c.rule === 'parameters');
    const paramNames = paramNode ? paramNode.tokens.filter(t => t.type === 'NAME').map(t => t.value) : [];

    for (let p = 0; p < paramNames.length; p++) {
      this.emit('PARAM_BIND', paramNames[p], p, null, sourceLine);
    }

    const blockChild = node.children.find(c => c.rule === 'block');
    if (blockChild) this.visit(blockChild);

    this.emit('RETURN', null, null, null, sourceLine);
    this.emit('LABEL', labelFuncEnd, null, null, sourceLine);
  }

  // Translates nested expression subtrees into temporary variables
  visitExpression(node) {
    if (!node) return null;

    // Direct terminal literal
    if (node.tokens && node.tokens.length === 1 && node.children.length === 0) {
      const tok = node.tokens[0];
      if (tok.type === 'NUMBER' || tok.type === 'NAME') {
        return tok.value;
      }
      if (tok.type === 'STRING') {
        return tok.raw; // Return quoted string literal so codegen knows it's a string
      }
      if (tok.value === 'True') return 1;
      if (tok.value === 'False') return 0;
    }

    // Function call: name(args)
    if (node.rule === 'call') {
      const nameTok = node.tokens.find(t => t.type === 'NAME');
      const funcName = nameTok ? nameTok.value : 'call';
      const sourceLine = nameTok ? nameTok.line : 1;
      const argsNode = node.children.find(c => c.rule === 'arguments');
      const argTemps = [];

      if (argsNode) {
        for (const aChild of argsNode.children) {
          argTemps.push(this.visitExpression(aChild));
        }
      }

      // If call is range(n), return the limit argument
      if (funcName === 'range') {
        return argTemps[0] !== undefined ? argTemps[0] : 0;
      }

      // Built-in input([prompt])
      if (funcName === 'input') {
        const promptArg = argTemps.length > 0 ? argTemps[0] : '""';
        const resTemp = this.newTemp();
        this.emit('INPUT', promptArg, null, resTemp, sourceLine);
        return resTemp;
      }

      // Built-in int(x)
      if (funcName === 'int') {
        const innerArg = argTemps.length > 0 ? argTemps[0] : 0;
        const resTemp = this.newTemp();
        this.emit('INT', innerArg, null, resTemp, sourceLine);
        return resTemp;
      }

      // Built-in str(x)
      if (funcName === 'str') {
        const innerArg = argTemps.length > 0 ? argTemps[0] : '""';
        const resTemp = this.newTemp();
        this.emit('STR', innerArg, null, resTemp, sourceLine);
        return resTemp;
      }

      // Built-in len(x)
      if (funcName === 'len') {
        const innerArg = argTemps.length > 0 ? argTemps[0] : '""';
        const resTemp = this.newTemp();
        this.emit('LEN', innerArg, null, resTemp, sourceLine);
        return resTemp;
      }

      // User function call: emit arguments and call
      for (let i = 0; i < argTemps.length; i++) {
        this.emit('PARAM', argTemps[i], i, null, sourceLine);
      }
      const resTemp = this.newTemp();
      this.emit('CALL', funcName, argTemps.length, resTemp, sourceLine);
      return resTemp;
    }

    // Binary operations (arithmetic, comparisons, logic)
    if (node.children && node.children.length >= 2 && node.tokens.length >= 1) {
      let currentResult = this.visitExpression(node.children[0]);
      for (let i = 0; i < node.tokens.length; i++) {
        const opTok = node.tokens[i];
        const nextOperand = this.visitExpression(node.children[i + 1]);
        const temp = this.newTemp();
        this.emit(opTok.value, currentResult, nextOperand, temp, opTok.line);
        currentResult = temp;
      }
      return currentResult;
    }

    // Single child pass-through
    if (node.children && node.children.length === 1) {
      return this.visitExpression(node.children[0]);
    }

    return 0;
  }
}

/**
 * Top-level function to generate Three-Address Code from Parse Tree
 */
function generateTAC(parseTree) {
  const gen = new TACGenerator(parseTree);
  return gen.generate();
}

if (typeof window !== 'undefined') {
  window.TACGenerator = TACGenerator;
  window.generateTAC = generateTAC;
}
if (typeof global !== 'undefined') {
  global.TACGenerator = TACGenerator;
  global.generateTAC = generateTAC;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TACGenerator, generateTAC };
}
