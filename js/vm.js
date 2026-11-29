/**
 * FixLang - Phase 6: Stack-Based Virtual Machine (VM)
 * 
 * Executes zero-address stack bytecode instructions emitted by CodeGen:
 * - Real runtime execution of arithmetic, assignments, conditionals, and loops.
 * - Captures terminal console output.
 * - Enforces runtime safety: ZeroDivisionError, step limits against infinite loops.
 * - Records execution snapshots for the 3D stack tower visualizer.
 */

class VirtualMachine {
  constructor(bytecode, options = {}) {
    this.instructions = bytecode || [];
    this.stack = [];                // Execution stack
    this.memory = {};               // Variable storage
    this.labels = new Map();        // Label name -> instruction index
    this.output = [];               // Text output printed to console
    this.snapshots = [];            // Step-by-step history for stack visualization
    this.pc = 0;                    // Program counter
    this.maxSteps = 2000;           // Safety limit against infinite loops
    this.runtimeError = null;
    this.callStack = [];            // Activation records stack for function calls
    this.pendingArgs = [];          // Pending argument values passed before CALL
    this.activeFrame = null;        // Current active call frame
    this.inputQueue = options.inputs ? [...options.inputs] : []; // Pre-filled or queued inputs
    this.interactive = options.interactive !== undefined ? options.interactive : (typeof window !== 'undefined');
    this.waitingForInput = false;
    this.currentPrompt = '';
    this.steps = 0;
  }

  // Pre-scans instructions to build label offset map
  buildLabelMap() {
    this.labels.clear();
    for (let i = 0; i < this.instructions.length; i++) {
      if (this.instructions[i].op === 'LABEL') {
        this.labels.set(this.instructions[i].arg, i);
      }
    }
  }

  // Records a snapshot of the VM state after an instruction executes
  recordSnapshot(instructionText) {
    this.snapshots.push({
      step: this.snapshots.length + 1,
      pc: this.pc,
      instruction: instructionText,
      stack: [...this.stack],
      memory: { ...this.memory },
      output: [...this.output]
    });
  }

  // Executes the bytecode program until completion or step limit
  run() {
    this.buildLabelMap();

    while (this.pc < this.instructions.length && this.steps < this.maxSteps) {
      const inst = this.instructions[this.pc];
      this.steps++;

      if (inst.op === 'HALT') {
        this.recordSnapshot('HALT');
        break;
      }

      // Check if instruction is INPUT (Interactive terminal input)
      if (inst.op === 'INPUT') {
        // If we already have queued inputs
        if (this.inputQueue && this.inputQueue.length > 0) {
          const promptText = this.stack.length > 0 ? String(this.stack.pop()) : '';
          const enteredVal = String(this.inputQueue.shift());
          this.output.push(promptText ? `${promptText}${enteredVal}` : enteredVal);
          this.stack.push(enteredVal);
          this.recordSnapshot(`INPUT: ${enteredVal}`);
          this.pc++;
          continue;
        }

        // If interactive mode (in browser terminal console)
        if (this.interactive) {
          const promptText = this.stack.length > 0 ? String(this.stack.pop()) : '';
          this.waitingForInput = true;
          this.currentPrompt = promptText;
          return {
            status: 'WAITING_INPUT',
            prompt: promptText,
            output: [...this.output],
            snapshots: this.snapshots,
            finalMemory: { ...this.memory },
            runtimeError: this.runtimeError,
            steps: this.steps,
            vm: this
          };
        } else {
          // Fallback in headless / non-interactive mode
          const promptText = this.stack.length > 0 ? String(this.stack.pop()) : '';
          const enteredVal = '10';
          this.output.push(promptText ? `${promptText}${enteredVal}` : enteredVal);
          this.stack.push(enteredVal);
          this.recordSnapshot(`INPUT: ${enteredVal}`);
          this.pc++;
          continue;
        }
      }

      const continueExec = this.executeInstruction(inst);
      this.recordSnapshot(inst.text);

      if (continueExec === false || this.runtimeError) {
        break;
      }

      this.pc++;
    }

    if (this.steps >= this.maxSteps) {
      this.output.push('[RuntimeError: Execution timed out - infinite loop safety triggered at 2000 steps]');
    }

    return {
      status: this.runtimeError ? 'ERROR' : 'SUCCESS',
      output: this.output,
      snapshots: this.snapshots,
      finalMemory: this.memory,
      runtimeError: this.runtimeError,
      steps: this.steps,
      vm: this
    };
  }

  // Resumes VM execution when user submits an input on the terminal console
  resumeWithInput(value) {
    if (!this.waitingForInput) return this.run();

    this.waitingForInput = false;
    const promptText = this.currentPrompt || '';
    const cleanVal = String(value !== undefined && value !== null ? value : '');
    this.output.push(promptText ? `${promptText}${cleanVal}` : cleanVal);
    this.stack.push(cleanVal);
    this.recordSnapshot(`INPUT: ${cleanVal}`);
    this.currentPrompt = '';
    this.pc++; // Advance past INPUT instruction
    return this.run();
  }

