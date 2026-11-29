/**
 * FixLang 3D - SPA Router & View Coordinator (app-router.js)
 * 
 * Handles:
 * - Route navigation across dedicated feature screens:
 *     #home, #editor, #lexer, #parser, #cfg, #semantics, #optimizer, #vm, #quiz, #viva
 * - Smooth GSAP / CSS animated transitions between screens.
 * - Three.js 3D hero animation lifecycle (active on #home, paused elsewhere for speed).
 * - Synchronization with compiler data whenever compilation runs.
 * - Mobile responsive drawer menu.
 */

class AppRouter {
  constructor() {
    this.currentRoute = 'home';
    this.routes = [
      'home', 'editor', 'parser', 'tree-after', 'lexer', 
      'semantics', 'optimizer', 'vm', 'opp', 'quiz', 'viva'
    ];
    this.isThreeJSRunning = false;
    this.threeAnimId = null;

    // Route title and breadcrumb names
    this.routeMeta = {
      'home': { title: 'FixLang 3D — System Core', icon: '🏠', subtitle: 'Interactive 3D Compiler Construction Lab' },
      'editor': { title: 'Source Code Editor & Auto-Repair', icon: '💻', subtitle: 'Live Mini-Python Code Editor with Algorithmic Fault Repair' },
      'parser': { title: 'Syntax Analysis & AST Derivation Tree', icon: '🌳', subtitle: 'Interactive Recursive Descent Syntax Tree with Fault Inspection & Step Controls' },
      'tree-after': { title: 'Canonical Repaired AST (After Fix)', icon: '🌿', subtitle: 'Grammar Invariants Satisfied & Panic-Mode Nodes Eliminated' },
      'lexer': { title: 'Lexical Analyzer & Token Stream', icon: '✂️', subtitle: 'Linear Token Stream Tape & Indentation Stack Tracking' },
      'semantics': { title: 'Semantic Analysis & Symbol Table', icon: '📋', subtitle: 'Static Scoping Hierarchy, Variable Declaration Validity & Type Inference' },
      'optimizer': { title: 'Three-Address Code & Optimizer', icon: '⚙️', subtitle: 'Intermediate Representation, Compile-Time Constant Folding & Dead-Code Elimination' },
      'vm': { title: 'Stack Virtual Machine & 3D Tower', icon: '🏰', subtitle: 'Zero-Address Bytecode Disassembly & 3D Isometric Stack Evaluation Tower' },
      'opp': { title: 'Operator Precedence Parser (OPP) & Famous Grammars Lab', icon: '⚡', subtitle: 'Textbook Operator Grammars (E -> E+E | E*E | id) with Live Shift-Reduce Stack & ORT Matrix' },
      'quiz': { title: 'Gamified 5-Question Timed Quiz & Study Lounge', icon: '🎮', subtitle: 'Adaptive Difficulty Timers (15s–20s), 4-Option MCQs & Line Spotting' },
      'viva': { title: 'Printable Viva Defense Summary Report', icon: '📄', subtitle: 'Comprehensive Historical Fault Log & Academic Exam Report' }
    };
  }

  init() {
    // Listen for hash changes
    window.addEventListener('hashchange', () => {
      this.handleHashChange();
    });

    // Close mobile drawer on route change or backdrop click
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', () => this.closeMobileMenu());
    }

    // Initial route from URL hash or default to home
    const initialHash = window.location.hash.replace(/^#/, '') || 'home';
    this.navigateTo(initialHash, false);

    // Initialize 3D Three.js Hero Scene
    this.initThreeJSHero();
  }

