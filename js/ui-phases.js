/**
 * FixLang - 3D Multi-Tab Hub & UI Coordination (ui-phases.js)
 * 
 * Features:
 * - 3 Languages Supported: 🐍 Python, ☕ Java, ⚡ C++
 * - 6 Interactive Hub Tabs:
 *     1. 'main': ⚡ Fixes & Output Hub (Console Output when OK, Fix Suggestion Card when Error)
 *     2. 'tree': 🌳 3D Parse Tree with Step-Through Player & Side-by-Side Diff
 *     3. 'cfg':  📜 Context-Free Grammar (CFG) Rule Inspector in BNF
 *     4. 'semantic': 📋 Semantics & Symbol Table
 *     5. 'tac':  ⚙️ Three-Address Code & Optimizer
 *     6. 'vm':   🏰 Stack Virtual Machine & 3D Isometric Stack Tower
 * - 1-Click Code Mutation Fuzzer & Viva Defense Report integration.
 */

window.currentFixLangMode = 'python';

const MULTI_LANG_SAMPLES = {
  python: {
    '01_correct': `# 🐍 Python: Working Program\ndef calculate(n):\n    return n * 2\n\ntotal = 0\nfor i in range(1, 5):\n    total = total + calculate(i)\n    print(total)\n\nprint("Done")\n`,
    '02_div_by_zero': `# 🐍 SemanticError: Division by Zero\nnumber = 100\ndivisor = 0\nresult = number / divisor\nprint(result)\n`,
    '03_undeclared_var': `# 🐍 SemanticError: Undeclared Variable (NameError)\nscore = 95\nprint(scroe)\n`,
    '04_missing_colon': `# 🐍 SyntaxError: Missing Colon\nx = 10\nif x > 5\n    print("x is greater than 5")\n`,
    '05_assign_condition': `# 🐍 SyntaxError: Assignment in Condition\nx = 5\nif x = 5:\n    print("x is 5")\n`,
    '06_unclosed_bracket': `# 🐍 SyntaxError: Unclosed Parenthesis\nprint(10 + (5 * 2)\n`,
    '07_digit_identifier': `# 🐍 LexicalError: Identifier Starting with Digit\n2name = "Ali"\nprint(2name)\n`,
    '08_arity_mismatch': `# 🐍 SemanticError: Function Arity Mismatch\ndef add(a, b):\n    return a + b\nprint(add(5))\n`,
    '09_input_add': `# 🐍 Python: User Input & Calculation\na = int(input("Enter first number: "))\nb = int(input("Enter second number: "))\ntotal = a + b\nprint("Total sum:")\nprint(total)\n`,
    '10_input_semantic_error': `# 🐍 SemanticError: Input String + Number Mismatch\nnum = input("Enter a number: ")\nresult = num + 10\nprint(result)\n`,
    '11_input_syntax_error': `# 🐍 SyntaxError: Missing Parenthesis in int(input())\nx = int(input()\nprint(x)\n`
  }
};

class UIController {
  constructor() {
    this.currentHubTab = 'main'; // 'main', 'tree', 'cfg', 'semantic', 'tac', 'vm'
    this.hasCompiled = false;   // Only true once user clicks "Compile & Run"
    this.compilerData = {
      tokens: [],
      tree: null,
      steps: [],
      symbols: [],
      semanticErrors: [],
      tac: [],
      optimizedTAC: null,
      bytecode: [],
      vmResult: null,
      syntaxErrors: [],
      rawLines: []
    };
    // Permanent Syntax & Semantic Diagnostic Log for Viva Report (Persisted across sessions & fixes)
    try {
      const savedHist = (typeof localStorage !== 'undefined') ? localStorage.getItem('fixlang_viva_history') : null;
      this.diagnosticHistory = savedHist ? JSON.parse(savedHist) : [];
    } catch (e) {
      this.diagnosticHistory = [];
    }
    this.savedOldTree = null;
    this.lastFixedConcept = null;
    this.treeViewMode = 'before'; // 'before', 'after', 'split'
    this.vmStepIndex = 0;
    this.vmIsPlaying = false;
    this.vmPlayTimer = null;
    this.vmSpeed = 450;
  }

  // Switches between target programming languages
  switchLanguage(lang) {
    window.currentFixLangMode = lang;

    // Update language pill active classes
    document.querySelectorAll('.lang-pill').forEach(pill => {
      pill.classList.toggle('active', pill.dataset.lang === lang);
    });

    // Populate dropdown with language-specific samples
    this.populateSampleDropdown(lang);

    // Load first sample of selected language
    const firstKey = Object.keys(MULTI_LANG_SAMPLES[lang])[0];
    window.loadSelectedExample(firstKey);

    if (window.FixLangGame) {
      const names = { python: 'Python', java: 'Java', cpp: 'C++' };
      window.FixLangGame.setFixieMessage(`Switched to ${names[lang]} compiler mode!`, 'bounce');
    }
  }

  populateSampleDropdown(lang) {
    const dropdown = document.getElementById('example-dropdown');
    if (!dropdown || !MULTI_LANG_SAMPLES[lang]) return;

    dropdown.innerHTML = Object.entries(MULTI_LANG_SAMPLES[lang]).map(([key, code]) => {
      const firstLine = code.split('\n')[0].replace(/^[#\/\s]+/, '');
      return `<option value="${key}">${firstLine}</option>`;
    }).join('');
  }

  // Switches between right-side tabs
  switchHubTab(tabId) {
    this.currentHubTab = tabId;

    document.querySelectorAll('.hub-tab-btn').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === tabId);
    });

    this.renderHub();

