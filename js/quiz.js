/**
 * FixLang - Gamified 5-Question Adaptive Timed Quiz & Study Lounge (quiz.js)
 * 
 * Supports:
 *   ⚡ OPP (Operator Precedence Parsing & Bottom-Up Analysis)
 *   🧠 Compiler Construction Theory (DFA, LL(1), Semantics, TAC, VM)
 *   📥 Input-Taking Diagnostics (Python, Java, C++)
 *   🐍 Python Syntax & Semantics
 *   ☕ Java Statically-Typed Syntax
 *   ⚡ C++ Stream & Pointer Grammar
 * 
 * Features:
 * - 100% Offline Procedural Question Generator (ZERO external APIs required!).
 * - Fast-paced exam timer (7s - 10s per question) with difficulty ranking.
 * - Supports both 4-Option Academic MCQs and Interactive Code Line Spotting!
 * - Web Audio API synthesizer for instant acoustic feedback.
 * - Post-quiz "Study Lounge" for academic viva defense preparation.
 */

const LANGUAGE_TOPIC_CONFIGS = {
  'all': { label: '🔀 Mixed Exam (OPP + Theory + Code)', color: '#c084fc' },
  'opp': { label: '⚡ OPP & Parsing Focus', color: '#ffaa90' },
  'python': { label: '🐍 Python Diagnostics', color: '#38bdf8' },
  'java': { label: '☕ Java Diagnostics', color: '#f59e0b' },
  'cpp': { label: '⚡ C++ Diagnostics', color: '#10b981' }
};

class AdaptiveQuizEngine {
  constructor() {
    this.currentLanguage = 'all'; // 'all', 'opp', 'python', 'java', 'cpp'
    this.questionIndex = 0;
    this.totalQuestions = 5;
    this.currentQuestion = null;
    this.timeRemaining = 18;
    this.questionTimer = null;
    this.scoreXP = 0;
    this.correctCount = 0;
    this.streak = 0;
    this.missedQuestions = [];
    this.isAnswering = false;
    this.audioCtx = null;
  }

  getAudioContext() {
    if (!this.audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioCtx();
    }
    return this.audioCtx;
  }