  handleHashChange() {
    const hash = window.location.hash.replace(/^#/, '');
    if (this.routes.includes(hash)) {
      this.navigateTo(hash, false);
    }
  }

  navigateTo(routeId, updateHash = true) {
    if (!this.routes.includes(routeId)) {
      routeId = 'home';
    }

    if (updateHash && window.location.hash !== `#${routeId}`) {
      window.location.hash = `#${routeId}`;
      return; // hashchange listener will trigger navigateTo again
    }

    const prevRoute = this.currentRoute;
    this.currentRoute = routeId;

    // Update Sidebar Navigation active states
    document.querySelectorAll('.sidebar-nav-item').forEach(item => {
      const match = item.getAttribute('data-route') === routeId;
      item.classList.toggle('active', match);
    });

    // Update Header Breadcrumb
    const meta = this.routeMeta[routeId] || this.routeMeta['home'];
    const titleEl = document.getElementById('header-active-title');
    const subtitleEl = document.getElementById('header-active-subtitle');
    const iconEl = document.getElementById('header-active-icon');

    if (titleEl) titleEl.textContent = meta.title;
    if (subtitleEl) subtitleEl.textContent = meta.subtitle;
    if (iconEl) iconEl.textContent = meta.icon;

    // Transition Screens
    const prevScreen = document.getElementById(`screen-${prevRoute}`);
    const nextScreen = document.getElementById(`screen-${routeId}`);

    if (prevScreen && prevScreen !== nextScreen) {
      if (window.gsap) {
        gsap.to(prevScreen, {
          opacity: 0,
          y: -10,
          duration: 0.18,
          ease: 'power2.in',
          onComplete: () => {
            prevScreen.classList.remove('active');
            prevScreen.style.display = 'none';
            this.showNextScreen(nextScreen);
          }
        });
      } else {
        prevScreen.classList.remove('active');
        prevScreen.style.display = 'none';
        this.showNextScreen(nextScreen);
      }
    } else {
      this.showNextScreen(nextScreen);
    }

    // Manage Three.js rendering lifecycle (only run canvas on home screen to save GPU/CPU)
    if (routeId === 'home') {
      this.resumeThreeJS();
    } else {
      this.pauseThreeJS();
    }

    // Close mobile menu if open
    this.closeMobileMenu();

    // Trigger Screen-specific render hooks
    this.onScreenActivated(routeId);

    // Scroll main viewport to top
    const viewport = document.getElementById('main-viewport');
    if (viewport) viewport.scrollTop = 0;
  }

  showNextScreen(nextScreen) {
    if (!nextScreen) return;
    nextScreen.style.display = 'block';
    nextScreen.classList.add('active');

    if (window.gsap) {
      gsap.fromTo(nextScreen, 
        { opacity: 0, y: 15 },
        { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' }
      );
    } else {
      nextScreen.style.opacity = '1';
      nextScreen.style.transform = 'translateY(0)';
    }
  }

  toggleMobileMenu() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    if (sidebar) sidebar.classList.toggle('open');
    if (backdrop) backdrop.classList.toggle('open');
  }

  closeMobileMenu() {
    const sidebar = document.getElementById('app-sidebar');
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
  }

  // =========================================================================
  // SCREEN REFRESH HOOKS
  // =========================================================================
  onScreenActivated(routeId) {
    switch (routeId) {
      case 'home':
        // Three.js hero loop activates/pauses automatically
        break;
      case 'editor':
        this.renderEditorScreen();
        break;
      case 'opp':
        this.renderOPPScreen();
        break;
      case 'lexer':
        this.renderLexerScreen();
        break;
      case 'parser':
        this.renderParserScreen();
        break;
      case 'tree-after':
        this.renderTreeAfterScreen();
        break;
      case 'semantics':
        this.renderSemanticsScreen();
        break;
      case 'optimizer':
        this.renderOptimizerScreen();
        break;
      case 'vm':
        this.renderVMScreen();
        break;
      case 'quiz':
        this.renderQuizScreen();
        break;
      case 'viva':
        this.renderVivaScreen();
        break;
    }
  }

  // 1. EDITOR SCREEN
  renderEditorScreen() {
    const container = document.getElementById('editor-hub-pane');
    if (!container || !window.uiController) return;
    window.uiController.renderMainScreen(container);
  }

  // 1B. OPERATOR PRECEDENCE PARSER (OPP) SCREEN (Bottom-Up Parser)
  renderOPPScreen() {
    if (window.oppUIController) {
      window.oppUIController.init();
    }
  }

  // 2. LEXER & DFA SCREEN
  renderLexerScreen() {
    const data = window.uiController ? window.uiController.compilerData : null;
    const tokens = (data && data.tokens) ? data.tokens : [];
    const countEl = document.getElementById('lexer-total-tokens');
    const kCountEl = document.getElementById('lexer-keyword-tokens');
    const nCountEl = document.getElementById('lexer-name-tokens');
    const tableBody = document.getElementById('lexer-tokens-table-body');
    const tapeContainer = document.getElementById('lexer-screen-tape');

    if (countEl) countEl.textContent = tokens.length;
    if (kCountEl) kCountEl.textContent = tokens.filter(t => t.type === 'KEYWORD').length;
    if (nCountEl) nCountEl.textContent = tokens.filter(t => t.type === 'NAME').length;

    // Render horizontal tape on lexer screen
    if (tapeContainer) {
      if (tokens.length === 0) {
        tapeContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 13px; font-style: italic;">No tokens available. Click "▶ Compile & Run" in the Code Editor to scan tokens.</span>';
      } else {
        tapeContainer.innerHTML = tokens.map((tok, i) => {
          let typeClass = tok.type.toLowerCase();
          if (tok.value === 'INDENT') typeClass = 'indent';
          if (tok.value === 'DEDENT') typeClass = 'dedent';
          return `
            <div class="token-chip ${typeClass}" title="Line ${tok.line}, Col ${tok.column}">
              <small>${tok.type}</small>
              <span>${this.escapeHTML(tok.raw || tok.value)}</span>
            </div>
          `;
        }).join('');
      }
    }

    // Render detailed table
    if (tableBody) {
      if (tokens.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 24px;">No tokens generated yet. Run compilation first.</td></tr>';
      } else {
        tableBody.innerHTML = tokens.map((tok, idx) => `
          <tr style="border-bottom: 1px solid rgba(56, 189, 248, 0.1);">
            <td style="padding: 8px 12px; font-family: var(--font-mono); color: var(--text-muted);">${idx + 1}</td>
            <td style="padding: 8px 12px;"><span class="token-chip ${tok.type.toLowerCase()}">${tok.type}</span></td>
            <td style="padding: 8px 12px; font-family: var(--font-mono); font-weight: 700; color: #fff;">${this.escapeHTML(tok.raw || tok.value)}</td>
            <td style="padding: 8px 12px; font-size: 12px; color: #94a3b8;">Line ${tok.line}, Col ${tok.column}</td>
            <td style="padding: 8px 12px; font-size: 12px; color: ${tok.isError ? '#ef4444' : '#22c55e'};">${tok.isError ? '⚠️ Lexical Error' : '✓ Valid Terminal'}</td>
          </tr>
        `).join('');
      }
    }
  }

  // 3. PARSER SCREEN (Screen 1: Before Fix AST)
  renderParserScreen() {
    const container = document.getElementById('parser-screen-content');
    if (!container || !window.uiController) return;
    window.uiController.renderBeforeTreeScreen(container);
  }

  // 3b. TREE AFTER FIX SCREEN (Screen 2: Repaired Canonical AST)
  renderTreeAfterScreen() {
    const container = document.getElementById('tree-after-screen-content');
    if (!container || !window.uiController) return;
    window.uiController.renderAfterTreeScreen(container);
  }

  // 4. CFG SCREEN
  renderCFGScreen() {
    const container = document.getElementById('cfg-screen-content');
    if (!container || !window.uiController) return;
    window.uiController.renderCFGTab(container);
  }

  // 5. SEMANTICS SCREEN
  renderSemanticsScreen() {
    const container = document.getElementById('semantics-screen-content');
    if (!container || !window.uiController) return;
    window.uiController.renderSemanticTab(container);
  }

  // 6. OPTIMIZER SCREEN
  renderOptimizerScreen() {
    const container = document.getElementById('optimizer-screen-content');
    if (!container || !window.uiController) return;
    window.uiController.renderTACTab(container);
  }

  // 7. VM SCREEN
  renderVMScreen() {
    const container = document.getElementById('vm-screen-content');
    if (!container || !window.uiController) return;
    window.uiController.renderVMTab(container);
  }

  // 8. QUIZ SCREEN
  renderQuizScreen() {
    const container = document.getElementById('quiz-screen-content');
    if (!container || !window.quizEngine) return;

    if (!window.quizEngine.currentQuestion) {
      window.quizEngine.startQuiz('all');
    }
  }

  // 9. VIVA REPORT SCREEN
  renderVivaScreen() {
    const container = document.getElementById('viva-screen-content');
    if (!container) return;

    const data = window.uiController ? window.uiController.compilerData : {};
    const tokens = data.tokens || [];
    const syntaxErrors = data.syntaxErrors || [];
    const semanticErrors = data.semanticErrors || [];
    const symbols = data.symbols || [];
    const opt = data.optimizedTAC || { before: [], after: [], foldedCount: 0, deadCount: 0 };
    const vm = data.vmResult || { output: [] };
    const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    // Retrieve persistent diagnostic history (preserved across all code fixes and compiles)
    let diagnosticLog = [];
    if (window.uiController && window.uiController.diagnosticHistory && window.uiController.diagnosticHistory.length > 0) {
      diagnosticLog = window.uiController.diagnosticHistory;
    } else {
      try {
        const saved = localStorage.getItem('fixlang_viva_history');
        if (saved) diagnosticLog = JSON.parse(saved);
      } catch (e) {}
    }

    // Fallback: If history empty but current compile has errors, use current errors
    if (diagnosticLog.length === 0 && (syntaxErrors.length > 0 || semanticErrors.length > 0)) {
      diagnosticLog = [...syntaxErrors, ...semanticErrors].map(e => ({
        line: e.line,
        title: e.title,
        message: e.message,
        whyError: e.whyError || e.message,
        compilerConcept: e.compilerConcept || 'Predictive LL(1) Grammar Production Validation',
        vivaExplanation: e.vivaExplanation || e.message,
        vivaQuestion: e.vivaQuestion || 'Why did this construct fail grammar verification?',
        originalLine: e.originalLine,
        suggestedLine: e.suggestedLine,
        status: 'ACTIVE',
        firstDetected: new Date().toLocaleTimeString()
      }));
    }

    const totalHistoricalErrors = diagnosticLog.length;
    const repairedCount = diagnosticLog.filter(d => d.status === 'REPAIRED').length;
    const activeCount = diagnosticLog.filter(d => d.status === 'ACTIVE').length;

    let errorsTableHTML = '';
    let vivaQuestionsHTML = '';

    if (diagnosticLog.length === 0) {
      errorsTableHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: #16a34a; padding: 18px; font-weight: 700;">
            ✓ Pristine Program: 0 syntax or semantic faults encountered in this session. Write or mutate code to record diagnostics.
          </td>
        </tr>
      `;
    } else {
      errorsTableHTML = diagnosticLog.map((err, idx) => {
        const isRepaired = err.status === 'REPAIRED';
        const badge = isRepaired
          ? `<span style="background: #dcfce7; color: #15803d; border: 1px solid #86efac; padding: 3px 8px; border-radius: 4px; font-weight: 800; font-size: 11px;">✓ REPAIRED</span>`
          : `<span style="background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; padding: 3px 8px; border-radius: 4px; font-weight: 800; font-size: 11px;">❌ ACTIVE</span>`;

        return `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px 8px; font-weight: 800; font-family: monospace;">Line ${err.line}</td>
            <td style="padding: 10px 8px;">${badge}</td>
            <td style="padding: 10px 8px;">
              <strong style="color: #0f172a;">${this.escapeHTML(err.title)}</strong>
              <div style="font-size: 11.5px; color: #64748b; margin-top: 2px;">${this.escapeHTML(err.message)}</div>
            </td>
            <td style="padding: 10px 8px; font-family: monospace; font-size: 11.5px; color: #b91c1c; background: #fff1f2;">
              ${this.escapeHTML(err.originalLine || '')}
            </td>
            <td style="padding: 10px 8px; font-family: monospace; font-size: 11.5px; color: #15803d; background: #f0fdf4;">
              ${this.escapeHTML(err.suggestedLine || '')}
            </td>
          </tr>
        `;
      }).join('');

      vivaQuestionsHTML = diagnosticLog.map((err, idx) => `
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <strong style="color: #0f172a; font-size: 13.5px;">Fault #${idx + 1} (Line ${err.line}): ${this.escapeHTML(err.title)}</strong>
            <span style="font-size: 11px; color: #64748b;">${err.status === 'REPAIRED' ? 'Status: Resolved by FixLang' : 'Status: Unresolved'}</span>
          </div>
          <div style="margin-bottom: 8px; font-size: 12.5px; color: #334155;">
            <strong>🔍 Examiner Question:</strong> <em>"${this.escapeHTML(err.vivaQuestion || 'Why did this construct violate language specifications?')}"</em>
          </div>
          <div style="background: #ffffff; border-left: 3px solid #2563eb; padding: 10px 12px; border-radius: 4px; font-size: 12.5px; color: #1e293b; margin-bottom: 8px;">
            <strong>🎓 Recommended Viva Defense Answer:</strong><br>
            ${this.escapeHTML(err.whyError || err.vivaExplanation || err.message)}
          </div>
          <div style="font-size: 11.5px; color: #64748b;">
            <strong>📚 Formal Compiler Theory:</strong> ${this.escapeHTML(err.compilerConcept || 'Predictive Grammar Parsing')}
          </div>
        </div>
      `).join('');
    }

    let symbolsHTML = symbols.length === 0
      ? `<tr><td colspan="4" style="text-align: center; color: #64748b; padding: 12px;">No user variables declared.</td></tr>`
      : symbols.map(s => `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 8px; font-family: monospace; font-weight: bold;">${this.escapeHTML(s.name)}</td>
          <td style="padding: 8px;">${this.escapeHTML(s.kind)}</td>
          <td style="padding: 8px;">${this.escapeHTML(s.type)}</td>
          <td style="padding: 8px;">Line ${s.line}</td>
        </tr>
      `).join('');

    container.innerHTML = `
      <div class="printable-viva-paper" id="printable-report-area">
        <div style="border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <h1 style="font-size: 20px; font-weight: 800; color: #0f172a; margin-bottom: 4px;">
              FixLang 3D: Automated Program Repair & Compiler Construction Report
            </h1>
            <div style="font-size: 13px; color: #475569;">
              Course: Compiler Construction &bull; Academic Viva & Evaluation Audit &bull; Date: ${dateStr}
            </div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button class="btn-cyber-secondary" onclick="uiController.clearDiagnosticHistory()" style="font-size: 12px;" title="Clear session error ledger to start new audit">
              🗑️ Reset History
            </button>
            <button class="btn-cyber-primary" onclick="window.print()" style="font-size: 12px;">
              🖨️ Print / Save as PDF
            </button>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; background: #f8fafc; padding: 14px; border-radius: 8px; border: 1px solid #e2e8f0;">
          <div><small style="color: #64748b; font-size: 11px;">TOTAL ENCOUNTERED</small><div style="font-weight: 800; font-size: 17px; color: #0f172a;">${totalHistoricalErrors} Issue${totalHistoricalErrors !== 1 ? 's' : ''}</div></div>
          <div><small style="color: #64748b; font-size: 11px;">REPAIRED BY FIXLANG</small><div style="font-weight: 800; font-size: 17px; color: #16a34a;">${repairedCount} Fixed</div></div>
          <div><small style="color: #64748b; font-size: 11px;">CURRENT ACTIVE BUGS</small><div style="font-weight: 800; font-size: 17px; color: ${activeCount > 0 ? '#dc2626' : '#16a34a'};">${activeCount} Active</div></div>
          <div><small style="color: #64748b; font-size: 11px;">OPTIMIZATION FOLD</small><div style="font-weight: 800; font-size: 17px; color: #0f172a;">${opt.foldedCount || 0} exprs</div></div>
        </div>

        <h3 style="font-size: 14px; color: #0f172a; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
          1. Historical Fault Diagnosis & Algorithmic Repair Ledger
        </h3>
        <p style="font-size: 12px; color: #64748b; margin-bottom: 10px;">
          Preserved log of all syntax and semantic violations encountered during this session, showing broken student statements and algorithmic repairs even after fixes have been applied.
        </p>
        <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 24px;">
          <thead>
            <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
              <th style="padding: 8px; text-align: left;">Line</th>
              <th style="padding: 8px; text-align: left;">Status</th>
              <th style="padding: 8px; text-align: left;">Fault Diagnosis</th>
              <th style="padding: 8px; text-align: left;">Broken Student Code</th>
              <th style="padding: 8px; text-align: left;">Algorithmic Fix</th>
            </tr>
          </thead>
          <tbody>${errorsTableHTML}</tbody>
        </table>

        ${vivaQuestionsHTML ? `
          <h3 style="font-size: 14px; color: #0f172a; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
            2. Viva Defense Examiner Q&A Guide
          </h3>
          <p style="font-size: 12px; color: #64748b; margin-bottom: 12px;">
            Theoretical rationale and formal compiler construction concepts to answer questions during the viva examination.
          </p>
          <div style="margin-bottom: 24px;">${vivaQuestionsHTML}</div>
        ` : ''}

        <h3 style="font-size: 14px; color: #0f172a; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
          3. Semantic Symbol Table (Static Scoping & Type Inference)
        </h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 24px;">
          <thead>
            <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
              <th style="padding: 6px 8px; text-align: left;">Identifier</th>
              <th style="padding: 6px 8px; text-align: left;">Kind</th>
              <th style="padding: 6px 8px; text-align: left;">Inferred Type</th>
              <th style="padding: 6px 8px; text-align: left;">Declared Line</th>
            </tr>
          </thead>
          <tbody>${symbolsHTML}</tbody>
        </table>

        <h3 style="font-size: 14px; color: #0f172a; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
          4. Virtual Machine Execution Output (stdout)
        </h3>
        <div style="background: #0f172a; color: #22c55e; padding: 12px 16px; font-family: monospace; font-size: 12px; border-radius: 6px;">
          ${vm.output && vm.output.length > 0 ? vm.output.map(o => `&gt; ${this.escapeHTML(o)}`).join('<br>') : '&gt; (Program execution complete; no output emitted)'}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // THREE.JS 3D HERO ANIMATION (Home Screen Only)
  // =========================================================================
  initThreeJSHero() {
    const canvas = document.getElementById('hero-3d-canvas');
    if (!canvas || !window.THREE) return;

    try {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, canvas.clientWidth / canvas.clientHeight, 0.1, 1000);
      camera.position.z = 7;

      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setSize(canvas.clientWidth, canvas.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      // 1. Futuristic 3D Cyber Icosahedron (Peach-Pink Compiler Core)
      const coreGeo = new THREE.IcosahedronGeometry(2, 1);
      const coreMat = new THREE.MeshPhongMaterial({
        color: 0xf43f5e,
        emissive: 0xffaa90,
        emissiveIntensity: 0.35,
        wireframe: true,
        transparent: true,
        opacity: 0.85
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      scene.add(coreMesh);

      // Inner glowing core
      const innerGeo = new THREE.IcosahedronGeometry(1.2, 0);
      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        wireframe: false,
        transparent: true,
        opacity: 0.45
      });
      const innerMesh = new THREE.Mesh(innerGeo, innerMat);
      scene.add(innerMesh);

      // 2. Orbiting Torus Ring
      const ringGeo = new THREE.TorusGeometry(3.2, 0.04, 16, 100);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb5a7, transparent: true, opacity: 0.7 });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 3;
      scene.add(ringMesh);

      // 3. Orbiting Particles Cloud
      const partCount = 140;
      const partGeo = new THREE.BufferGeometry();
      const posArray = new Float32Array(partCount * 3);
      for (let i = 0; i < partCount * 3; i++) {
        posArray[i] = (Math.random() - 0.5) * 14;
      }
      partGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
      const partMat = new THREE.PointsMaterial({
        size: 0.055,
        color: 0xfecdd3,
        transparent: true,
        opacity: 0.85
      });
      const particles = new THREE.Points(partGeo, partMat);
      scene.add(particles);

      // Lights (Warm Peach-Pink Ambience)
      const ambientLight = new THREE.AmbientLight(0xfff1f2, 0.85);
      scene.add(ambientLight);

      const pointLight = new THREE.PointLight(0xffaa90, 2.2, 50);
      pointLight.position.set(5, 5, 5);
      scene.add(pointLight);

      // Resize handler
      window.addEventListener('resize', () => {
        if (!canvas) return;
        camera.aspect = canvas.clientWidth / canvas.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(canvas.clientWidth, canvas.clientHeight);
      });

      // Mouse Parallax
      let mouseX = 0, mouseY = 0;
      window.addEventListener('mousemove', (e) => {
        mouseX = (e.clientX / window.innerWidth) * 2 - 1;
        mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
      });

      // Render Loop
      const animate = () => {
        if (!this.isThreeJSRunning) return;
        this.threeAnimId = requestAnimationFrame(animate);

        coreMesh.rotation.x += 0.005;
        coreMesh.rotation.y += 0.007;

        innerMesh.rotation.x -= 0.003;
        innerMesh.rotation.y -= 0.004;

        ringMesh.rotation.z += 0.008;
        particles.rotation.y -= 0.001;

        // Soft camera tilt with mouse
        camera.position.x += (mouseX * 0.8 - camera.position.x) * 0.05;
        camera.position.y += (mouseY * 0.8 - camera.position.y) * 0.05;
        camera.lookAt(scene.position);

        renderer.render(scene, camera);
      };

      this.threeScene = { scene, camera, renderer, animate };
      this.resumeThreeJS();
    } catch (err) {
      console.warn('Three.js initialization failed or WebGL disabled:', err);
    }
  }

  resumeThreeJS() {
    if (this.isThreeJSRunning || !this.threeScene) return;
    this.isThreeJSRunning = true;
    this.threeScene.animate();
  }

  pauseThreeJS() {
    this.isThreeJSRunning = false;
    if (this.threeAnimId) {
      cancelAnimationFrame(this.threeAnimId);
      this.threeAnimId = null;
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

// Global router singleton
window.appRouter = new AppRouter();