/**
 * FixLang - Phase 6: Code Generation (Stack Bytecode)
 * 
 * What this file does:
 * Converts Three-Address Code into simple stack instructions for our Stack Machine.
 * In a stack architecture, operations take their operands from the top of the stack
 * and push the result back onto the stack.
 * 
 * Example:
 *   t1 = 2 + 3
 *   x = t1
 * Becomes:
 *   PUSH 2
 *   PUSH 3
 *   ADD
 *   STORE x
 */

class CodeGenerator {
  constructor(optimizedTAC) {
    this.tac = optimizedTAC;
    this.bytecode = [];
  }

  // Appends a bytecode instruction
  emit(op, arg = null, comment = '') {
    this.bytecode.push({
      index: this.bytecode.length,
      op: op,
      arg: arg,
      comment: comment,
      text: arg !== null ? `${op} ${arg}` : op
    });
  }

  // Translates the optimized TAC instructions into stack bytecode
  generate() {
    for (const inst of this.tac) {
      // Skip instructions eliminated during dead code optimization
      if (inst.isDead) continue;

      switch (inst.op) {
        case '=':
          this.generateAssignment(inst);
          break;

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
          this.generateBinaryOp(inst);
          break;

        case 'not':
          this.pushOperand(inst.arg1);
          this.emit('NOT');
          this.emit('STORE', inst.result);
          break;

        case 'PRINT':
          this.pushOperand(inst.arg1);
          this.emit('PRINT');
          break;

        case 'LABEL':
          this.emit('LABEL', inst.arg1);
          break;

        case 'GOTO':
          this.emit('JUMP', inst.arg1);
          break;

        case 'IF_FALSE':
          this.pushOperand(inst.arg1);
          this.emit('JUMP_IF_FALSE', inst.arg2);
          break;

        case 'INPUT':
          this.pushOperand(inst.arg1);
          this.emit('INPUT', null, 'input()');
          this.emit('STORE', inst.result);
          break;

        case 'INT':
          this.pushOperand(inst.arg1);
          this.emit('TO_INT', null, 'int()');
          this.emit('STORE', inst.result);
          break;

        case 'STR':
          this.pushOperand(inst.arg1);
          this.emit('TO_STR', null, 'str()');
          this.emit('STORE', inst.result);
          break;

        case 'LEN':
          this.pushOperand(inst.arg1);
          this.emit('LEN', null, 'len()');
          this.emit('STORE', inst.result);
          break;

        case 'PARAM':
          this.pushOperand(inst.arg1);
          this.emit('PARAM', inst.arg2);
          break;

        case 'PARAM_BIND':
          this.emit('PARAM_BIND', { name: inst.arg1, index: inst.arg2 });
          break;

        case 'CALL':
          this.emit('CALL', { name: inst.arg1, argCount: inst.arg2, target: inst.result });
          break;

        case 'RETURN':
          if (inst.arg1 !== null && inst.arg1 !== undefined) {
            this.pushOperand(inst.arg1);
            this.emit('RETURN_VAL');
          } else {
            this.emit('RETURN');
          }
          break;

        default:
          break;
      }
    }

    this.emit('HALT');
    return this.bytecode;
  }

  // Emits instructions to push an operand (variable or literal)
  pushOperand(operand) {
    if (typeof operand === 'number') {
      this.emit('PUSH', operand);
    } else if (typeof operand === 'string' && (operand.startsWith('"') || operand.startsWith("'"))) {
      // Strip outer quotes for string literals
      const cleanStr = operand.slice(1, -1);
      this.emit('PUSH', cleanStr);
    } else {
      // Variable or temporary name
      this.emit('LOAD', operand);
    }
  }

  // Assignment: result = arg1
  generateAssignment(inst) {
    this.pushOperand(inst.arg1);
    this.emit('STORE', inst.result);
  }

  // Binary operation: result = arg1 OP arg2
  generateBinaryOp(inst) {
    this.pushOperand(inst.arg1);
    this.pushOperand(inst.arg2);

    const opMap = {
      '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV', '//': 'DIV', '%': 'MOD', '**': 'POW',
      '==': 'EQ', '!=': 'NEQ', '<': 'LT', '>': 'GT', '<=': 'LTE', '>=': 'GTE',
      'and': 'AND', 'or': 'OR'
    };

    const stackOp = opMap[inst.op] || 'ADD';
    this.emit(stackOp);
    this.emit('STORE', inst.result);
  }
}

/**
 * Top-level code generation runner
 */
function generateBytecode(optimizedTAC) {
  const codegen = new CodeGenerator(optimizedTAC);
  return codegen.generate();
}

if (typeof window !== 'undefined') {
  window.CodeGenerator = CodeGenerator;
  window.generateBytecode = generateBytecode;
}
if (typeof global !== 'undefined') {
  global.CodeGenerator = CodeGenerator;
  global.generateBytecode = generateBytecode;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CodeGenerator, generateBytecode };
}
