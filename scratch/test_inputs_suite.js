global.window = global;

require('../js/lexer.js');
require('../js/suggestions.js');
require('../js/parser.js');
require('../js/semantic.js');
require('../js/intermediate.js');
require('../js/optimizer.js');
require('../js/codegen.js');
require('../js/vm.js');

function testCode(title, code, inputs = []) {
  console.log('\n========================================');
  console.log('TEST:', title);
  console.log('CODE:\n' + code);

  const rawLines = code.split(/\r?\n/);
  const lexResult = tokenizeSource(code);
  const parseResult = parseTokens(lexResult.tokens, rawLines);
  const semResult = analyzeSemantics(parseResult.tree, rawLines);

  console.log('Lex Errors:', lexResult.errors.length);
  console.log('Parse Errors:', parseResult.errors.length);
  console.log('Semantic Errors:', semResult.errors.length);

  if (lexResult.errors.length > 0 || parseResult.errors.length > 0 || semResult.errors.length > 0) {
    const errs = [...lexResult.errors, ...parseResult.errors, ...semResult.errors];
    errs.forEach(e => console.log(`   ❌ [Line ${e.line}] ${e.title}: ${e.message || e.reason}`));
    return;
  }

  const tac = generateTAC(parseResult.tree);
  const opt = optimizeTAC(tac);
  const bytecode = generateBytecode(opt.after);
  const vmRes = runVM(bytecode, { inputs });

  console.log('   ✅ Output:', vmRes.output);
  console.log('   Memory:', vmRes.finalMemory);
  if (vmRes.runtimeError) {
    console.log('   RuntimeError:', vmRes.runtimeError);
  }
}

// Case 1: Input two numbers and add them
testCode('Input Numbers and Add', `
a = int(input("Enter a: "))
b = int(input("Enter b: "))
total = a + b
print(total)
`, ['15', '25']);

// Case 2: Input string and concatenate
testCode('Input String and Greet', `
name = input("Enter name: ")
msg = "Hello " + name
print(msg)
`, ['Sufyan']);

// Case 3: Semantic Error: Type mismatch (adding str + int without int())
testCode('Semantic Error: String + Number', `
num = input("Enter num: ")
result = num + 10
print(result)
`);

// Case 4: Semantic Error: String subtraction
testCode('Semantic Error: String Subtraction', `
num = input("Enter num: ")
result = num - 5
print(result)
`);

// Case 5: Syntax Error: Unclosed input()
testCode('Syntax Error: Unclosed input', `
x = int(input()
print(x)
`);

// Case 6: Semantic Error: input() too many arguments
testCode('Semantic Error: input arity', `
x = input("a", "b")
print(x)
`);

// Case 7: Semantic Error: int() missing argument
testCode('Semantic Error: int missing argument', `
x = int()
print(x)
`);