  // Executes a single stack instruction
  executeInstruction(inst) {
    switch (inst.op) {
      case 'PUSH':
        this.stack.push(inst.arg);
        break;

      case 'LOAD': {
        const val = this.memory.hasOwnProperty(inst.arg) ? this.memory[inst.arg] : 0;
        this.stack.push(val);
        break;
      }

      case 'STORE':
        if (this.stack.length > 0) {
          this.memory[inst.arg] = this.stack.pop();
        }
        break;

      case 'PARAM':
        if (this.stack.length > 0) {
          this.pendingArgs.push(this.stack.pop());
        }
        break;

      case 'PARAM_BIND': {
        const pName = typeof inst.arg === 'object' && inst.arg !== null ? inst.arg.name : inst.arg;
        const pIdx = typeof inst.arg === 'object' && inst.arg !== null ? inst.arg.index : 0;
        if (this.activeFrame && this.activeFrame.args && pIdx < this.activeFrame.args.length) {
          this.memory[pName] = this.activeFrame.args[pIdx];
        } else if (this.pendingArgs.length > 0) {
          this.memory[pName] = this.pendingArgs.shift();
        }
        break;
      }

      case 'CALL': {
        const callName = typeof inst.arg === 'object' && inst.arg !== null ? inst.arg.name : inst.arg;
        const target = typeof inst.arg === 'object' && inst.arg !== null ? inst.arg.target : null;
        const args = [];
        while (this.pendingArgs.length > 0) {
          args.push(this.pendingArgs.shift());
        }
        const frame = {
          funcName: callName,
          returnPC: this.pc + 1,
          targetVar: target,
          args: args
        };
        this.callStack.push(frame);
        this.activeFrame = frame;

        if (this.labels.has(callName)) {
          this.pc = this.labels.get(callName); // Jump to label
        } else {
          this.runtimeError = `NameError: function '${callName}' is not defined`;
          this.output.push(`RuntimeError: function '${callName}' is not defined`);
          return false;
        }
        break;
      }

      case 'RETURN_VAL': {
        const retVal = this.stack.length > 0 ? this.stack.pop() : 0;
        if (this.callStack.length > 0) {
          const frame = this.callStack.pop();
          this.activeFrame = this.callStack.length > 0 ? this.callStack[this.callStack.length - 1] : null;
          if (frame.targetVar) {
            this.memory[frame.targetVar] = retVal;
          }
          this.pc = frame.returnPC - 1; // Loop will do this.pc++
        }
        break;
      }

      case 'RETURN': {
        if (this.callStack.length > 0) {
          const frame = this.callStack.pop();
          this.activeFrame = this.callStack.length > 0 ? this.callStack[this.callStack.length - 1] : null;
          if (frame.targetVar) {
            this.memory[frame.targetVar] = 0;
          }
          this.pc = frame.returnPC - 1;
        }
        break;
      }


      case 'TO_INT': {
        if (this.stack.length > 0) {
          const raw = this.stack.pop();
          const parsed = parseInt(raw, 10);
          if (isNaN(parsed)) {
            this.runtimeError = `ValueError: invalid literal for int() with base 10: '${raw}'`;
            this.output.push(`Traceback (most recent call last):`);
            this.output.push(`  ValueError: invalid literal for int() with base 10: '${raw}'`);
            return false;
          }
          this.stack.push(parsed);
        } else {
          this.stack.push(0);
        }
        break;
      }

      case 'TO_STR': {
        const raw = this.stack.length > 0 ? this.stack.pop() : '';
        this.stack.push(String(raw));
        break;
      }

      case 'LEN': {
        const raw = this.stack.length > 0 ? this.stack.pop() : '';
        this.stack.push(typeof raw === 'string' ? raw.length : 1);
        break;
      }

      case 'ADD': {
        if (this.stack.length >= 2) {
          const b = this.stack.pop();
          const a = this.stack.pop();
          if (typeof a === 'string' && typeof b === 'string') {
            this.stack.push(a + b);
          } else if (typeof a === 'number' && typeof b === 'number') {
            this.stack.push(a + b);
          } else if (typeof a === 'string' || typeof b === 'string') {
            this.runtimeError = 'TypeError: can only concatenate str (not "int") to str';
            this.output.push('Traceback (most recent call last):');
            this.output.push('  TypeError: can only concatenate str (not "int") to str');
            return false;
          } else {
            this.stack.push(Number(a) + Number(b));
          }
        }
        break;
      }

      case 'SUB': {
        if (this.stack.length >= 2) {
          const b = this.stack.pop();
          const a = this.stack.pop();
          if (typeof a === 'string' || typeof b === 'string') {
            this.runtimeError = "TypeError: unsupported operand type(s) for -: 'str' and 'int'";
            this.output.push('Traceback (most recent call last):');
            this.output.push("  TypeError: unsupported operand type(s) for -: 'str' and 'int'");
            return false;
          }
          this.stack.push(a - b);
        }
        break;
      }

      case 'MUL': {
        if (this.stack.length >= 2) {
          const b = this.stack.pop();
          const a = this.stack.pop();
          if (typeof a === 'string' && typeof b === 'number') {
            this.stack.push(a.repeat(Math.max(0, b)));
          } else if (typeof a === 'number' && typeof b === 'string') {
            this.stack.push(b.repeat(Math.max(0, a)));
          } else if (typeof a === 'string' || typeof b === 'string') {
            this.runtimeError = "TypeError: can't multiply sequence by non-int";
            this.output.push('Traceback (most recent call last):');
            this.output.push("  TypeError: can't multiply sequence by non-int");
            return false;
          } else {
            this.stack.push(a * b);
          }
        }
        break;
      }

      case 'DIV': {
        if (this.stack.length >= 2) {
          const b = this.stack.pop();
          const a = this.stack.pop();
          if (typeof a === 'string' || typeof b === 'string') {
            this.runtimeError = "TypeError: unsupported operand type(s) for /: 'str' and 'int'";
            this.output.push('Traceback (most recent call last):');
            this.output.push("  TypeError: unsupported operand type(s) for /: 'str' and 'int'");
            return false;
          }
          if (b === 0) {
            this.runtimeError = 'ZeroDivisionError: division by zero';
            this.output.push('Traceback (most recent call last):');
            this.output.push('  RuntimeError: ZeroDivisionError: division by zero');
            return false;
          }
          this.stack.push(Math.floor(a / b));
        }
        break;
      }

      case 'MOD': {
        if (this.stack.length >= 2) {
          const b = this.stack.pop();
          const a = this.stack.pop();
          if (typeof a === 'string' || typeof b === 'string') {
            this.runtimeError = "TypeError: unsupported operand type(s) for %: 'str' and 'int'";
            this.output.push('Traceback (most recent call last):');
            this.output.push("  TypeError: unsupported operand type(s) for %: 'str' and 'int'");
            return false;
          }
          if (b === 0) {
            this.runtimeError = 'ZeroDivisionError: integer modulo by zero';
            this.output.push('Traceback (most recent call last):');
            this.output.push('  RuntimeError: ZeroDivisionError: integer modulo by zero');
            return false;
          }
          this.stack.push(a % b);
        }
        break;
      }

      case 'POW':
        this.binaryMath((a, b) => Math.pow(a, b));
        break;

      case 'EQ':  this.binaryMath((a, b) => a === b ? 1 : 0); break;
      case 'NEQ': this.binaryMath((a, b) => a !== b ? 1 : 0); break;
      case 'LT':  this.binaryMath((a, b) => a < b ? 1 : 0); break;
      case 'GT':  this.binaryMath((a, b) => a > b ? 1 : 0); break;
      case 'LTE': this.binaryMath((a, b) => a <= b ? 1 : 0); break;
      case 'GTE': this.binaryMath((a, b) => a >= b ? 1 : 0); break;

      case 'NOT':
        if (this.stack.length > 0) {
          const top = this.stack.pop();
          this.stack.push(top ? 0 : 1);
        }
        break;

      case 'PRINT':
        if (this.stack.length > 0) {
          const printVal = this.stack.pop();
          this.output.push(String(printVal));
        } else {
          this.output.push('');
        }
        break;

      case 'JUMP':
        if (this.labels.has(inst.arg)) {
          this.pc = this.labels.get(inst.arg); // Point to label
        }
        break;

      case 'JUMP_IF_FALSE':
        if (this.stack.length > 0) {
          const condition = this.stack.pop();
          if (!condition && this.labels.has(inst.arg)) {
            this.pc = this.labels.get(inst.arg);
          }
        }
        break;

      case 'LABEL':
        // No-op marker during execution
        break;

      default:
        break;
    }
    return true;
  }

  // Helper for binary stack operations: pops two items, pushes result
  binaryMath(opFn) {
    if (this.stack.length >= 2) {
      const b = this.stack.pop();
      const a = this.stack.pop();
      this.stack.push(opFn(a, b));
    }
  }
}

/**
 * Top-level runner to execute bytecode in VM
 */
function runVM(bytecode, options = {}) {
  const vm = new VirtualMachine(bytecode, options);
  return vm.run();
}

if (typeof window !== 'undefined') {
  window.VirtualMachine = VirtualMachine;
  window.runVM = runVM;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { VirtualMachine, runVM };
}