  playAudioFeedback(isCorrect) {
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;
      if (isCorrect) {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.15); // G5
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.linearRampToValueAtTime(120, now + 0.25);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    } catch (e) {
      // Audio autoplay policy fallback
    }
  }

  // Generates randomized questions across OPP, compiler theory, input errors, and code lines
  generateQuestion(lang = 'all') {
    const pool = [];

    // =========================================================================
    // CATEGORY 1: OPERATOR PRECEDENCE PARSER (OPP) MCQs (Bottom-Up Parsing)
    // =========================================================================
    const oppQuestions = [
      {
        isMCQ: true,
        lang: 'OPP & Parsing',
        langIcon: '⚡',
        difficulty: 'Viva Core (18s)',
        timeLimit: 18,
        prompt: 'Which condition makes a grammar ILLEGAL as an Operator Grammar in OPP?',
        options: [
          'It contains an epsilon production (A → ε) or adjacent non-terminals (e.g. E → EE)',
          'It contains terminal operators of equal precedence',
          'It has more than three production rules',
          'The start symbol is recursive on the right-hand side'
        ],
        correctIndex: 0,
        errorType: 'Operator Grammar Violation',
        explanation: 'Operator Grammar Rule (Dragon Book): An operator grammar must have NO ε-productions and NO two adjacent non-terminals (e.g., E → EAE is illegal if A can derive ε).',
        studyTip: 'In an Operator Grammar, every right-hand side must separate variables with at least one terminal operator.'
      },
      {
        isMCQ: true,
        lang: 'OPP & Parsing',
        langIcon: '⚡',
        difficulty: 'Viva Core (18s)',
        timeLimit: 18,
        prompt: 'In the Operator Precedence Relation Table (ORT), what does the relation + < * signify?',
        options: [
          '* has higher precedence than +, so * yields precedence and must be evaluated first',
          '+ has higher precedence than *, so + is evaluated first',
          '+ and * are right-associative',
          'The table has an illegal blank cell collision'
        ],
        correctIndex: 0,
        errorType: 'Operator Relation Semantics',
        explanation: 'a < b denotes that symbol a yields precedence to symbol b. Thus, + yields to *, delaying + reduction until * is reduced.',
        studyTip: 'Classic Rule: a < b = a yields precedence; a = b = same precedence (e.g. parentheses); a > b = a takes precedence.'
      },
      {
        isMCQ: true,
        lang: 'OPP & Parsing',
        langIcon: '⚡',
        difficulty: 'Exam Question (16s)',
        timeLimit: 16,
        prompt: 'What happens when OPP encounters an uncomparable blank cell (e.g., id followed by id)?',
        options: [
          'The parser signals a syntax error immediately and aborts or applies panic-mode recovery',
          'It pushes both identifiers onto the stack and shifts',
          'It silently converts both identifiers into a binary plus operator',
          'It switches to LL(1) recursive descent mode'
        ],
        correctIndex: 0,
        errorType: 'ORT Blank Cell Syntax Error',
        explanation: 'Blank cells in the ORT matrix represent illegal terminal juxtapositions (e.g. id id, ( $, ) id) that cannot occur in valid expressions.',
        studyTip: 'FixLang diagnoses blank cells by checking for missing binary operators or unmatched delimiters.'
      },
      {
        isMCQ: true,
        lang: 'OPP & Parsing',
        langIcon: '⚡',
        difficulty: 'Theory (20s)',
        timeLimit: 20,
        prompt: 'Why does an Operator Function Table (OFT with f and g) improve upon the raw n x n ORT matrix?',
        options: [
          'It reduces table storage complexity from O(n²) down to O(2n) linear space',
          'It allows ambiguous grammars to parse in exponential time',
          'It removes the need for a shift-reduce stack entirely',
          'It converts bottom-up shift-reduce into top-down LL(k)'
        ],
        correctIndex: 0,
        errorType: 'OFT Priority Functions',
        explanation: 'The functions f (stack top priority) and g (input priority) map n terminals to integer priorities, requiring only 2n memory entries instead of an n x n matrix.',
        studyTip: 'For relations: a < b iff f(a) < g(b); a > b iff f(a) > g(b); a = b iff f(a) == g(b).'
      },
      {
        isMCQ: true,
        lang: 'OPP & Parsing',
        langIcon: '⚡',
        difficulty: 'Viva Core (18s)',
        timeLimit: 18,
        prompt: 'In Shift-Reduce bottom-up parsing, what is a "handle"?',
        options: [
          'A substring matching the right side of a production whose reduction represents one step of a reverse rightmost derivation',
          'The pointer to the bottom of the operand stack',
          'The first token scanned by the lexical analyzer',
          'An unclosed parenthesis in the input tape'
        ],
        correctIndex: 0,
        errorType: 'Handle Definition',
        explanation: 'Dragon Book (Aho-Ullman): A handle of a right-sentential form γ is a production A → β and a position of γ where the string β may be found and replaced by A.',
        studyTip: 'OPP delimits handles between < and > markers, then reduces the interior string.'
      }
    ];

    // =========================================================================
    // CATEGORY 2: COMPILER THEORY & FRONT-END MCQs
    // =========================================================================
    const theoryQuestions = [
      {
        isMCQ: true,
        lang: 'Lexer & Scanning',
        langIcon: '✂️',
        difficulty: 'Exam Question (16s)',
        timeLimit: 16,
        prompt: 'Which scanning rule resolves the conflict between identifier "whileCount" and keyword "while"?',
        options: [
          'Maximum Munch (Longest Match Rule): Lexer matches the longest possible valid lexeme',
          'Rule Priority: The first regular expression in the specification always wins',
          'Lookahead Elimination: Lexer rejects all tokens longer than 5 characters',
          'Dead State Transition: Lexer enters an error trap state'
        ],
        correctIndex: 0,
        errorType: 'Lexer Ambiguity Resolution',
        explanation: 'The Longest Match (Maximum Munch) heuristic guarantees that "whileCount" is classified as a single NAME token rather than keyword "while" + "Count".',
        studyTip: 'When lengths are equal, rule order in the lexer specification breaks ties (e.g. keywords over identifiers).'
      },
      {
        isMCQ: true,
        lang: 'Grammar Theory',
        langIcon: '📜',
        difficulty: 'Theory (20s)',
        timeLimit: 20,
        prompt: 'Why does immediate Left Recursion (A → Aα | β) cause infinite loops in Top-Down Parsers?',
        options: [
          'The parser calls procedure A() repeatedly without consuming any input token',
          'It causes a blank cell in the operator precedence relation table',
          'It forces the stack virtual machine to pop empty frames',
          'It creates an unreachable dead-code branch in intermediate TAC'
        ],
        correctIndex: 0,
        errorType: 'Left Recursion in Top-Down Parsers',
        explanation: 'Top-down recursive descent attempts to expand nonterminal A on the left first; without consuming a token, it invokes A recursively forever.',
        studyTip: 'Eliminate immediate left recursion using: A → βA\', A\' → αA\' | ε.'
      },
      {
        isMCQ: true,
        lang: 'Semantics',
        langIcon: '📋',
        difficulty: 'Theory (18s)',
        timeLimit: 18,
        prompt: 'In compiler semantic analysis, what is the primary role of the Symbol Table?',
        options: [
          'To record identifiers, their types, scope nesting levels, and memory offsets',
          'To convert three-address instructions into bytecode instructions',
          'To eliminate unused comments and whitespace characters',
          'To compress the operator relation matrix into two priority vectors'
        ],
        correctIndex: 0,
        errorType: 'Symbol Table Mechanics',
        explanation: 'The symbol table manages variable bindings, verifying that variables are declared before use and that operation types are compatible.',
        studyTip: 'Scoping is typically maintained via linked symbol tables or a scope display stack.'
      },
      {
        isMCQ: true,
        lang: 'Optimizer & TAC',
        langIcon: '⚙️',
        difficulty: 'Practice (15s)',
        timeLimit: 15,
        prompt: 'What intermediate optimization transforms "x = 4 * 1024" into "x = 4096" at compile-time?',
        options: [
          'Constant Folding: Evaluating constant arithmetic expressions during compilation',
          'Dead-Code Elimination: Removing unexecuted branch instructions',
          'Loop Invariant Code Motion: Hoisting expressions outside a loop header',
          'Register Allocation: Graph coloring for hardware registers'
        ],
        correctIndex: 0,
        errorType: 'Constant Folding Optimization',
        explanation: 'Constant folding computes operations on literals at compile time, eliminating runtime arithmetic instructions.',
        studyTip: 'Pairing constant folding with constant propagation cascades simplification across the AST.'
      }
    ];

    // =========================================================================
    // CATEGORY 3: INPUT-TAKING ERRORS (Interactive Code Line Spotting)
    // =========================================================================
    const inputQuestions = [
      {
        isMCQ: false,
        lang: 'Java',
        langIcon: '☕',
        difficulty: 'Code Spotting (18s)',
        timeLimit: 18,
        prompt: 'Spot the missing "new" keyword in this Java Scanner instantiation:',
        code: `import java.util.Scanner;\npublic class InputLab {\n    public static void main(String[] args) {\n        Scanner sc = Scanner(System.in);\n        int n = sc.nextInt();\n    }\n}`,
        errorLine: 4,
        errorType: 'Missing "new" Keyword on Object Instantiation',
        explanation: `In Java, instantiating an object requires the 'new' operator: 'Scanner sc = new Scanner(System.in);'.`,
        studyTip: 'Java grammar: ClassInstanceCreationExpression -> "new" TypeArguments? ClassOrInterfaceTypeToInstantiate "(" ArgumentList? ")"'
      },
      {
        isMCQ: false,
        lang: 'C++',
        langIcon: '⚡',
        difficulty: 'Code Spotting (16s)',
        timeLimit: 16,
        prompt: 'Spot the inverted stream insertion operator used on input extraction:',
        code: `#include <iostream>\nint main() {\n    int target;\n    std::cin << target;\n    std::cout << target << std::endl;\n    return 0;\n}`,
        errorLine: 4,
        errorType: 'Inverted Stream Extraction Operator (<< instead of >>)',
        explanation: `In C++, 'std::cin' uses the stream extraction operator '>>', not stream insertion '<<'.`,
        studyTip: 'std::cout uses << (insertion into stream); std::cin uses >> (extraction from stream).'
      },
      {
        isMCQ: false,
        lang: 'Python',
        langIcon: '🐍',
        difficulty: 'Code Spotting (16s)',
        timeLimit: 16,
        prompt: 'Spot the uncalled input function missing its execution parentheses:',
        code: `def get_user_score():\n    raw = int(input)\n    return raw * 10\nprint(get_user_score())`,
        errorLine: 2,
        errorType: 'Missing Function Call Parentheses on input()',
        explanation: `'input' is a built-in callable function in Python; passing it uncalled to 'int(input)' raises TypeError. Use 'int(input())'.`,
        studyTip: 'In Python grammar: Call -> Primary "(" [ArgumentList] ")". Passing the bare identifier passes the function reference itself.'
      },
      {
        isMCQ: false,
        lang: 'Java',
        langIcon: '☕',
        difficulty: 'Code Spotting (18s)',
        timeLimit: 18,
        prompt: 'Spot the method call missing parentheses in this Scanner read:',
        code: `import java.util.Scanner;\nScanner sc = new Scanner(System.in);\nint threshold = sc.nextInt;\nSystem.out.println(threshold);`,
        errorLine: 3,
        errorType: 'Missing Call Parentheses on nextInt()',
        explanation: `'nextInt' is an instance method of Scanner and requires call parentheses 'sc.nextInt()'.`,
        studyTip: 'Field accesses (sc.field) vs method invocations (sc.method()) are strictly checked by semantic type checkers.'
      }
    ];

    // =========================================================================
    // CATEGORY 4: ADVANCED CODE LINE SPOTTING (Python, Java, C++)
    // =========================================================================
    const codeQuestions = [
      {
        isMCQ: false,
        lang: 'Python',
        langIcon: '🐍',
        difficulty: 'Code Spotting (18s)',
        timeLimit: 18,
        prompt: 'Spot the invalid chained comparison operator delimiter:',
        code: `threshold = 50\ndef check_bound(val):\n    if 0 <= val =< threshold:\n        return True\n    return False`,
        errorLine: 3,
        errorType: 'Invalid Relational Operator (=<)',
        explanation: `Python uses '<=' for less-than-or-equal, not '=<'.`,
        studyTip: 'In Python LL(1) comparison productions: comp_op derives <=, >=, ==, !=, in, is.'
      },
      {
        isMCQ: false,
        lang: 'Python',
        langIcon: '🐍',
        difficulty: 'Code Spotting (16s)',
        timeLimit: 16,
        prompt: 'Where is the illegal assignment used inside a loop guard?',
        code: `cursor = 10\nwhile cursor = 0:\n    cursor = cursor - 1\n    print(cursor)`,
        errorLine: 2,
        errorType: 'Assignment in Condition Header',
        explanation: `Single '=' is assignment; conditional guards require boolean equality '=='.`,
        studyTip: 'Relational expressions yield booleans; assignments are non-expression statements in Python grammar.'
      },
      {
        isMCQ: false,
        lang: 'Java',
        langIcon: '☕',
        difficulty: 'Code Spotting (20s)',
        timeLimit: 20,
        prompt: 'Identify the primitive type mismatch assignment:',
        code: `public int parseResult() {\n    int total = "150";\n    return total * 2;\n}`,
        errorLine: 2,
        errorType: 'Type Mismatch (String to int)',
        explanation: `Cannot assign string literal "150" to a primitive integer variable 'total'.`,
        studyTip: 'Java is statically typed; semantic type checking rejects assigning String types to int.'
      },
      {
        isMCQ: false,
        lang: 'Java',
        langIcon: '☕',
        difficulty: 'Code Spotting (18s)',
        timeLimit: 18,
        prompt: 'Find the missing parentheses in this complex while guard:',
        code: `int limit = 100;\nint step = 10;\nwhile step < limit && limit > 0 {\n    step += 5;\n}`,
        errorLine: 3,
        errorType: 'Missing Parentheses in While Header',
        explanation: `Java requires conditional guards to be enclosed in parentheses: 'while (...)'.`,
        studyTip: 'Java production: WhileStatement -> "while" "(" Expression ")" Statement.'
      },
      {
        isMCQ: false,
        lang: 'C++',
        langIcon: '⚡',
        difficulty: 'Code Spotting (20s)',
        timeLimit: 20,
        prompt: 'Find the empty-body premature semicolon terminating the if guard:',
        code: `int score = 85;\nint cutoff = 50;\nif (score >= cutoff);\n{\n    std::cout << "Passed" << std::endl;\n}`,
        errorLine: 3,
        errorType: 'Premature Semicolon on If Guard',
        explanation: `The semicolon after 'if (...);' creates a null empty statement, detaching the following block from the guard.`,
        studyTip: 'In C++ CFG: IfStatement -> "if" "(" Expr ")" Stmt. A lone semicolon is a legal empty statement.'
      },
      {
        isMCQ: false,
        lang: 'C++',
        langIcon: '⚡',
        difficulty: 'Code Spotting (18s)',
        timeLimit: 18,
        prompt: 'Spot the missing semicolon terminating the struct declaration:',
        code: `struct Player {\n    int id;\n    int score;\n}\nPlayer p1;`,
        errorLine: 4,
        errorType: 'Missing Semicolon after Struct Definition',
        explanation: `C++ struct and class definitions must terminate with a semicolon ';' after the closing brace.`,
        studyTip: 'In C++ BNF: struct-specifier -> "struct" identifier? "{" member-list "}" ";"'
      }
    ];

    // Build the selection pool based on requested mode
    if (lang === 'opp') {
      pool.push(...oppQuestions);
    } else if (lang === 'python') {
      pool.push(...codeQuestions.filter(q => q.lang === 'Python'));
      pool.push(...inputQuestions.filter(q => q.lang === 'Python'));
      pool.push(...theoryQuestions);
    } else if (lang === 'java') {
      pool.push(...codeQuestions.filter(q => q.lang === 'Java'));
      pool.push(...inputQuestions.filter(q => q.lang === 'Java'));
      pool.push(...theoryQuestions);
    } else if (lang === 'cpp') {
      pool.push(...codeQuestions.filter(q => q.lang === 'C++'));
      pool.push(...inputQuestions.filter(q => q.lang === 'C++'));
      pool.push(...theoryQuestions);
    } else {
      // 'all': The balanced grand mix!
      pool.push(...oppQuestions);
      pool.push(...theoryQuestions);
      pool.push(...inputQuestions);
      pool.push(...codeQuestions);
    }

    const picked = JSON.parse(JSON.stringify(pool[Math.floor(Math.random() * pool.length)]));

    // Dynamic randomization: Shuffle MCQ options so correct answers are evenly spread across A, B, C, and D!
    if (picked.isMCQ && Array.isArray(picked.options)) {
      const originalCorrectText = picked.options[picked.correctIndex];
      for (let i = picked.options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = picked.options[i];
        picked.options[i] = picked.options[j];
        picked.options[j] = temp;
      }
      picked.correctIndex = picked.options.indexOf(originalCorrectText);
    }

    return picked;
  }

  // Starts a 5-question round
  startQuiz(lang = 'all') {
    this.currentLanguage = lang;
    this.questionIndex = 0;
    this.scoreXP = 0;
    this.correctCount = 0;
    this.streak = 0;
    this.missedQuestions = [];
    this.isAnswering = false;

    // Navigate to the quiz route if not already there
    if (window.appRouter && window.appRouter.currentRoute !== 'quiz') {
      window.appRouter.navigateTo('quiz');
    }

    this.nextQuestion();
  }

  nextQuestion() {
    if (this.questionIndex >= this.totalQuestions) {
      this.finishQuiz();
      return;
    }

    this.questionIndex++;
    this.currentQuestion = this.generateQuestion(this.currentLanguage);
    this.timeRemaining = this.currentQuestion.timeLimit;
    this.isAnswering = true;

    this.renderQuestionView();
    this.startTimer();
  }

  startTimer() {
    if (this.questionTimer) clearInterval(this.questionTimer);

    const maxTime = this.currentQuestion.timeLimit;
    this.updateTimerDisplay(maxTime);

    this.questionTimer = setInterval(() => {
      this.timeRemaining--;
      this.updateTimerDisplay(maxTime);

      if (this.timeRemaining <= 0) {
        clearInterval(this.questionTimer);
        this.handleTimeout();
      }
    }, 1000);
  }

  updateTimerDisplay(maxTime) {
    const textEl = document.getElementById('quiz-countdown-num');
    const barEl = document.getElementById('quiz-progress-fill');
    if (textEl) textEl.textContent = `${this.timeRemaining}s`;
    if (barEl) {
      const pct = (this.timeRemaining / maxTime) * 100;
      barEl.style.width = `${pct}%`;
      if (this.timeRemaining <= 3) {
        barEl.style.background = 'linear-gradient(90deg, #ef4444, #f87171)';
      } else {
        barEl.style.background = 'linear-gradient(90deg, #fb7185, #ffaa90)';
      }
    }
  }

  // Handle MCQ option click [A, B, C, D]
  submitOptionChoice(chosenIndex) {
    if (!this.isAnswering || !this.currentQuestion) return;
    this.isAnswering = false;
    clearInterval(this.questionTimer);

    const q = this.currentQuestion;
    const isCorrect = chosenIndex === q.correctIndex;

    // Highlight chosen and correct options visually
    document.querySelectorAll('.quiz-option-button').forEach((btn, idx) => {
      btn.style.pointerEvents = 'none';
      if (idx === q.correctIndex) {
        btn.classList.add('correct-choice');
      } else if (idx === chosenIndex && !isCorrect) {
        btn.classList.add('wrong-choice');
      }
    });

    this.playAudioFeedback(isCorrect);

    if (isCorrect) {
      this.correctCount++;
      this.streak++;
      const speedBonus = this.timeRemaining * 5;
      const streakBonus = (this.streak - 1) * 20;
      const totalEarned = 60 + speedBonus + streakBonus;
      this.scoreXP += totalEarned;

      if (window.FixLangGame) {
        window.FixLangGame.addXP(totalEarned);
        window.FixLangGame.triggerConfetti();
      }

      this.showCardFeedback(true, `🎯 Outstanding! Correct theoretical concept. +${totalEarned} XP!`);
    } else {
      this.streak = 0;
      this.missedQuestions.push({
        ...q,
        userAnswer: q.options[chosenIndex]
      });

      this.showCardFeedback(false, `❌ Incorrect! Correct answer: "${q.options[q.correctIndex]}".`);
    }

    setTimeout(() => {
      this.nextQuestion();
    }, 1800);
  }

  // Handle code line click
  submitLineChoice(chosenLine) {
    if (!this.isAnswering || !this.currentQuestion) return;
    this.isAnswering = false;
    clearInterval(this.questionTimer);

    const q = this.currentQuestion;
    const isCorrect = chosenLine === q.errorLine;

    this.playAudioFeedback(isCorrect);

    if (isCorrect) {
      this.correctCount++;
      this.streak++;
      const speedBonus = this.timeRemaining * 5;
      const streakBonus = (this.streak - 1) * 20;
      const totalEarned = 50 + speedBonus + streakBonus;
      this.scoreXP += totalEarned;

      if (window.FixLangGame) {
        window.FixLangGame.addXP(totalEarned);
        window.FixLangGame.triggerConfetti();
      }

      this.showCardFeedback(true, `🎯 Bullseye! Line ${chosenLine} has ${q.errorType}. +${totalEarned} XP!`);
    } else {
      this.streak = 0;
      this.missedQuestions.push({
        ...q,
        chosenLine: chosenLine
      });

      this.showCardFeedback(false, `❌ Missed! Line ${q.errorLine} had the error: ${q.errorType}.`);
    }

    setTimeout(() => {
      this.nextQuestion();
    }, 1800);
  }

  handleTimeout() {
    if (!this.isAnswering) return;
    this.isAnswering = false;
    this.streak = 0;
    this.playAudioFeedback(false);

    const q = this.currentQuestion;
    this.missedQuestions.push({
      ...q,
      chosenLine: 'Timeout'
    });

    const targetDesc = q.isMCQ ? `"${q.options[q.correctIndex]}"` : `line ${q.errorLine} (${q.errorType})`;
    this.showCardFeedback(false, `⏰ Time ran out! The correct answer was ${targetDesc}.`);

    setTimeout(() => {
      this.nextQuestion();
    }, 1800);
  }

  showCardFeedback(isSuccess, message) {
    const feedbackEl = document.getElementById('quiz-feedback-strip');
    if (feedbackEl) {
      feedbackEl.className = isSuccess ? 'quiz-feedback-strip success' : 'quiz-feedback-strip error';
      feedbackEl.textContent = message;
      feedbackEl.style.display = 'block';
    }
  }

  renderQuestionView() {
    const content = document.getElementById('quiz-screen-content');
    if (!content || !this.currentQuestion) return;

    const q = this.currentQuestion;

    let bodyHTML = '';

    if (q.isMCQ) {
      // Render 4 interactive MCQ option buttons
      const optionLetters = ['A', 'B', 'C', 'D'];
      const optionsHTML = q.options.map((optText, idx) => `
        <button class="quiz-option-button" onclick="window.quizEngine.submitOptionChoice(${idx})">
          <span class="quiz-option-badge">${optionLetters[idx]}</span>
          <span class="quiz-option-text">${this.escapeHTML(optText)}</span>
        </button>
      `).join('');

      bodyHTML = `
        <div class="quiz-mcq-grid">
          ${optionsHTML}
        </div>
      `;
    } else {
      // Render clickable code lines
      const lines = q.code.split('\n');
      const linesHTML = lines.map((lineText, idx) => {
        const lineNum = idx + 1;
        return `
          <div class="interactive-code-line" onclick="window.quizEngine.submitLineChoice(${lineNum})">
            <span class="code-line-idx">${lineNum}</span>
            <span class="code-line-text">${this.escapeHTML(lineText)}</span>
            <span class="code-line-tag">👈 Click if broken</span>
          </div>
        `;
      }).join('');

      bodyHTML = `
        <div class="quiz-code-surface">
          ${linesHTML}
        </div>
      `;
    }

    content.innerHTML = `
      <div class="quiz-active-card">
        <!-- Top Question Header -->
        <div class="quiz-card-header">
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <span class="cyber-pill cyan">${q.langIcon} ${q.lang}</span>
            <span class="cyber-pill purple">Q ${this.questionIndex} of ${this.totalQuestions}</span>
            <span style="font-size: 12px; color: #fde047;">Streak: <strong>${this.streak}🔥</strong></span>
          </div>
          <div class="quiz-timer-pill">
            <span style="font-size: 11px; text-transform: uppercase; color: #ffaa90;">Timer (${q.difficulty}):</span>
            <span id="quiz-countdown-num" style="font-family: monospace; font-weight: 800; font-size: 16px; color: #fb7185;">${this.timeRemaining}s</span>
          </div>
        </div>

        <!-- Timer progress bar -->
        <div class="quiz-progress-track">
          <div id="quiz-progress-fill" class="quiz-progress-bar"></div>
        </div>

        <!-- Question Prompt -->
        <div class="quiz-prompt-text">
          <div style="font-size: 15px; font-weight: 700; color: #fff; margin-bottom: 6px;">
            <span>🔍</span> ${q.prompt}
          </div>
          <small style="display: block; font-size: 11.5px; color: #ffaa90; font-weight: normal;">
            ${q.isMCQ ? 'Select the single best answer below:' : 'Click the exact error line in the code box:'}
          </small>
        </div>

        <!-- Body Area: Either MCQ Options or Code Lines -->
        ${bodyHTML}

        <!-- Feedback Notification Strip -->
        <div id="quiz-feedback-strip" class="quiz-feedback-strip" style="display: none;"></div>
      </div>
    `;
  }

  // Finish screen with results + Study Lounge
  finishQuiz() {
    if (this.questionTimer) clearInterval(this.questionTimer);

    const accuracy = Math.round((this.correctCount / this.totalQuestions) * 100);
    let title = 'Compiler Apprentice';
    let icon = '🎯';

    if (this.correctCount === 5) {
      title = 'Master of Syntax & Parsing! 👑';
      icon = '🏆';
    } else if (this.correctCount >= 3) {
      title = 'Senior Parsing Specialist ⚡';
      icon = '🚀';
    }

    // Generate Study Lounge lessons based on what was missed
    let studyCardsHTML = '';
    if (this.missedQuestions.length > 0) {
      studyCardsHTML = `
        <div class="study-lounge-box">
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 10px;">
            <span style="font-size: 20px;">📚</span>
            <strong style="color: #ffaa90; font-size: 15px;">Study Lounge: Concepts to Review for Viva Defense</strong>
          </div>
          <p style="font-size: 12px; color: #94a3b8; margin-bottom: 12px;">
            Academic examiners and compiler interviewers focus on these precise theoretical foundations:
          </p>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            ${this.missedQuestions.map(m => `
              <div class="study-card-item">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                  <strong style="color: #fca5a5; font-size: 13px;">⚠️ ${m.langIcon} ${m.errorType} (${m.lang})</strong>
                  <span style="font-size: 10px; color: #cbd5e1; background: rgba(255,255,255,0.08); padding: 2px 6px; border-radius: 4px;">
                    ${m.isMCQ ? 'Theory Question' : `Line ${m.errorLine}`}
                  </span>
                </div>
                <div style="font-size: 12px; color: #e2e8f0; margin-bottom: 6px;">${m.explanation}</div>
                <div style="background: rgba(38, 22, 44, 0.7); padding: 8px 10px; border-radius: 4px; border-left: 3px solid #fb7185; font-size: 11px; color: #ffaa90; line-height: 1.5;">
                  <strong>Viva Master Tip:</strong> ${m.studyTip}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else {
      studyCardsHTML = `
        <div class="study-lounge-box" style="border-color: #22c55e;">
          <div style="font-size: 20px; margin-bottom: 6px;">🌟 Perfect 5 / 5 Score!</div>
          <p style="font-size: 13px; color: #86efac;">
            Incredible! You caught all theoretical nuances and code faults across the exam set. You are fully primed to ace your Compiler Construction viva defense!
          </p>
        </div>
      `;
    }

    const content = document.getElementById('quiz-screen-content');
    if (content) {
      content.innerHTML = `
        <div style="padding: 24px; max-width: 800px; margin: 0 auto;">
          <!-- Trophy & Score Header -->
          <div style="text-align: center; margin-bottom: 20px;">
            <div style="font-size: 56px; line-height: 1; margin-bottom: 8px;">${icon}</div>
            <h2 style="font-size: 22px; color: #f8fafc; font-weight: 800;">${title}</h2>
            <div style="font-size: 13px; color: #94a3b8;">5-Question Timed Challenge Complete</div>
          </div>

          <!-- Stats 3D Grid -->
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px;">
            <div class="stat-pod-3d">
              <span class="pod-label">Total XP Earned</span>
              <span class="pod-val gold">+${this.scoreXP}</span>
            </div>
            <div class="stat-pod-3d">
              <span class="pod-label">Score</span>
              <span class="pod-val green">${this.correctCount} / ${this.totalQuestions}</span>
            </div>
            <div class="stat-pod-3d">
              <span class="pod-label">Accuracy</span>
              <span class="pod-val cyan">${accuracy}%</span>
            </div>
          </div>

          <!-- Study Lounge Section -->
          ${studyCardsHTML}

          <!-- Footer Actions & Language Selectors -->
          <div style="margin-top: 24px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 18px; text-align: center;">
            <div style="font-size: 12px; color: #94a3b8; margin-bottom: 10px;">Select Topic for Next Round:</div>
            <div style="display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; margin-bottom: 16px;">
              <button class="btn-cyber-secondary" onclick="window.quizEngine.startQuiz('all')">🔀 Mix All</button>
              <button class="btn-cyber-secondary" onclick="window.quizEngine.startQuiz('opp')">⚡ OPP Parsing</button>
              <button class="btn-cyber-secondary" onclick="window.quizEngine.startQuiz('python')">🐍 Python</button>
              <button class="btn-cyber-secondary" onclick="window.quizEngine.startQuiz('java')">☕ Java</button>
              <button class="btn-cyber-secondary" onclick="window.quizEngine.startQuiz('cpp')">⚡ C++</button>
            </div>
            <button class="btn-cyber-primary" id="btn-return-ide" onclick="window.quizEngine.closeQuizModal()" style="font-size: 14px; padding: 10px 24px;">
              ← Close & Return to FixLang IDE
            </button>
          </div>
        </div>
      `;
    }

    if (window.FixLangGame && this.correctCount >= 4) {
      window.FixLangGame.awardBadge('speedy_coder');
    }
  }

  closeQuizModal() {
    if (this.questionTimer) clearInterval(this.questionTimer);
    this.isAnswering = false;

    // Navigate cleanly to the editor route
    if (window.appRouter) {
      window.appRouter.navigateTo('editor');
    } else {
      window.location.hash = '#editor';
    }

    // Scroll viewport to top
    const viewport = document.getElementById('main-viewport') || window;
    if (viewport.scrollTo) {
      viewport.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  escapeHTML(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

// Global Quiz Engine Singleton
window.quizEngine = new AdaptiveQuizEngine();