    const tabMap = { 'main': 1, 'tree': 2, 'semantic': 3, 'tac': 4, 'vm': 6 };
    if (window.FixLangGame && tabMap[tabId]) {
      window.FixLangGame.onPhaseChange(tabMap[tabId]);
    }
  }

  // Renders the horizontal scrolling token stream tape
  renderTopLexerStrip() {
    const container = document.getElementById('top-tokens-container');
    const countEl = document.getElementById('top-token-count');
    const { tokens } = this.compilerData;
    if (!container) return;

    if (countEl) {
      countEl.textContent = `${tokens.length} tokens`;
    }

    if (tokens.length === 0) {
      container.innerHTML = '<span style="font-size: 12px; color: var(--text-muted); font-style: italic;">Token chips pop in here as code is analyzed...</span>';
      return;
    }

    let html = '';
    tokens.forEach((tok, idx) => {
      let typeClass = tok.type.toLowerCase();
      if (tok.value === 'INDENT' || tok.type === 'INDENT') typeClass = 'indent';
      if (tok.value === 'DEDENT' || tok.type === 'DEDENT') typeClass = 'dedent';
      if (tok.type === 'NEWLINE') typeClass = 'newline';
      if (tok.isError) typeClass = 'error-token';

      const delay = Math.min(idx * 0.02, 0.8);
      html += `
        <div class="token-chip ${typeClass}" style="animation-delay: ${delay}s" title="Line ${tok.line}, Col ${tok.column} (${tok.type})">
          <small>${tok.type}</small>
          <span>${this.escapeHTML(tok.raw || tok.value)}</span>
        </div>
      `;
    });

    container.innerHTML = html;
  }

  // Renders active tab content
  renderHub() {
    const container = document.getElementById('hub-content-area');
    if (!container) return;

    switch (this.currentHubTab) {
      case 'main':
        this.renderMainScreen(container);
        break;
      case 'tree':
        this.renderTreeTab(container);
        break;
      case 'semantic':
        this.renderSemanticTab(container);
        break;
      case 'tac':
        this.renderTACTab(container);
        break;
      case 'vm':
        this.renderVMTab(container);
        break;
      default:
        this.renderMainScreen(container);
        break;
    }
  }

  // =========================================================================
  // TAB 1: ⚡ FIXES & OUTPUT HUB (Main Screen)
  // =========================================================================
  renderMainScreen(container) {
    if (!container) return;

    // 0. IDLE STATE: User has not clicked "Compile & Run" yet
    if (!this.hasCompiled) {
      container.innerHTML = `
        <div class="compiler-idle-card">
          <div style="font-size: 44px; margin-bottom: 12px; filter: drop-shadow(0 0 16px rgba(255, 170, 144, 0.6));">⚡</div>
          <h3 style="font-size: 19px; font-weight: 800; margin-bottom: 8px;">
            FixLang Compiler Engine Ready
          </h3>
          <p style="font-size: 13.5px; color: var(--text-muted); max-width: 440px; margin: 0 auto 22px; line-height: 1.6;">
            Source code is loaded in the editor. Click <strong>"▶ Compile & Run"</strong> to trigger lexical scanning, LL(1) parse tree derivation, and intelligent error repair.
          </p>
          <button class="btn-cyber-primary" style="padding: 10px 24px; font-size: 14px;" onclick="window.compileCurrentCode()">
            <span>▶</span> Compile & Run Now
          </button>
        </div>
      `;
      return;
    }

    const { syntaxErrors, semanticErrors, vmResult } = this.compilerData;
    const allErrors = [...syntaxErrors, ...semanticErrors];
    allErrors.sort((a, b) => (a.line || 0) - (b.line || 0));
    const outputLines = vmResult ? vmResult.output : [];
    const memory = vmResult ? vmResult.finalMemory : {};
    const isWaitingInput = vmResult && vmResult.status === 'WAITING_INPUT';
    const currentPrompt = (isWaitingInput && vmResult.prompt) ? vmResult.prompt : '';

    // 1. SUCCESS: Code is 100% valid -> Show Output & Memory
    if (allErrors.length === 0) {
      let memoryBadges = Object.entries(memory).map(([k, v]) => `
        <div class="memory-state-pill">
          <span style="font-weight: bold;" class="mem-var-name">${k}</span>: <span style="font-weight: bold;" class="mem-var-val">${v}</span>
        </div>
      `).join('');

      let postFixHTML = '';
      if (this.lastFixedConcept) {
        postFixHTML = `
          <!-- Post-Fix Educational Concept Mastery Panel -->
          <div class="concept-mastered-card">
            <div class="concept-mastered-header">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 20px;">💡</span>
                <strong style="color: #86efac; font-size: 14px;">Did You Get The Concept? Why That Was An Error:</strong>
              </div>
              <button class="badge-mastered" id="btn-concept-xp" onclick="uiController.claimConceptXP()" style="cursor: pointer; background: rgba(34, 197, 94, 0.25); border: 1px solid #34d399;">
                ✓ Concept Mastered (+50 XP)
              </button>
            </div>
            <div style="font-size: 13.5px; font-weight: 800; margin-bottom: 8px;">
              ${this.escapeHTML(this.lastFixedConcept.title)}
            </div>
            <div class="concept-grid-2col" style="margin-bottom: 10px;">
              <div class="concept-box-mini">
                <h5>🔍 Why It Failed Scanner / Grammar Rules:</h5>
                <p>${this.escapeHTML(this.lastFixedConcept.whyError)}</p>
              </div>
              <div class="concept-box-mini">
                <h5>📚 Formal Compiler Construction Topic:</h5>
                <p>${this.escapeHTML(this.lastFixedConcept.compilerConcept)}</p>
              </div>
            </div>
            <div class="concept-viva-callout">
              <h6>🎯 Viva Defense Examiner Answer:</h6>
              <p>"${this.escapeHTML(this.lastFixedConcept.vivaExplanation)}"</p>
            </div>
          </div>
        `;
      }

      container.innerHTML = `
        <!-- Post-Fix Concept Box (If fix was applied) -->
        ${postFixHTML}

        <!-- Success Banner -->
        <div class="callout-banner callout-success-banner">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 24px;">✅</span>
            <div>
              <strong class="callout-title">Program Compiled & Validated Successfully!</strong>
              <div class="callout-sub">All language grammar rules and semantic scopes satisfied.</div>
            </div>
          </div>
          <span class="confidence-badge confidence-high">${isWaitingInput ? '⌨️ Waiting Terminal Input' : 'Virtual Machine Ready'}</span>
        </div>

        <!-- 3D Terminal Console Output Box -->
        <div style="margin-bottom: 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="font-size: 13px; font-weight: 800; color: #22c55e;">📟 Program Console Output:</span>
            <small style="color: var(--text-muted); font-size: 11px;">Standard I/O stream (Live Interactive Terminal)</small>
          </div>
          <div class="terminal-console-3d" id="terminal-console-box">
            ${outputLines.length > 0
              ? outputLines.map(l => `<div class="terminal-line-item">&gt; ${this.escapeHTML(l)}</div>`).join('')
              : (isWaitingInput ? '' : '<div style="color: #64748b;">&gt; (Program compiled successfully; no print statements executed)</div>')}
            ${isWaitingInput ? `
              <div class="terminal-input-active-row">
                <span class="terminal-prompt-label">&gt; ${this.escapeHTML(currentPrompt || 'input()')}:</span>
                <input type="text" id="terminal-stdin-input" class="terminal-stdin-field" placeholder="Enter input here..." autofocus onkeydown="if(event.key==='Enter') uiController.submitConsoleInput(this.value)">
                <button class="terminal-stdin-submit-btn" onclick="uiController.submitConsoleInput(document.getElementById('terminal-stdin-input').value)">⏎ Enter</button>
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Final Variable Environment -->
        <div class="compiler-box-card" style="margin-bottom: 16px;">
          <span style="font-size: 11.5px; font-weight: 800; text-transform: uppercase; color: var(--text-muted); display: block; margin-bottom: 10px;">
            Final Variable Memory State:
          </span>
          <div style="display: flex; flex-wrap: wrap; gap: 8px;">
            ${memoryBadges || '<span style="font-size: 12px; color: var(--text-muted);">No runtime variables defined</span>'}
          </div>
        </div>
          <div style="display: flex; flex-wrap: wrap; gap: 8px;">
            ${memoryBadges || '<span style="font-size: 12px; color: var(--text-muted);">No runtime variables defined</span>'}
          </div>
        </div>

        <!-- Compiler Comparison Card -->
        <div class="comparison-card-3d">
          <div class="comparison-header">
            <span>Compiler Output Verification</span>
            <small>Viva Demonstration Feature</small>
          </div>
          <div class="comparison-grid">
            <div class="compare-box python">
              <h4>Default Compiler Output</h4>
              <p style="color: #86efac;">Program compiled successfully without errors!</p>
            </div>
            <div class="compare-box fixlang">
              <h4>FixLang Intelligent Validator</h4>
              <p style="color: #38bdf8;">All grammar productions, tokens, and type checks validated.</p>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // 2. ERROR STATE: Code has errors -> Show Line-wise Errors with Clear Correct Answers & DIY Guidance
    const errorCardsHTML = allErrors.map((err, idx) => {
      const isSemantic = err.phase === 'semantic' || (err.title && err.title.includes('Semantic')) || (err.title && err.title.includes('ZeroDivision')) || (err.title && err.title.includes('NameError')) || (err.title && err.title.includes('TypeError'));
      const isLexical = err.phase === 'lexical' || err.rule === 'lexer' || (err.title && err.title.includes('Lexical')) || (err.title && err.title.includes('Invalid Identifier'));

      let phaseBadge = '';
      let borderStyle = '';
      if (isSemantic) {
        phaseBadge = '<span class="confidence-badge badge-phase-semantic">📋 SEMANTIC ERROR</span>';
        borderStyle = 'border-left: 4px solid #c084fc;';
      } else if (isLexical) {
        phaseBadge = '<span class="confidence-badge badge-phase-lexical">✂️ LEXICAL SCANNER ERROR</span>';
        borderStyle = 'border-left: 4px solid #38bdf8;';
      } else {
        phaseBadge = '<span class="confidence-badge badge-phase-syntax">🌳 SYNTAX ERROR</span>';
        borderStyle = 'border-left: 4px solid #fb7185;';
      }

      return `
      <div class="error-card-3d" style="margin-bottom: 16px; ${borderStyle}">
        <div class="error-card-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <span class="error-title-text" style="font-size: 14.5px; font-weight: 800;">
            📍 Line ${err.line}: <span class="err-title-name">${this.escapeHTML(err.title)}</span>
          </span>
          <div style="display: flex; gap: 8px; align-items: center;">
            ${phaseBadge}
            <span class="confidence-badge confidence-high">
              ${err.confidence || 'HIGH'} CONFIDENCE
            </span>
          </div>
        </div>

        <div class="error-reason-text" style="font-size: 13px; margin-bottom: 12px; line-height: 1.5;">
          ${this.escapeHTML(err.message)}
        </div>

        <!-- 2-Column Code Diff: Broken Code vs Correct Answer -->
        <div class="error-diff-grid">
          <div>
            <span class="diff-label-broken">❌ Your Code (Line ${err.line}):</span>
            <code class="diff-code-broken">${this.escapeHTML(err.originalLine || '')}</code>
          </div>
          <div>
            <span class="diff-label-correct">✅ Correct Answer:</span>
            <code class="diff-code-correct">${this.escapeHTML(err.suggestedLine || '')}</code>
          </div>
        </div>

        <!-- DIY Manual Fix & 1-Click Action Bar -->
        <div class="diy-bar-box">
          <div style="font-size: 12px; flex: 1; min-width: 240px;">
            <strong class="diy-label-tag">🛠️ DIY Fix:</strong>
            <span class="diy-text-desc">${this.escapeHTML(err.manualFix || (err.suggestedLine ? `Change line to: ${err.suggestedLine.trim()}` : err.message))}</span>
          </div>
          <button class="btn-apply-fix-3d" onclick="uiController.applyFix(${err.line}, '${encodeURIComponent(err.suggestedLine)}')">
            ✓ Apply Fix
          </button>
        </div>
      </div>
    `;
    }).join('');

    const firstErr = allErrors[0];

    // Compute realistic standard Python compiler output based on error category
    let stdCompilerOutput = `SyntaxError: invalid syntax (line ${firstErr.line})`;
    const isFirstSemantic = firstErr.phase === 'semantic' || (firstErr.title && firstErr.title.includes('Semantic')) || (firstErr.title && firstErr.title.includes('ZeroDivision')) || (firstErr.title && firstErr.title.includes('NameError')) || (firstErr.title && firstErr.title.includes('TypeError'));
    const isFirstLexical = firstErr.phase === 'lexical' || firstErr.rule === 'lexer' || (firstErr.title && firstErr.title.includes('Lexical')) || (firstErr.title && firstErr.title.includes('Invalid Identifier'));

    if (isFirstSemantic) {
      if (firstErr.title.includes('ZeroDivision') || firstErr.message.includes('ZeroDivisionError')) {
        stdCompilerOutput = `ZeroDivisionError: division by zero (line ${firstErr.line})`;
      } else if (firstErr.title.includes('NameError') || firstErr.message.includes('NameError')) {
        const nameMatch = firstErr.message.match(/'([^']+)'/);
        const missingName = nameMatch ? nameMatch[1] : 'identifier';
        stdCompilerOutput = `NameError: name '${missingName}' is not defined (line ${firstErr.line})`;
      } else if (firstErr.title.includes('TypeError') || firstErr.message.includes('TypeError')) {
        stdCompilerOutput = `${firstErr.message.split('.')[0]} (line ${firstErr.line})`;
      } else {
        stdCompilerOutput = `SemanticError: ${firstErr.message} (line ${firstErr.line})`;
      }
    } else if (isFirstLexical) {
      if (firstErr.title.includes('Invalid Identifier') || firstErr.message.includes('invalid decimal literal')) {
        stdCompilerOutput = `SyntaxError: invalid decimal literal (line ${firstErr.line})`;
      } else if (firstErr.message.includes('Unclosed string')) {
        stdCompilerOutput = `SyntaxError: unterminated string literal (line ${firstErr.line})`;
      } else {
        stdCompilerOutput = `SyntaxError: invalid syntax '${firstErr.originalLine || ''}' (line ${firstErr.line})`;
      }
    }

    container.innerHTML = `
      <!-- Error Section Header -->
      <div style="margin-bottom: 14px; display: flex; align-items: center; justify-content: space-between;">
        <span style="font-size: 14px; font-weight: 800; color: #fca5a5;">
          ⚠️ FixLang Error Diagnosis (${allErrors.length} Issue${allErrors.length > 1 ? 's' : ''} Detected)
        </span>
        <button class="btn-cyber-secondary" style="font-size: 12px; padding: 4px 10px;" onclick="uiController.switchHubTab('tree')">
          🌳 Inspect in Parse Tree
        </button>
      </div>

      <!-- Fixing Cards List -->
      ${errorCardsHTML}

      <!-- Compiler Comparison Card -->
      <div class="comparison-card-3d">
        <div class="comparison-header">
          <span>Compiler Comparison</span>
          <small>Viva Demonstration Feature</small>
        </div>
        <div class="comparison-grid">
          <div class="compare-box python">
            <h4>Standard Compiler Output</h4>
            <p style="color: #fca5a5;">${this.escapeHTML(stdCompilerOutput)}</p>
          </div>
          <div class="compare-box fixlang">
            <h4>FixLang Intelligent Fix</h4>
            <p style="color: #38bdf8;">
              <strong>${this.escapeHTML(firstErr.title)}:</strong> ${this.escapeHTML(firstErr.message)}<br>
              <span style="color: #86efac;">Repaired Line: <code>${this.escapeHTML(firstErr.suggestedLine)}</code></span>
            </p>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // TAB 2: 🌳 3D PARSE TREE TAB (Embedded Hub View)
  // =========================================================================
  renderTreeTab(container) {
    this.renderBeforeTreeScreen(container);
  }

  // =========================================================================
  // DEDICATED SCREEN 1: 🌳 PARSE TREE (BEFORE FIX / ERRONEOUS AST)
  // =========================================================================
  renderBeforeTreeScreen(container) {
    if (!container) return;
    const { syntaxErrors } = this.compilerData;
    const beforeTree = this.savedOldTree || this.compilerData.tree;
    const hasError = syntaxErrors && syntaxErrors.length > 0;

    container.innerHTML = `
      <div class="tree-screen-wrapper">
        <!-- Top Screen Switcher & Zoom Toolbar -->
        <div class="tree-view-toolbar">
          <div class="tree-toolbar-group">
            <button class="btn-cyber-primary" style="font-size: 12px; padding: 6px 14px; background: rgba(251, 113, 133, 0.35); border-color: var(--peach-primary); color: #fff;" onclick="appRouter.navigateTo('parser')">
              ❌ Screen 1: Before Fix AST ${hasError ? '(With Error)' : ''}
            </button>
            <button class="btn-cyber-secondary" style="font-size: 12px; padding: 6px 14px;" onclick="appRouter.navigateTo('tree-after')">
              ✅ Screen 2: After Fix AST ➔
            </button>
            <button class="btn-cyber-secondary" style="font-size: 12px; padding: 6px 14px;" onclick="uiController.renderDualTreeScreen(container)">
              🪟 Side-by-Side Dual View
            </button>
          </div>

          <div class="tree-toolbar-group">
            <button class="tree-zoom-btn" onclick="treeVisualizer.zoomIn('tree-before-container')" title="Zoom In">🔍 +</button>
            <button class="tree-zoom-btn" onclick="treeVisualizer.zoomOut('tree-before-container')" title="Zoom Out">🔍 -</button>
            <button class="tree-zoom-btn" onclick="treeVisualizer.resetZoom('tree-before-container')" title="Reset Zoom to 100%">🔄 100%</button>
            <button class="tree-zoom-btn" onclick="treeVisualizer.fitToScreen('tree-before-container')" title="Fit Tree to Viewport & Auto-Center">📐 Fit Screen</button>
            <span id="tree-before-container-zoom-val" style="font-size: 11px; font-family: var(--font-mono); color: #ffaa90; min-width: 38px;">100%</span>
            <button class="btn-cyber-primary" style="font-size: 12px; padding: 6px 14px;" onclick="treeVisualizer.triggerBloom('tree-before-container')">
              🌸 Bloom Animation
            </button>
          </div>
        </div>

        <div style="font-size: 11.5px; color: var(--text-muted); margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
          <span>🖐️ <strong>Interactive Controls:</strong> Click & drag to pan/move tree freely &bull; Mouse wheel to zoom &bull; Click any node for grammar rule inspection &bull; Use step controls below for derivation</span>
        </div>

        ${hasError ? `
          <!-- Error Diagnostics Callout -->
          <div class="callout-banner callout-error-banner">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 22px;">⚠️</span>
              <div>
                <strong class="callout-title">LL(1) Lookahead Error Node Present in Tree</strong>
                <div class="callout-sub">Red pulsing node highlights where recursive descent parsing failed. Panic mode discarded skipped tokens.</div>
              </div>
            </div>
            <button class="btn-cyber-secondary" style="border-color: #f43f5e; color: #fecdd3; font-size: 11.5px; padding: 5px 12px;" onclick="uiController.scrollToErrorNode()">
              🎯 Focus Error Node
            </button>
          </div>
        ` : ''}

        <!-- Step-Through Parser Controls -->
        <div class="step-controls-bar">
          <button class="step-btn" id="btn-step-prev" onclick="treeVisualizer.stepBackward()">⏮ Step</button>
          <button class="step-btn" id="btn-step-play" onclick="treeVisualizer.isPlaying ? treeVisualizer.pause() : treeVisualizer.play()">▶ Play</button>
          <button class="step-btn" id="btn-step-next" onclick="treeVisualizer.stepForward()">Step ⏭</button>
          <input type="range" class="step-slider" id="step-slider" min="0" max="100" value="0" oninput="treeVisualizer.jumpToStep(parseInt(this.value, 10))">
          <span class="step-counter" id="step-counter">Step 0 / 0</span>
        </div>

        <!-- Step-Through Dashboard Panels -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
          <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid var(--border-glass); border-radius: 10px; padding: 10px 14px;">
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 800; margin-bottom: 6px;">Parser Call Stack</div>
            <div class="call-stack-list" id="step-call-stack">
              <span style="font-size: 12px; color: var(--text-muted);">program</span>
            </div>
          </div>
          <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid var(--border-glass); border-radius: 10px; padding: 10px 14px;">
            <div style="font-size: 11px; text-transform: uppercase; color: var(--text-muted); font-weight: 800; margin-bottom: 6px;">Current Token</div>
            <div id="step-token-info" style="font-size: 12px;">
              Ready to parse.
            </div>
          </div>
        </div>

        <!-- Full-Viewport Parse Tree -->
        <div class="tree-viewport full-viewport" id="tree-before-container">
          <!-- Rendered by TreeVisualizer -->
        </div>
      </div>
    `;

    const treeEl = document.getElementById('tree-before-container');
    window.treeVisualizer.renderTree(beforeTree, treeEl);
    window.treeVisualizer.initStepPlayer(this.compilerData.steps, this.compilerData.tokens);
  }

  // =========================================================================
  // DEDICATED SCREEN 2: 🌿 PARSE TREE (AFTER FIX / REPAIRED CANONICAL AST)
  // =========================================================================
  renderAfterTreeScreen(container) {
    if (!container) return;
    const { syntaxErrors } = this.compilerData;
    const textarea = document.getElementById('code-editor');
    const sourceCode = textarea ? textarea.value : '';

    let afterTree = null;
    let isSpeculative = false;

    if (this.savedOldTree) {
      afterTree = this.compilerData.tree;
    } else if (syntaxErrors && syntaxErrors.length > 0) {
      afterTree = window.treeVisualizer.generateSpeculativeRepairedTree(sourceCode, syntaxErrors);
      isSpeculative = true;
    } else {
      afterTree = this.compilerData.tree;
    }

    container.innerHTML = `
      <div class="tree-screen-wrapper">
        <!-- Top Screen Switcher & Zoom Toolbar -->
        <div class="tree-view-toolbar">
          <div class="tree-toolbar-group">
            <button class="btn-cyber-secondary" style="font-size: 12px; padding: 6px 14px;" onclick="appRouter.navigateTo('parser')">
              ⬅ Screen 1: Before Fix AST
            </button>
            <button class="btn-cyber-primary" style="font-size: 12px; padding: 6px 14px; background: rgba(52, 211, 153, 0.25); border-color: #34d399; color: #86efac;" onclick="appRouter.navigateTo('tree-after')">
              ✅ Screen 2: After Fix AST (Active)
            </button>
            <button class="btn-cyber-secondary" style="font-size: 12px; padding: 6px 14px;" onclick="uiController.renderDualTreeScreen(container)">
              🪟 Side-by-Side Dual View
            </button>
          </div>

          <div class="tree-toolbar-group">
            <button class="tree-zoom-btn" onclick="treeVisualizer.zoomIn('tree-after-container')" title="Zoom In">🔍 +</button>
            <button class="tree-zoom-btn" onclick="treeVisualizer.zoomOut('tree-after-container')" title="Zoom Out">🔍 -</button>
            <button class="tree-zoom-btn" onclick="treeVisualizer.resetZoom('tree-after-container')" title="Reset Zoom to 100%">🔄 100%</button>
            <button class="tree-zoom-btn" onclick="treeVisualizer.fitToScreen('tree-after-container')" title="Fit Tree to Viewport & Auto-Center">📐 Fit Screen</button>
            <span id="tree-after-container-zoom-val" style="font-size: 11px; font-family: var(--font-mono); color: #86efac; min-width: 38px;">100%</span>
            <button class="btn-cyber-primary" style="font-size: 12px; padding: 6px 14px; background: rgba(52, 211, 153, 0.25); border-color: #34d399; color: #86efac;" onclick="treeVisualizer.triggerBloom('tree-after-container')">
              🌸 Bloom Animation
            </button>
          </div>
        </div>

        <div style="font-size: 11.5px; color: var(--text-muted); margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
          <span>🖐️ <strong>Interactive Controls:</strong> Click & drag to pan/move tree freely &bull; Mouse wheel to zoom &bull; Click any node for grammar rule inspection</span>
        </div>

        <!-- Repaired Derivation Status Banner -->
        <div class="callout-banner callout-success-banner">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 22px;">🌿</span>
            <div>
              <strong class="callout-title">
                ${isSpeculative ? 'Speculative Repaired AST (Previewing Proposed Fix)' : 'Canonical Repaired AST (Grammar Invariants Satisfied)'}
              </strong>
              <div class="callout-sub">
                ${isSpeculative ? 'FixLang simulated the algorithmic repair in memory. The highlighted node represents the repaired statement.' : 'All panic-mode error nodes eliminated. Full syntax tree conforms to formal CFG BNF specifications.'}
              </div>
            </div>
          </div>
          <span class="confidence-badge confidence-high">
            ${isSpeculative ? 'Algorithmic Preview' : 'Fully Validated AST'}
          </span>
        </div>

        <!-- Full-Viewport Parse Tree -->
        <div class="tree-viewport full-viewport" id="tree-after-container">
          <!-- Rendered by TreeVisualizer -->
        </div>

        <!-- Grammar Transformation Summary Card -->
        <div style="background: rgba(19, 8, 22, 0.85); border: 1px solid var(--border-glass); border-radius: 12px; padding: 16px 20px;">
          <h4 style="font-size: 13px; font-weight: 800; color: #ffaa90; margin-bottom: 6px;">
            🎓 Derivation Tree Grammar Transformation
          </h4>
          <p style="font-size: 12.5px; color: var(--text-muted); line-height: 1.6; margin: 0;">
            In the <strong>Before Fix Tree (Screen 1)</strong>, an unexpected token forced the predictive parser to initiate panic-mode token discarding. In this <strong>After Fix Tree (Screen 2)</strong>, the syntactic repair satisfies the FIRST/FOLLOW set lookahead, enabling recursive descent rules to cleanly expand into valid child subtrees.
          </p>
        </div>
      </div>
    `;

    const treeEl = document.getElementById('tree-after-container');
    window.treeVisualizer.renderTree(afterTree, treeEl, true);
  }

  // Dual View Side-by-Side Screen
  renderDualTreeScreen(container) {
    if (!container) return;
    const { syntaxErrors } = this.compilerData;
    const textarea = document.getElementById('code-editor');
    const sourceCode = textarea ? textarea.value : '';

    const beforeTree = this.savedOldTree || this.compilerData.tree;
    let afterTree = null;

    if (this.savedOldTree) {
      afterTree = this.compilerData.tree;
    } else if (syntaxErrors && syntaxErrors.length > 0) {
      afterTree = window.treeVisualizer.generateSpeculativeRepairedTree(sourceCode, syntaxErrors);
    } else {
      afterTree = this.compilerData.tree;
    }

    container.innerHTML = `
      <div class="tree-screen-wrapper">
        <div class="tree-view-toolbar">
          <div class="tree-toolbar-group">
            <button class="btn-cyber-secondary" style="font-size: 12px; padding: 6px 14px;" onclick="appRouter.navigateTo('parser')">
              ❌ Screen 1: Before Fix AST
            </button>
            <button class="btn-cyber-secondary" style="font-size: 12px; padding: 6px 14px;" onclick="appRouter.navigateTo('tree-after')">
              ✅ Screen 2: After Fix AST
            </button>
            <button class="btn-cyber-primary" style="font-size: 12px; padding: 6px 14px; background: rgba(251, 113, 133, 0.35); border-color: var(--peach-primary); color: #fff;">
              🪟 Side-by-Side Dual View (Active)
            </button>
          </div>
          <div class="tree-toolbar-group">
            <button class="btn-cyber-primary" style="font-size: 12px; padding: 6px 14px;" onclick="treeVisualizer.triggerBloom('dual-tree-viewport')">
              🌸 Bloom Both Trees
            </button>
          </div>
        </div>

        <div id="dual-tree-viewport">
          <!-- Rendered by side-by-side -->
        </div>
      </div>
    `;

    const dualEl = document.getElementById('dual-tree-viewport');
    window.treeVisualizer.renderSideBySideTrees(beforeTree, afterTree, dualEl);
  }

  // =========================================================================
  // TAB 3: 📜 CONTEXT-FREE GRAMMAR (CFG) INSPECTOR TAB
  // =========================================================================
  renderCFGTab(container) {
    const grammar = (typeof window !== 'undefined' && window.CFG_BNF_GRAMMAR) ? window.CFG_BNF_GRAMMAR : ((typeof CFG_BNF_GRAMMAR !== 'undefined') ? CFG_BNF_GRAMMAR : {});
    const rules = Object.entries(grammar);
    let rulesHTML = rules.map(([name, info]) => `
      <div class="compiler-box-card" style="margin-bottom: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <strong style="color: var(--peach-primary); font-size: 13.5px;">${name}</strong>
          <span style="font-size: 11px; color: var(--text-muted);">FIRST: { ${info.first.join(', ')} }</span>
        </div>
        <div class="diff-code-broken" style="padding: 8px 12px; border-radius: 6px; font-family: var(--font-mono); font-size: 12.5px; margin-bottom: 6px;">
          ${this.escapeHTML(info.bnf)}
        </div>
        <div style="font-size: 12px; color: var(--text-muted);">${info.desc}</div>
      </div>
    `).join('');

    container.innerHTML = `
      <div style="margin-bottom: 12px;">
        <h3 style="font-size: 15px; font-weight: 800; color: #ffffff; margin-bottom: 4px;">Context-Free Grammar (CFG) Production Rules</h3>
        <p style="font-size: 12.5px; color: var(--text-muted);">
          The recursive descent parser executes one function per production rule in Backus-Naur Form (BNF):
        </p>
      </div>
      <div>${rulesHTML}</div>
    `;
  }

  // =========================================================================
  // TAB 4: 📋 SEMANTICS TAB
  // =========================================================================
  renderSemanticTab(container) {
    if (!container) return;

    // Ensure compilation has run so compilerData is available
    if (!this.hasCompiled || !this.compilerData || !this.compilerData.symbols) {
      if (typeof window.compileCurrentCode === 'function') {
        window.compileCurrentCode();
      }
    }

    const { symbols = [], semanticErrors = [] } = this.compilerData || {};

    let bannerHTML = '';
    let errorsHTML = '';

    if (semanticErrors.length === 0) {
      bannerHTML = `
        <div class="callout-banner callout-success-banner" style="padding: 16px 20px;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <span style="font-size: 26px;">✅</span>
            <div>
              <strong class="callout-title" style="font-size: 15px;">Semantic Analysis Passed: 0 Violations Detected!</strong>
              <div class="callout-sub" style="font-size: 12.5px;">
                All variables are declared in accessible scope, types are compatible, and arithmetic operations are mathematically safe.
              </div>
            </div>
          </div>
          <span class="confidence-badge confidence-high">
            All Scopes Valid
          </span>
        </div>
      `;
    } else {
      bannerHTML = `
        <div class="callout-banner callout-warning-banner" style="padding: 16px 20px;">
          <div style="display: flex; align-items: center; gap: 12px;">
            <span style="font-size: 26px;">⚠️</span>
            <div>
              <strong class="callout-title" style="font-size: 15px;">Semantic Analysis Violations Detected (${semanticErrors.length} Issue${semanticErrors.length > 1 ? 's' : ''})</strong>
              <div class="callout-sub" style="font-size: 12.5px;">
                Static type inference and scoping checks detected semantic violations that prevent safe runtime execution.
              </div>
            </div>
          </div>
          <span class="confidence-badge" style="background: rgba(239, 68, 68, 0.2); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.4);">
            Execution Blocked
          </span>
        </div>
      `;

      errorsHTML = semanticErrors.map(err => `
        <div class="error-card-3d" style="margin-bottom: 16px; border-left: 4px solid #c084fc;">
          <div class="error-card-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <span class="error-title-text" style="font-size: 14.5px; font-weight: 800;">
              📍 Line ${err.line}: <span class="err-title-name">${this.escapeHTML(err.title)}</span>
            </span>
            <div style="display: flex; gap: 8px; align-items: center;">
              <span class="confidence-badge badge-phase-semantic">
                📋 SEMANTIC ERROR
              </span>
              <span class="confidence-badge confidence-high">HIGH CONFIDENCE</span>
            </div>
          </div>

          <div class="error-reason-text" style="font-size: 13px; margin-bottom: 12px; line-height: 1.5;">
            ${this.escapeHTML(err.message)}
          </div>

          <!-- 2-Column Code Diff: Broken Code vs Correct Answer -->
          <div class="error-diff-grid">
            <div>
              <span class="diff-label-broken">❌ Semantic Violation (Line ${err.line}):</span>
              <code class="diff-code-broken">${this.escapeHTML(err.originalLine || '')}</code>
            </div>
            <div>
              <span class="diff-label-correct">✅ Valid Semantic Fix:</span>
              <code class="diff-code-correct">${this.escapeHTML(err.suggestedLine || '')}</code>
            </div>
          </div>

          <!-- DIY Manual Fix & 1-Click Action Bar -->
          <div class="diy-bar-box">
            <div style="font-size: 12px; flex: 1; min-width: 240px;">
              <strong style="color: #c084fc;">🛠️ DIY Semantic Fix:</strong>
              <span class="diy-text-desc">${this.escapeHTML(err.manualFix || (err.suggestedLine ? `Change line to: ${err.suggestedLine.trim()}` : err.message))}</span>
            </div>
            <button class="btn-apply-fix-3d" onclick="uiController.applyFix(${err.line}, '${encodeURIComponent(err.suggestedLine)}')">
              ✓ Apply Fix
            </button>
          </div>
        </div>
      `).join('');
    }

    let symbolsTableHTML = `
      <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
        <thead>
          <tr style="border-bottom: 1px solid var(--border-glass); color: var(--text-muted);">
            <th style="padding: 10px;">Identifier</th>
            <th style="padding: 10px;">Kind</th>
            <th style="padding: 10px;">Inferred Type</th>
            <th style="padding: 10px;">Constant Value</th>
            <th style="padding: 10px;">Declared Line</th>
          </tr>
        </thead>
        <tbody>
    `;

    if (symbols.length === 0) {
      symbolsTableHTML += `<tr><td colspan="5" style="padding: 16px; text-align: center; color: var(--text-muted);">No user symbols registered yet.</td></tr>`;
    } else {
      symbols.forEach(sym => {
        const constDisplay = (sym.constValue !== null && sym.constValue !== undefined)
          ? `<code style="color: #fde047;">${this.escapeHTML(String(sym.constValue))}</code>`
          : '<span style="color: #64748b;">(dynamic)</span>';

        symbolsTableHTML += `
          <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.04);">
            <td style="padding: 10px; font-family: var(--font-mono); color: #38bdf8;"><strong>${this.escapeHTML(sym.name)}</strong></td>
            <td style="padding: 10px; text-transform: capitalize;">${this.escapeHTML(sym.kind)}</td>
            <td style="padding: 10px;"><span class="confidence-badge confidence-high">${this.escapeHTML(sym.type)}</span></td>
            <td style="padding: 10px; font-family: var(--font-mono);">${constDisplay}</td>
            <td style="padding: 10px; font-family: var(--font-mono);">Line ${sym.line}</td>
          </tr>
        `;
      });
    }

    symbolsTableHTML += `</tbody></table>`;

    container.innerHTML = `
      ${bannerHTML}
      ${errorsHTML}
      <div class="compiler-box-card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h4 style="font-size: 14px; color: #38bdf8; font-weight: 800; margin: 0;">Symbol Table & Scope Resolution (Aho-Ullman Ch. 7)</h4>
          <span style="font-size: 11.5px; color: #94a3b8;">Hierarchical Scopes: Global & Functions</span>
        </div>
        ${symbolsTableHTML}
      </div>
    `;
  }

  // =========================================================================
  // TAB 5: ⚙️ TAC & OPTIMIZER TAB
  // =========================================================================
  renderTACTab(container) {
    const { tac, optimizedTAC } = this.compilerData;

    let tacHTML = tac.map(inst => `
      <div style="padding: 5px 10px; border-radius: 4px; transition: background 0.2s; cursor: pointer;"
           onmouseenter="uiController.highlightSourceLine(${inst.sourceLine})"
           onmouseleave="uiController.clearSourceHighlight()">
        <span style="color: #64748b; margin-right: 12px; user-select: none;">${String(inst.index).padStart(2, '0')}:</span>
        <span style="color: #38bdf8;">${this.escapeHTML(inst.text)}</span>
        <span style="float: right; color: #475569; font-size: 11px;">Line ${inst.sourceLine}</span>
      </div>
    `).join('');

    let beforeOpt = '';
    let afterOpt = '';

    if (optimizedTAC) {
      beforeOpt = optimizedTAC.before.map(inst => `
        <div style="padding: 4px; font-family: var(--font-mono); font-size: 12px; color: #cbd5e1;">
          <span style="color: #64748b;">${inst.index}:</span> ${this.escapeHTML(inst.text)}
        </div>
      `).join('');

      afterOpt = optimizedTAC.after.map(inst => {
        const isDead = inst.isDead;
        const isFolded = inst.isFolded;
        const color = isDead ? '#64748b' : (isFolded ? '#86efac' : '#38bdf8');

        return `
          <div style="padding: 4px; font-family: var(--font-mono); font-size: 12px; color: ${color}; ${isDead ? 'text-decoration: line-through; opacity: 0.5;' : ''}">
            <span style="color: #64748b;">${inst.index}:</span> ${this.escapeHTML(inst.text)}
            ${isFolded ? '<span class="confidence-badge confidence-high" style="margin-left: 6px;">Folded</span>' : ''}
            ${isDead ? '<span class="confidence-badge" style="background: rgba(239, 68, 68, 0.2); color: #fca5a5; margin-left: 6px;">Dead Code</span>' : ''}
          </div>
        `;
      }).join('');
    }

    container.innerHTML = `
      <div class="compiler-box-card" style="margin-bottom: 16px;">
        <h4 style="font-size: 13.5px; color: #38bdf8; margin-bottom: 8px;">Three-Address Code (TAC) Representation</h4>
        <div style="font-family: var(--font-mono); font-size: 12.5px; max-height: 180px; overflow-y: auto;">
          ${tacHTML || '<div style="color: var(--text-muted);">No TAC generated</div>'}
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
        <div class="compiler-box-card">
          <h4 style="font-size: 12px; color: var(--text-muted); margin-bottom: 8px;">Before Optimization</h4>
          <div style="max-height: 180px; overflow-y: auto;">${beforeOpt}</div>
        </div>
        <div class="compiler-box-card">
          <h4 style="font-size: 12px; color: #22c55e; margin-bottom: 8px;">After Constant Folding & Dead Code</h4>
          <div style="max-height: 180px; overflow-y: auto;">${afterOpt}</div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // TAB 6: 🏰 STACK VIRTUAL MACHINE TAB & ANIMATED STEP PLAYER
  // =========================================================================
  renderVMTab(container) {
    if (!container) return;
    const { bytecode, vmResult } = this.compilerData;
    const snapshots = (vmResult && vmResult.snapshots) ? vmResult.snapshots : [];

    if (snapshots.length === 0) {
      container.innerHTML = `
        <div class="compiler-idle-card" style="padding: 48px 24px;">
          <div style="font-size: 40px; margin-bottom: 12px;">🏰</div>
          <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 8px;">Stack Virtual Machine Idle</h3>
          <p style="font-size: 13px; color: var(--text-muted); max-width: 440px; margin: 0 auto 16px;">
            Compile valid source code to generate zero-address bytecode instructions and inspect the animated evaluation stack tower.
          </p>
        </div>
      `;
      return;
    }

    if (this.vmStepIndex < 0 || this.vmStepIndex >= snapshots.length) {
      this.vmStepIndex = 0;
    }

    container.innerHTML = `
      <!-- Animated VM Controls Toolbar -->
      <div class="step-controls-bar" style="margin-bottom: 16px;">
        <button class="step-btn" onclick="uiController.vmReset()">⏮ Reset</button>
        <button class="step-btn" onclick="uiController.vmStepBackward()">◀ Prev Step</button>
        <button class="step-btn" id="btn-vm-play" onclick="uiController.vmTogglePlay()" style="background: rgba(251, 113, 133, 0.25); border-color: var(--peach-primary); color: #fff;">
          ${this.vmIsPlaying ? '⏸ Pause' : '▶ Play'}
        </button>
        <button class="step-btn" onclick="uiController.vmStepForward()">Next Step ▶</button>
        <button class="step-btn" onclick="uiController.vmJumpToStep(${snapshots.length - 1})">⏭ End</button>
        <input type="range" class="step-slider" id="vm-step-slider" min="0" max="${snapshots.length - 1}" value="${this.vmStepIndex}" oninput="uiController.vmJumpToStep(parseInt(this.value, 10))">
        <span class="step-counter" id="vm-step-counter">Step ${this.vmStepIndex + 1} / ${snapshots.length}</span>
      </div>

      <!-- Main VM Split Arena -->
      <div style="display: grid; grid-template-columns: 1.15fr 1fr; gap: 16px; margin-bottom: 16px;">
        <!-- Bytecode Program Listing -->
        <div class="compiler-box-card" style="max-height: 420px; overflow-y: auto;" id="vm-bytecode-pane">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <h4 style="font-size: 12px; text-transform: uppercase; color: var(--text-muted); font-weight: 800;">Zero-Address Bytecode Instructions</h4>
            <span style="font-size: 11px; color: #ffaa90;" id="vm-active-pc-badge">PC: 0</span>
          </div>
          <div id="vm-bytecode-list">
            <!-- Rendered by updateVMStateUI -->
          </div>
        </div>

        <!-- 3D Evaluation Stack Tower -->
        <div class="compiler-box-card" style="padding: 16px; display: flex; flex-direction: column;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <h4 style="font-size: 12px; text-transform: uppercase; color: var(--peach-primary); font-weight: 800;">🏰 3D Evaluation Stack Tower</h4>
            <span style="font-size: 11px; color: var(--text-muted);" id="vm-stack-depth-badge">Depth: 0 Operands</span>
          </div>
          <div id="vm-stack-tower" class="vm-stack-tower-box">
            <!-- Rendered by updateVMStateUI -->
          </div>
        </div>
      </div>

      <!-- Execution State Dashboard (Semantics, Variables, Console) -->
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 14px;">
        <!-- Live Variable Memory -->
        <div class="compiler-box-card" style="padding: 14px 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="font-size: 11.5px; font-weight: 800; text-transform: uppercase; color: var(--text-muted);">Live Variables Memory (Step ${this.vmStepIndex + 1}):</span>
            <small style="color: #ffaa90;">Heap Storage</small>
          </div>
          <div id="vm-live-memory" style="display: flex; flex-wrap: wrap; gap: 8px;">
            <!-- Rendered by updateVMStateUI -->
          </div>
        </div>

        <!-- Live Terminal Stream -->
        <div class="compiler-box-card" style="padding: 14px 16px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="font-size: 11.5px; font-weight: 800; text-transform: uppercase; color: #22c55e;">Terminal Console Output:</span>
            <small style="color: var(--text-muted);">stdout stream</small>
          </div>
          <div id="vm-live-output" class="vm-live-output-box">
            <!-- Rendered by updateVMStateUI -->
          </div>
        </div>
      </div>
    `;

    this.updateVMStateUI();
  }

  // VM Animated Player Logic
  vmTogglePlay() {
    if (this.vmIsPlaying) {
      this.vmPause();
    } else {
      this.vmPlay();
    }
  }

  vmPlay() {
    const { vmResult } = this.compilerData;
    const snapshots = (vmResult && vmResult.snapshots) ? vmResult.snapshots : [];
    if (snapshots.length === 0) return;

    this.vmIsPlaying = true;
    const playBtn = document.getElementById('btn-vm-play');
    if (playBtn) playBtn.textContent = '⏸ Pause';

    if (this.vmStepIndex >= snapshots.length - 1) {
      this.vmStepIndex = 0;
    }

    this.vmPlayTimer = setInterval(() => {
      if (this.vmStepIndex < snapshots.length - 1) {
        this.vmStepIndex++;
        this.updateVMStateUI();
      } else {
        this.vmPause();
      }
    }, this.vmSpeed);
  }

  vmPause() {
    this.vmIsPlaying = false;
    if (this.vmPlayTimer) {
      clearInterval(this.vmPlayTimer);
      this.vmPlayTimer = null;
    }
    const playBtn = document.getElementById('btn-vm-play');
    if (playBtn) playBtn.textContent = '▶ Play';
  }

  vmStepForward() {
    const { vmResult } = this.compilerData;
    const snapshots = (vmResult && vmResult.snapshots) ? vmResult.snapshots : [];
    if (this.vmStepIndex < snapshots.length - 1) {
      this.vmStepIndex++;
      this.updateVMStateUI();
    }
  }

  vmStepBackward() {
    if (this.vmStepIndex > 0) {
      this.vmStepIndex--;
      this.updateVMStateUI();
    }
  }

  vmJumpToStep(idx) {
    const { vmResult } = this.compilerData;
    const snapshots = (vmResult && vmResult.snapshots) ? vmResult.snapshots : [];
    this.vmStepIndex = Math.max(0, Math.min(idx, snapshots.length - 1));
    this.updateVMStateUI();
  }

  vmReset() {
    this.vmPause();
    this.vmStepIndex = 0;
    this.updateVMStateUI();
  }

  updateVMStateUI() {
    const { bytecode, vmResult } = this.compilerData;
    const snapshots = (vmResult && vmResult.snapshots) ? vmResult.snapshots : [];
    if (snapshots.length === 0) return;

    const curSnap = snapshots[this.vmStepIndex] || snapshots[0];
    const curStack = curSnap.stack || [];

    // 1. Update Slider & Counters
    const slider = document.getElementById('vm-step-slider');
    const counter = document.getElementById('vm-step-counter');
    const pcBadge = document.getElementById('vm-active-pc-badge');
    const depthBadge = document.getElementById('vm-stack-depth-badge');

    if (slider) slider.value = this.vmStepIndex;
    if (counter) counter.textContent = `Step ${this.vmStepIndex + 1} / ${snapshots.length}`;
    if (pcBadge) pcBadge.textContent = `PC: ${curSnap.pc} | Instruction: ${curSnap.instruction}`;
    if (depthBadge) depthBadge.textContent = `Depth: ${curStack.length} Operands`;

    // 2. Render Bytecode Instructions with active highlight
    const listEl = document.getElementById('vm-bytecode-list');
    if (listEl) {
      listEl.innerHTML = bytecode.map(b => {
        const isActive = b.index === curSnap.pc;
        const isPast = b.index < curSnap.pc;
        return `
          <div class="bytecode-inst-row ${isActive ? 'active' : ''} ${isPast ? 'past' : ''}" onclick="uiController.vmJumpToStepFromPC(${b.index})">
            <div>
              <span style="color: ${isActive ? '#ffaa90' : '#64748b'}; margin-right: 8px;">${String(b.index).padStart(2, '0')}:</span>
              <strong style="color: ${isActive ? '#fff' : '#38bdf8'};">${b.op}</strong>
              ${b.arg !== null ? `<span style="color: #fde047; margin-left: 6px;">${this.escapeHTML(b.arg)}</span>` : ''}
            </div>
            ${isActive ? `<span class="confidence-badge confidence-high" style="font-size: 10px; padding: 2px 6px;">Active PC</span>` : ''}
          </div>
        `;
      }).join('');

      // Auto scroll active row into view
      const activeRow = listEl.querySelector('.bytecode-inst-row.active');
      if (activeRow) {
        activeRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }

    // 3. Render 3D Stack Tower
    const towerEl = document.getElementById('vm-stack-tower');
    if (towerEl) {
      if (curStack.length === 0) {
        towerEl.innerHTML = `
          <div style="text-align: center; padding: 32px 14px; color: var(--text-muted);">
            <div style="font-size: 32px; margin-bottom: 6px; opacity: 0.6;">📭</div>
            <div style="font-size: 13px; font-weight: 700; color: #94a3b8;">Evaluation Stack is Empty</div>
            <div style="font-size: 11px; margin-top: 4px; color: #64748b;">
              Operands were consumed into variable memory (via STORE) or console stream (via PRINT).
            </div>
          </div>
        `;
      } else {
        const reversed = [...curStack].reverse();
        towerEl.innerHTML = reversed.map((val, revIdx) => {
          const originalIdx = curStack.length - 1 - revIdx;
          const isTop = revIdx === 0;
          return `
            <div class="stack-block-3d ${isTop ? 'top-item' : ''}">
              <div class="stack-block-val">${this.escapeHTML(val)}</div>
              <div class="stack-block-meta">${isTop ? '🌟 TOP OF STACK' : `Slot [${originalIdx}]`}</div>
            </div>
          `;
        }).join('');
      }
    }

    // 4. Render Live Variables Memory
    const memEl = document.getElementById('vm-live-memory');
    if (memEl) {
      const entries = Object.entries(curSnap.memory || {});
      if (entries.length === 0) {
        memEl.innerHTML = '<span style="font-size: 12px; color: var(--text-muted); font-style: italic;">No variables initialized at this step</span>';
      } else {
        memEl.innerHTML = entries.map(([k, v]) => `
          <div style="background: rgba(10, 4, 13, 0.8); border: 1px solid rgba(255, 170, 144, 0.3); border-radius: 6px; padding: 6px 12px; font-family: var(--font-mono); font-size: 12px;">
            <span style="color: #ffaa90; font-weight: bold;">${this.escapeHTML(k)}</span>: <span style="color: #86efac; font-weight: bold;">${this.escapeHTML(v)}</span>
          </div>
        `).join('');
      }
    }

    // 5. Render Live Terminal Output
    const outEl = document.getElementById('vm-live-output');
    if (outEl) {
      const lines = curSnap.output || [];
      if (lines.length === 0) {
        outEl.innerHTML = '<span style="color: #64748b; font-style: italic;">&gt; (No console output produced up to this step)</span>';
      } else {
        outEl.innerHTML = lines.map(l => `<div>&gt; ${this.escapeHTML(l)}</div>`).join('');
      }
    }
  }

  vmJumpToStepFromPC(pc) {
    const { vmResult } = this.compilerData;
    const snapshots = (vmResult && vmResult.snapshots) ? vmResult.snapshots : [];
    const idx = snapshots.findIndex(s => s.pc === pc);
    if (idx !== -1) {
      this.vmJumpToStep(idx);
    }
  }

  // Highlights a source line when hovering TAC
  highlightSourceLine(lineNum) {
    const lineItems = document.querySelectorAll('.line-number-item');
    lineItems.forEach((item, idx) => {
      if (idx + 1 === lineNum) {
        item.style.color = '#00f2fe';
        item.style.backgroundColor = 'rgba(0, 242, 254, 0.2)';
      }
    });
  }

  clearSourceHighlight() {
    const lineItems = document.querySelectorAll('.line-number-item');
    lineItems.forEach(item => {
      if (!item.classList.contains('error-line')) {
        item.style.color = '';
        item.style.backgroundColor = '';
      }
    });
  }

  scrollToErrorNode() {
    const errorNode = document.querySelector('.tree-node.status-error');
    if (errorNode) {
      errorNode.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }
  }

  // Applies suggested repair line to editor, preserves old tree, and recompiles
  applyFix(lineNum, encodedFixedLine) {
    const fixedLine = decodeURIComponent(encodedFixedLine);
    const textarea = document.getElementById('code-editor');
    if (!textarea) return;

    this.savedOldTree = JSON.parse(JSON.stringify(this.compilerData.tree));

    // Preserve educational concept explanation for post-fix mastery
    const allErrors = [...this.compilerData.syntaxErrors, ...this.compilerData.semanticErrors];
    const matchErr = allErrors.find(e => e.line === lineNum) || allErrors[0];
    if (matchErr) {
      this.lastFixedConcept = {
        title: matchErr.title,
        whyError: matchErr.whyError || matchErr.message,
        compilerConcept: matchErr.compilerConcept || 'Predictive Parsing & Follow-Set Resolution',
        vivaExplanation: matchErr.vivaExplanation || matchErr.message,
        vivaQuestion: matchErr.vivaQuestion || 'Why did this fail?',
        suggestedLine: fixedLine
      };
    }

    const lines = textarea.value.split(/\r?\n/);
    if (lineNum <= lines.length) {
      lines[lineNum - 1] = fixedLine;
      textarea.value = lines.join('\n');
    }

    // Explicitly update status in persistent diagnostic history
    if (this.diagnosticHistory) {
      const histItem = this.diagnosticHistory.find(h => h.line === lineNum && h.status === 'ACTIVE');
      if (histItem) {
        histItem.status = 'REPAIRED';
        histItem.repairedAt = new Date().toLocaleTimeString();
      }
      this.saveDiagnosticHistory();
    }

    window.compileCurrentCode();

    if (window.FixLangGame) {
      window.FixLangGame.recordFixApplied();
    }
  }

  // Saves persistent diagnostic history to localStorage
  saveDiagnosticHistory() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('fixlang_viva_history', JSON.stringify(this.diagnosticHistory || []));
      }
    } catch (e) {}
  }

  // Records all diagnosed errors into persistent Viva Diagnostic Log (preserved even after fix)
  recordDiagnosticHistory(currentSyntaxErrors, currentSemanticErrors) {
    if (!this.diagnosticHistory) this.diagnosticHistory = [];

    const activeList = [...(currentSyntaxErrors || []), ...(currentSemanticErrors || [])];

    // 1. Add any new active errors not yet in history
    activeList.forEach(err => {
      const exists = this.diagnosticHistory.find(h => 
        h.line === err.line && h.title === err.title && h.originalLine === err.originalLine
      );
      if (!exists) {
        this.diagnosticHistory.push({
          line: err.line,
          title: err.title,
          message: err.message,
          whyError: err.whyError || err.message,
          compilerConcept: err.compilerConcept || 'Predictive LL(1) Grammar Production Validation',
          vivaExplanation: err.vivaExplanation || err.message,
          vivaQuestion: err.vivaQuestion || 'Why did this construct fail grammar verification?',
          originalLine: err.originalLine,
          suggestedLine: err.suggestedLine,
          manualFix: err.manualFix || (err.suggestedLine ? `Change line to: ${err.suggestedLine.trim()}` : err.message),
          status: 'ACTIVE',
          firstDetected: new Date().toLocaleTimeString()
        });
      } else if (exists.status === 'REPAIRED') {
        exists.status = 'ACTIVE';
      }
    });

    // 2. Mark errors no longer present as REPAIRED
    this.diagnosticHistory.forEach(entry => {
      const stillActive = activeList.some(err => 
        err.line === entry.line && err.title === entry.title
      );
      if (!stillActive && entry.status === 'ACTIVE') {
        entry.status = 'REPAIRED';
        if (!entry.repairedAt) {
          entry.repairedAt = new Date().toLocaleTimeString();
        }
      }
    });

    this.saveDiagnosticHistory();
  }

  // Clears the persistent diagnostic history when requested by student/examiner
  clearDiagnosticHistory() {
    this.diagnosticHistory = [];
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('fixlang_viva_history');
    }
    if (window.appRouter && window.appRouter.currentRoute === 'viva') {
      window.appRouter.renderVivaScreen();
    }
  }

  // Awards student XP when they verify they understand the compiler concept
  claimConceptXP() {
    const btn = document.getElementById('btn-concept-xp');
    if (btn) {
      btn.textContent = '🌟 Concept Mastered (+50 XP Awarded!)';
      btn.style.background = 'rgba(52, 211, 153, 0.4)';
      btn.disabled = true;
    }
    if (window.FixLangGame) {
      window.FixLangGame.addScore(50);
      window.FixLangGame.setFixieMessage('Awesome! You mastered the compiler theory concept behind that syntax error!', 'jump');
    }
  }

  // 1-Click Code Mutation Fuzzer
  mutateCurrentCode() {
    const textarea = document.getElementById('code-editor');
    if (!textarea || !window.quizEngine) return;

    const currentCode = textarea.value;
    const mutated = window.quizEngine.mutateCode(currentCode);
    textarea.value = mutated;

    window.compileCurrentCode();

    if (window.FixLangGame) {
      window.FixLangGame.setFixieMessage('🎲 BAM! Syntax bug injected! Can FixLang diagnose and repair it?', 'wobble');
    }
  }

  // Handles live user input submitted directly from the terminal console
  submitConsoleInput(val) {
    if (!this.compilerData || !this.compilerData.vmResult || !this.compilerData.vmResult.vm) return;
    const vm = this.compilerData.vmResult.vm;
    const cleanVal = (val !== undefined && val !== null) ? String(val) : '';
    const newRes = vm.resumeWithInput(cleanVal);
    this.compilerData.vmResult = newRes;

    const hubPane = document.getElementById('editor-hub-pane');
    if (hubPane) {
      this.renderMainScreen(hubPane);
    }

    if (newRes && newRes.status === 'WAITING_INPUT') {
      setTimeout(() => {
        const stdin = document.getElementById('terminal-stdin-input');
        if (stdin) stdin.focus();
      }, 50);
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

// Global UI Controller singleton instance
window.uiController = new UIController();
