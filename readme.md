# FixLang: From Error Detection to Error Correction
**Compiler Construction Semester Project — BS-V**  
*An error-correcting mini Python compiler with an interactive game-style interface.*

---

## 1. Quick Start: How to Run
FixLang requires **no installations, no backend server, no npm packages, and no build tools**.

1. Navigate to the project folder:
   ```
   C:\Users\marzi\.gemini\antigravity\scratch\FixLang\
   ```
2. Double-click `index.html` in your favorite web browser (Chrome, Edge, Firefox, Safari).
3. That's it! The compiler runs 100% client-side in vanilla JavaScript, HTML, and CSS.

---

## 2. Product Overview
When standard Python hits a syntax error, it halts immediately with a terse and often confusing message such as `SyntaxError: invalid syntax`. 

**FixLang** goes beyond mere error detection to **active error correction**:
- **Warm Crème / Parchment Theme:** An elegant, high-contrast, reader-friendly palette designed specifically for university presentation and projector visibility.
- **Top Lexical Analyzer Stream:** A dedicated horizontal token strip right under the navbar displaying live token chips as code is compiled.
- **Right-Hand Fixing & Output Hub (Main Screen):**
  - **If code has errors:** Immediately surfaces the diagnosis, friendly reasoning, proposed line repair, and the **✓ Apply Fix** button alongside Python vs FixLang comparison.
  - **If code is correct:** Immediately surfaces the **Program Console Output** and runtime variable table.
- **Pinpoints the exact rule failure** in a visual Parse Tree with a pulsing red node.
- **Panic-Mode Error Recovery**: Discards tokens up to synchronizing points (`NEWLINE`, `DEDENT`, statement keywords) so a single run reports **all errors** instead of stopping at the first.
- **Classic Suggestion Engine**: Recommends human-friendly line repairs with confidence ratings using expected-token sets, Levenshtein edit distance, bracket stacks, and indentation rules.
- **Signature Feature: Step-Through Parser & Side-by-Side Tree Diff**: Step forwards and backwards through grammar execution, apply fixes with one click, and inspect the old and new parse trees side-by-side!
- **Game-Style Experience**: *FixLang Quest* features Fixie the robot mascot, an unlockable 6-level map, XP, star ratings, achievement badges, and 4 play modes (Learn, Bug Hunt, Fix It, Free Play).

---

## 3. Architecture & File Guide (Viva Explanation)

Every file is hand-written, modular, and designed to be explained in under two minutes during an examination viva.

```
FixLang/
├── index.html            # Main web page; hosts UI layout and orchestrates compiler pipeline
├── css/
│   ├── style.css         # UI layout, high-contrast dark theme, projector-friendly typography
│   ├── animations.css    # Pure CSS animations (token pop-in, error pulsing, confetti, Fixie)
│   └── tree.css          # Classic CSS tree with connector lines using nested <ul>/<li>
├── js/
│   ├── lexer.js          # Phase 1: Scans text into tokens; tracks indentation stack (INDENT/DEDENT)
│   ├── suggestions.js    # Classic fix engine: Levenshtein distance, bracket stack, expected tokens
│   ├── parser.js         # Phase 2: Recursive descent parser (1 function per rule) & panic mode
│   ├── semantic.js       # Phase 3: Symbol table, type inference, undeclared variables, scope checks
│   ├── intermediate.js   # Phase 4: Translates AST into linear Three-Address Code (TAC)
│   ├── optimizer.js      # Phase 5: Constant folding (2*3 -> 6) and dead-code elimination
│   ├── codegen.js        # Phase 6: Emits zero-address stack bytecode instructions
│   ├── vm.js             # Tiny stack virtual machine that executes instructions and captures state
│   ├── ui-tree.js        # Renders the CSS parse tree and controls step-through playback
│   ├── ui-phases.js      # Renders views for all 6 compiler phases and the Python vs FixLang card
│   └── game.js           # Game engine: XP, stars, achievement badges, Fixie emotions, 4 game modes
└── examples/             # 9 sample programs demonstrating every feature and error type
    ├── 01_correct_program.py
    ├── 02_assignment_in_condition.py
    ├── 03_missing_colon.py
    ├── 04_misspelled_keyword.py
    ├── 05_unclosed_bracket.py
    ├── 06_bad_indentation.py
    ├── 07_multiple_syntax_errors.py
    ├── 08_semantic_errors.py
    └── 09_optimization.py
```

---

## 4. How the Error Correction Engine Works

FixLang strictly avoids AI, LLMs, and external machine learning libraries. All suggestions are derived from four classic computer science techniques:

1. **Expected-Token Sets (`js/suggestions.js`)**:
   When the recursive descent parser expects a specific token (such as `:` after an `if`/`while` condition or `)` after an argument list) and finds a different token or newline, it compares the expected set and proposes inserting or substituting the missing token.
   *Example*: `if x = 5:` triggers an expected comparison operator (`==`), proposing `if x == 5:`.

2. **Levenshtein Edit Distance (`computeLevenshteinDistance`)**:
   Calculates the minimum single-character edits (insertions, deletions, substitutions) between an unknown identifier and reserved Python keywords or declared symbols in the symbol table.
   *Example*: `whlie x < 3:` matches `while` with edit distance 2, proposing the keyword `while`.
   *Example*: `print(totl)` matches declared variable `total`, proposing `print(total)`.

3. **Bracket Stack (`checkBracketBalance`)**:
   Maintains a LIFO stack recording every opening bracket `(`, `[`, `{` along with its line and column number. Catches unclosed brackets and mismatched pairs before or during parsing.

