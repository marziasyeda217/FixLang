/**
 * FixLang - Phase 5: Intermediate Code Optimizer
 * 
 * What this file does:
 * Performs two classic compiler optimizations on Three-Address Code:
 * 1. Constant Folding: Evaluates constant arithmetic at compile time (e.g. 2 * 3 becomes 6).
 * 2. Dead Code Removal: Eliminates unreachable instructions (e.g. code directly after a return
 *    or inside a condition that is always False).
 * 
 * Produces before-and-after arrays so the UI can render them side-by-side with CSS fade effects.
 */

// Helper to evaluate a binary operation on two numbers at compile time
function evaluateBinaryConstant(op, left, right) {
  switch (op) {
    case '+': return left + right;
    case '-': return left - right;
    case '*': return left * right;
    case '/': return right !== 0 ? Math.floor(left / right) : 0;
    case '//': return right !== 0 ? Math.floor(left / right) : 0;
    case '%': return right !== 0 ? left % right : 0;
    case '**': return Math.pow(left, right);
    case '==': return left === right ? 1 : 0;
    case '!=': return left !== right ? 1 : 0;
    case '<': return left < right ? 1 : 0;
    case '>': return left > right ? 1 : 0;
    case '<=': return left <= right ? 1 : 0;
    case '>=': return left >= right ? 1 : 0;
    default: return null;
  }
}

class Optimizer {
  constructor(tacInstructions) {
    // Deep copy instructions so original is kept for comparison
    this.original = tacInstructions.map(inst => ({ ...inst }));
    this.foldedCount = 0;
    this.deadCount = 0;
  }

  // Runs both optimization passes
  optimize() {
    const foldedList = this.performConstantFolding(this.original);
    const optimizedList = this.performDeadCodeRemoval(foldedList);

    return {
      before: this.original,
      after: optimizedList,
      foldedCount: this.foldedCount,
      deadCount: this.deadCount
    };
  }

  // Pass 1: Constant Folding
  performConstantFolding(instructions) {
    const tempConstants = new Map(); // Only track single-assignment temporaries (t1, t2, ...)
    const result = [];

    for (const inst of instructions) {
      const copy = { ...inst, isFolded: false, isDead: false };

      let a1 = copy.arg1;
      let a2 = copy.arg2;
      if (typeof a1 === 'string' && a1.startsWith('t') && tempConstants.has(a1)) {
        a1 = tempConstants.get(a1);
      }
      if (typeof a2 === 'string' && a2.startsWith('t') && tempConstants.has(a2)) {
        a2 = tempConstants.get(a2);
      }

      const isA1Num = typeof a1 === 'number';
      const isA2Num = typeof a2 === 'number';

      if (isA1Num && isA2Num) {
        const foldedVal = evaluateBinaryConstant(copy.op, a1, a2);
        if (foldedVal !== null) {
          copy.op = '=';
          copy.arg1 = foldedVal;
          copy.arg2 = null;
          copy.text = `${copy.result} = ${foldedVal}  /* folded: ${a1} ${inst.op} ${a2} */`;
          copy.isFolded = true;
          this.foldedCount++;

          if (copy.result && copy.result.startsWith('t')) {
            tempConstants.set(copy.result, foldedVal);
          }
        }
      }

      result.push(copy);
    }

    return result;
  }

  // Pass 2: Dead Code Removal
  performDeadCodeRemoval(instructions) {
    const result = [];
    let isUnreachable = false;

    for (let i = 0; i < instructions.length; i++) {
      const inst = instructions[i];

      // A label makes code reachable again from potential jumps
      if (inst.op === 'LABEL') {
        isUnreachable = false;
      }

      // If instruction is unreachable, mark as dead code
      if (isUnreachable) {
        inst.isDead = true;
        inst.deadReason = 'Unreachable code after jump or return';
        this.deadCount++;
      }

      // Instructions following unconditional GOTO or RETURN are unreachable until a LABEL
      if (inst.op === 'GOTO' || inst.op === 'RETURN') {
        isUnreachable = true;
      }

      result.push(inst);
    }

    return result;
  }
}

/**
 * Top-level optimization runner
 */
function optimizeTAC(tacInstructions) {
  const opt = new Optimizer(tacInstructions);
  return opt.optimize();
}

if (typeof window !== 'undefined') {
  window.Optimizer = Optimizer;
  window.optimizeTAC = optimizeTAC;
}
if (typeof global !== 'undefined') {
  global.Optimizer = Optimizer;
  global.optimizeTAC = optimizeTAC;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Optimizer, optimizeTAC };
}