4. **Indentation Stack (`js/lexer.js`)**:
   Tracks indentation depths (in multiples of 4 spaces). Pushes on indent, pops on dedent, and flags unindented blocks with a clear suggestion to indent by 4 spaces.

---

## 5. Panic-Mode Error Recovery

Standard student parsers stop at the first syntax error. FixLang uses **Panic-Mode Recovery** (`skipToSynchronizingToken` in `js/parser.js`):
1. When an unexpected token is encountered, the current tree node is marked as `status: 'error'`.
2. The parser discards incoming tokens into the node's `skipped` array until it hits a **synchronizing token**:
   - `NEWLINE` leading to a statement
   - `DEDENT` exiting an indented block
   - A keyword starting a new statement: `if`, `while`, `for`, `def`, `return`, `print`
   - `EOF`
3. The parser returns cleanly to the top-level statement loop, allowing subsequent statements to be parsed normally.
4. **Result**: A file with 3 or more syntax errors reports all 3 in one run (see `examples/07_multiple_syntax_errors.py`).

---

## 6. Walkthrough of the 6 Compiler Phases

1. **Lexical Analysis (Phase 1 — Lexer Lagoon)**:
   - Turns source code into tokens: `KEYWORD`, `NAME`, `NUMBER`, `STRING`, `OPERATOR`, `PUNCTUATION`, `INDENT`, `DEDENT`, `NEWLINE`.
   - Visualized as vibrant token chips popping in with staggered CSS delays.

2. **Syntax Analysis (Phase 2 — Parser Peak)**:
   - Evaluates Mini Python grammar rules via recursive descent.
   - Draws a full CSS tree with connector lines.
   - Green cards = valid nodes, Red card = failing rule, Grey with strikethrough = skipped tokens.
   - Features the interactive step-through player and side-by-side tree comparison on "Apply Fix".

3. **Semantic Analysis (Phase 3 — Semantic Swamp)**:
   - Builds a Symbol Table tracking variables, parameters, and functions with inferred types (`number`, `string`, `boolean`, `unknown`).
   - Flags undeclared variables, argument count mismatches, `return` outside a function, and type mismatches (e.g. `"5" + 3` suggesting `int("5") + 3`).

4. **Intermediate Code Generation (Phase 4 — Code Cave)**:
   - Translates AST into Three-Address Code (TAC) with temporary variables (`t1`, `t2`, etc.).
   - Hovering over any TAC instruction highlights the corresponding Python source line in the editor.

5. **Optimization (Phase 5 — Optimizer Observatory)**:
   - **Constant Folding**: Evaluates constant math at compile time (`2 * 3 * 4` becomes `24`).
   - **Dead Code Elimination**: Fades out unreachable statements directly following `return` or `goto`.
   - Side-by-side Before/After comparison.

6. **Code Generation & Virtual Machine (Phase 6 — Machine Castle)**:
   - Translates TAC into stack bytecode instructions (`PUSH`, `LOAD`, `STORE`, `ADD`, `MUL`, `PRINT`, `JUMP_IF_FALSE`, `HALT`).
   - A ~100 line stack VM runs the instructions, renders a growing/shrinking animated tower of stack memory blocks, and prints real output to the console box.

---

## 7. Sample Programs Catalog (`examples/`)

| File | Feature Demonstrated | Expected FixLang Behavior |
|------|----------------------|---------------------------|
| `01_correct_program.py` | Loop, function, print | 0 errors; full tree, TAC, and VM output |
| `02_assign_condition.py` | `if x = 5:` | Diagnoses assignment in condition; suggests `==` |
| `03_missing_colon.py` | `while x < 3` | Flags missing colon; suggests `while x < 3:` |
| `04_misspelled_keyword.py` | `whlie x < 3:` | Edit distance finds `while`; suggests repair |
| `05_unclosed_bracket.py` | `print((1 + 2)` | Bracket stack detects unclosed `(` |
| `06_bad_indentation.py` | Body not indented | Suggests 4-space indentation |
| `07_multiple_syntax_errors.py` | 3 distinct syntax errors | Panic mode recovers; reports all 3 errors in 1 run |
| `08_semantic_errors.py` | Undeclared var & `"5" + 3` | Proposes symbol `total` & `int("5") + 3` |
| `09_optimization.py` | `x = 2 * 3 * 4` + dead code | Folds math into `24`; fades out dead code |

---

## 8. Common Viva Defense Questions & Answers

**Q1: Why did you build FixLang with vanilla HTML/CSS/JS rather than Python/Streamlit?**  
*Answer:* Streamlit and Python UI wrappers cannot render a dynamic CSS parse tree with connector lines, animated step-through replays, or side-by-side tree diffs without slow server round-trips. Vanilla JS runs completely client-side in the browser with instantaneous re-parsing and zero setup overhead.

**Q2: How does your parser avoid getting stuck in an infinite loop during panic mode?**  
*Answer:* In `skipToSynchronizingToken`, the parser discards tokens until a statement boundary or keyword is reached. If the parser is already positioned at a synchronizing token without having made progress, it forcibly consumes at least one token before breaking, guaranteeing forward progress through the token stream.

**Q3: How does FixLang suggest fixes without AI or machine learning?**  
*Answer:* FixLang uses classic deterministic compiler algorithms: expected-token sets generated from LL(1) grammar transitions, Levenshtein edit distance with a threshold of 2 edits, and a LIFO stack for tracking balanced brackets and indentation levels.

**Q4: How does the step-through parser replay work?**  
*Answer:* During syntax analysis, the parser appends snapshot records to an in-memory array (`steps`). The step-through UI player simply steps through this recorded timeline, updating the slider, call stack, and tree view without requiring JavaScript animation loops or modifying the underlying compiler logic.
