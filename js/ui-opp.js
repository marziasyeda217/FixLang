/**
 * FixLang - Unified OPP Stack & Interactive Bottom-Up Tree Studio (ui-opp.js)
 * 
 * Implements Bottom-Up Syntax Analysis & Operator Precedence Parsing:
 * 1. Unified 3-column stage: Shift-Reduce Stack (Left), ORT Matrix (Center), Centered Bottom-Up Tree (Right).
 * 2. 100% Student-Driven Interaction (Zero auto-play movie!):
 *    - [🔍 1. Compare Symbol]: Highlights stack top vs input lookahead in the ORT matrix.
 *    - [🔨 2. Step & Build Node]: Performs Shift/Reduce and constructs the next AST node on screen.
 * 3. Both Stack and Tree turn RED on blank-cell syntax faults and persist until resolved.
 * 4. Panic-Mode Recovery: 1-click [✓ Apply Fix & Show Repaired Tree] builds the valid canonical tree.
 * 5. Import Real Code: Automatically imports arithmetic/operator expressions from the active code editor.
 * 6. Centered Viewport: Auto-fit viewport eliminating horizontal and vertical scrolling.
 */

class OPPUIController {
  constructor() {
    this.selectedGrammarId = 'classic';
    this.currentExpression = '5 + 9 * 8';
    this.parseResult = null;
    this.repairedResult = null;
    this.stepIndex = 0;
    this.comparedCoord = null;
    this.audioEnabled = true;
    this.audioCtx = null;
    this.zoomLevel = 1.0;
    this.showingRepaired = false;
    this.hasKeydownBound = false;
  }

  init() {
    this.loadExpression(this.currentExpression);
    this.bindKeyboardShortcuts();
  }

  // Switches active textbook operator grammar in OPP studio
  setGrammar(grammarId) {
    this.selectedGrammarId = grammarId;
    const parser = window.oppParser;
    const grammars = (parser && parser.grammars) ? parser.grammars : (window.FAMOUS_OPERATOR_GRAMMARS || {});
    const grammar = grammars[grammarId];
    if (grammar && grammar.presets && grammar.presets.length > 0) {
      this.loadExpression(grammar.presets[0].expr);
    } else {
      this.loadExpression(this.currentExpression);
    }
  }

  // Keyboard shortcuts so student can navigate and step without scrolling or clicking
  bindKeyboardShortcuts() {
    if (this.hasKeydownBound || typeof window === 'undefined') return;
    this.hasKeydownBound = true;

    window.addEventListener('keydown', (e) => {
      // Only handle if OPP screen is active
      const oppScreen = document.getElementById('screen-opp');
      if (!oppScreen || !oppScreen.classList.contains('active')) return;

      // Ignore when typing inside input or textarea
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || (e.target && e.target.isContentEditable)) {
        return;
      }

      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight' || e.key === 's' || e.key === 'S' || e.key === 'n' || e.key === 'N' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        this.nextStep();
      } else if (e.key === 'ArrowLeft' || e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        this.stepBackward();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        this.reset();
      }
    });
  }

  // Web Audio Synthesizer for instant acoustic feedback
  initAudio() {
    if (!this.audioCtx && typeof window !== 'undefined') {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  playTone(freq, type = 'sine', duration = 0.15) {
    if (!this.audioEnabled) return;
    try {
      this.initAudio();
      if (!this.audioCtx) return;

      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);

      gain.gain.setValueAtTime(0.12, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch (e) {
      // Audio fallback
    }
  }

  playShiftSound() {
    this.playTone(440, 'sine', 0.12);
  }

  playReduceSound() {
    this.playTone(554.37, 'triangle', 0.18);
    setTimeout(() => this.playTone(659.25, 'sine', 0.22), 60);
  }

  playErrorSound() {
    this.playTone(220, 'sawtooth', 0.35);
  }

  playAcceptSound() {
    [523.25, 659.25, 783.99, 1046.50].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 'triangle', 0.35), idx * 80);
    });
  }

  toggleAudio() {
    this.audioEnabled = !this.audioEnabled;
    const btn = document.getElementById('btn-opp-sound');
    if (btn) {
      btn.textContent = this.audioEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF';
    }
  }

  // Imports expression from current active code editor
  importFromEditor() {
    const editor = document.getElementById('code-editor');
    const code = editor ? editor.value : '';
    if (window.oppParser) {
      const extracted = window.oppParser.extractExpressionFromCode(code);
      this.loadExpression(extracted);
    }
  }

  // Loads expression into parser and resets student step state
  loadExpression(expr) {
    this.currentExpression = expr.trim();
    this.showingRepaired = false;
    this.comparedCoord = null;
    this.stepIndex = 0;

    const inputEl = document.getElementById('opp-expression-input');
    if (inputEl) inputEl.value = this.currentExpression;

    if (window.oppParser) {
      this.parseResult = window.oppParser.parse(this.currentExpression, this.selectedGrammarId);
      this.repairedResult = window.oppParser.parseWithPanicRecovery(this.currentExpression, this.selectedGrammarId);
    }

    this.render();
  }

  // Single Unified Action Button: Advances step, compares symbol, updates stack, and builds tree automatically!
  nextStep() {
    if (!this.parseResult || !this.parseResult.steps) return;
    if (this.stepIndex < this.parseResult.steps.length - 1) {
      this.stepIndex++;
      this.comparedCoord = null;
      this.onStepChanged();
    } else {
      // Reached end
      const curStep = this.getCurrentStep();
      if (curStep && curStep.isSuccess) {
        this.playAcceptSound();
      } else if (curStep && curStep.isError) {
        this.playErrorSound();
      }
    }
  }

  // Alias for compatibility
  stepAndBuildNode() {
    this.nextStep();
  }

  // Highlights comparison in ORT matrix
  compareNext() {
    const curStep = this.getCurrentStep();
    if (curStep && curStep.tableCoord) {
      this.highlightORTCell(curStep.tableCoord);
    }
  }

  stepBackward() {
    if (this.stepIndex > 0) {
      this.stepIndex--;
      this.comparedCoord = null;
      this.showingRepaired = false;
      this.onStepChanged();
    }
  }

  reset() {
    this.stepIndex = 0;
    this.comparedCoord = null;
    this.showingRepaired = false;
    this.onStepChanged();
  }

  onStepChanged() {
    const curStep = this.getCurrentStep();
    if (!curStep) return;

    if (curStep.action.startsWith('SHIFT')) {
      this.playShiftSound();
    } else if (curStep.action.startsWith('REDUCE')) {
      this.playReduceSound();
    } else if (curStep.isError) {
      this.playErrorSound();
    } else if (curStep.isSuccess) {
      this.playAcceptSound();
    }

    this.renderTraceBar();
    this.renderStack();
    this.highlightORTCell(curStep.tableCoord);
    this.renderBottomUpTree();
    this.renderErrorPanel();
    this.updateHintInstruction();
  }

  updateHintInstruction() {
    const banner = document.getElementById('opp-interaction-hint');
    const curStep = this.getCurrentStep();
    if (!banner || !curStep) return;

    if (curStep.isSuccess) {
      banner.innerHTML = `<span style="color: #86efac;">✓ Derivation Completed:</span> All input tokens consumed into canonical expression tree!`;
      banner.style.borderColor = '#22c55e';
    } else if (curStep.isError) {
      banner.innerHTML = `<span style="color: #fca5a5;">❌ Syntax Fault:</span> ${curStep.errorTitle || 'Invalid Expression'}. Click <strong>"✓ Apply Panic-Mode Fix"</strong> to repair!`;
      banner.style.borderColor = '#f43f5e';
    } else {
      banner.innerHTML = `<strong>Step ${this.stepIndex + 1}:</strong> ${curStep.calculation || curStep.action} &bull; Click <strong>"▶ Next Step"</strong> <span class="opp-hotkey-badge">Space</span> to proceed.`;
      banner.style.borderColor = '#fb7185';
    }
  }

  getCurrentStep() {
    if (!this.parseResult || !this.parseResult.steps) return null;
    return this.parseResult.steps[this.stepIndex] || null;
  }

  // 1-Click Panic Mode Fix & Show Repaired Tree
  applyFixAndShowRepaired() {
    if (!this.repairedResult || !this.repairedResult.fixedExpression) return;
    this.showingRepaired = true;
    this.playAcceptSound();

    // Re-render tree showing repaired AST
    this.renderBottomUpTree();

    const banner = document.getElementById('opp-interaction-hint');
    if (banner) {
      banner.innerHTML = `<span style="color: #86efac;">✅ Panic-Mode Synchronization Applied:</span> Repaired expression <code>${this.repairedResult.fixedExpression}</code> derived successfully!`;
      banner.style.borderColor = '#22c55e';
    }
  }

  // Zoom and Centering Controls
  zoomIn() {
    this.zoomLevel = Math.min(1.8, Math.round((this.zoomLevel + 0.15) * 100) / 100);
    this.applyZoom();
  }

  zoomOut() {
    this.zoomLevel = Math.max(0.4, Math.round((this.zoomLevel - 0.15) * 100) / 100);
    this.applyZoom();
  }

  resetZoom() {
    this.zoomLevel = 1.0;
    this.applyZoom();
  }

  applyZoom() {
    const container = document.getElementById('opp-tree-inner');
    const display = document.getElementById('opp-tree-zoom-val');
    if (container) {
      container.style.transform = `scale(${this.zoomLevel})`;
    }
    if (display) {
      display.textContent = `${Math.round(this.zoomLevel * 100)}%`;
    }
  }

  // Master Screen Render
  render() {
    const container = document.getElementById('screen-opp-content');
    if (!container) return;

    const parser = window.oppParser;
    const grammars = (parser && parser.grammars) ? parser.grammars : (window.FAMOUS_OPERATOR_GRAMMARS || {});
    const curGrammar = grammars[this.selectedGrammarId] || {
      id: 'classic',
      name: 'Classic Arithmetic (E -> E + E | E * E | id)',
      bnf: 'E -> E + E | E * E | ( E ) | id',
      icon: '📐',
      desc: 'Classic textbook operator grammar: * takes precedence over +',
      presets: [
        { label: '5 + 9 * 8', expr: '5 + 9 * 8' },
        { label: 'id + id * id', expr: 'id + id * id' }
      ]
    };

    const isAccepted = this.parseResult && this.parseResult.isAccepted;
    const lastStep = this.parseResult && this.parseResult.steps ? this.parseResult.steps[this.parseResult.steps.length - 1] : null;
    const isError = lastStep && lastStep.isError;

    let statusPill = '';
    if (isAccepted) {
      statusPill = `<span style="background: rgba(34, 197, 94, 0.2); color: #86efac; border: 1px solid rgba(34, 197, 94, 0.4); padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 11.5px;">✅ ACCEPTED by Grammar</span>`;
    } else if (isError) {
      statusPill = `<span style="background: rgba(239, 68, 68, 0.2); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.4); padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 11.5px;">❌ REJECTED (Syntax Fault)</span>`;
    } else {
      statusPill = `<span style="background: rgba(56, 189, 248, 0.2); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.4); padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 11.5px;">Deriving Grammar...</span>`;
    }

    const grammarOptionsHTML = Object.values(grammars).map(g => 
      `<option value="${g.id}" ${g.id === this.selectedGrammarId ? 'selected' : ''}>${g.icon} ${g.name}</option>`
    ).join('');

    const presetsHTML = (curGrammar.presets || []).map(p => `
      <button class="cyber-pill" style="cursor: pointer; font-size: 11.5px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); color: #cbd5e1;" onclick="oppUIController.loadExpression('${p.expr}')" title="${p.desc || p.label}">
        ${p.label}
      </button>
    `).join('');

    container.innerHTML = `
      <!-- TOP CONTROL DECK: Famous Operator Grammar Selector & Expression Input -->
      <div class="card-glass-surface" style="padding: 14px 18px; margin-bottom: 12px;">
        <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px;">
          <div style="display: flex; align-items: center; gap: 10px;">
            <span style="font-size: 20px;">⚡</span>
            <div>
              <h3 style="font-size: 15px; font-weight: 800; color: #fff; margin: 0;">
                Operator Precedence Parser (OPP) & Famous Grammars Lab
              </h3>
              <div style="font-size: 11.5px; color: var(--text-muted); margin-top: 2px;">
                Bottom-Up Shift-Reduce Parsing with Precedence Relation (ORT) Matrix & Derivation Tree
              </div>
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 8px;">
            <label style="font-size: 11px; font-weight: 800; color: var(--peach-primary); text-transform: uppercase;">Grammar:</label>
            <select id="opp-grammar-select" class="cyber-select" onchange="oppUIController.setGrammar(this.value)" style="font-size: 12px; padding: 4px 10px;">
              ${grammarOptionsHTML}
            </select>
            <button class="btn-cyber-primary" style="font-size: 11px; padding: 5px 10px; background: rgba(251, 113, 133, 0.25);" onclick="oppUIController.importFromEditor()">
              📥 Import Code
            </button>
            <button class="btn-cyber-secondary" id="btn-opp-sound" onclick="oppUIController.toggleAudio()" style="font-size: 11px; padding: 5px 8px;">
              ${this.audioEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF'}
            </button>
          </div>
        </div>

        <!-- Grammar Production Rule Display Bar -->
        <div style="background: rgba(0,0,0,0.25); border: 1px solid var(--border-glass); border-radius: 8px; padding: 10px 14px; margin-bottom: 12px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px;">
          <div>
            <div style="font-size: 11px; text-transform: uppercase; color: var(--peach-primary); font-weight: 800; margin-bottom: 2px;">
              ${curGrammar.icon} Selected Operator Grammar Production Rules:
            </div>
            <code style="font-size: 13.5px; color: #38bdf8; font-weight: 700; font-family: var(--font-mono);">
              ${curGrammar.bnf}
            </code>
            <div style="font-size: 11.5px; color: var(--text-muted); margin-top: 2px;">
              ${curGrammar.desc}
            </div>
          </div>
          <div>${statusPill}</div>
        </div>

        <!-- Expression Input & Action -->
        <div style="display: flex; gap: 8px; align-items: center;">
          <input type="text" id="opp-expression-input" class="cyber-input" style="flex: 1; font-family: var(--font-mono); font-size: 13.5px;" value="${this.currentExpression}" placeholder="Write expression (e.g. 5 + 9 * 8 or id + id * id)...">
          <button class="btn-cyber-primary" style="padding: 7px 18px; font-size: 12px;" onclick="oppUIController.loadExpression(document.getElementById('opp-expression-input').value)">
            🚀 Parse Expression
          </button>
        </div>

        <!-- Quick Preset Buttons -->
        <div style="display: flex; gap: 6px; align-items: center; margin-top: 10px; flex-wrap: wrap;">
          <span style="font-size: 11px; color: var(--text-muted); font-weight: 700;">Grammar Presets:</span>
          ${presetsHTML}
        </div>
      </div>

      <!-- Real-Time Trace Action Strip -->
      <div id="opp-trace-strip" style="margin-bottom: 12px;">
        <!-- Rendered by renderTraceBar -->
      </div>

      <!-- 3-PANEL UNIFIED STAGE: Stack (Left) + ORT Matrix (Center) + Centered Tree (Right) -->
      <div class="opp-stage-grid">
        
        <!-- PANEL 1: SHIFT-REDUCE STACK (Anchor $ at base, items stack upward!) -->
        <div class="card-glass-surface" style="padding: 14px; display: flex; flex-direction: column;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <strong style="color: var(--peach-primary); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">
              📥 Shift-Reduce Stack
            </strong>
            <small style="color: var(--text-muted); font-size: 10.5px;">LIFO Tower</small>
          </div>
          
          <div id="opp-stack-tower" class="opp-stack-container" style="flex: 1; min-height: 340px; max-height: 440px; overflow-y: auto; display: flex; flex-direction: column-reverse; justify-content: flex-start; gap: 6px; padding: 12px; background: #08030b; border-radius: 10px; border: 1px dashed rgba(251, 113, 133, 0.35); position: relative;">
            <!-- Rendered by renderStack: Index 0 ($) at bottom, new symbols stack ABOVE -->
          </div>

          <div style="margin-top: 8px; font-size: 11px; color: var(--text-muted); text-align: center;">
            Base: <code>$</code> at bottom &bull; Symbols stack upward
          </div>
        </div>

        <!-- PANEL 2: OPERATOR RELATION TABLE (ORT) MATRIX -->
        <div class="card-glass-surface" style="padding: 14px; display: flex; flex-direction: column;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <strong style="color: var(--peach-primary); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">
              📊 Operator Relation Table (ORT Matrix)
            </strong>
            <small style="color: #ffaa90; font-size: 10.5px;">&lt; Shift | &gt; Reduce | = Match</small>
          </div>

          <div id="opp-ort-matrix-box" style="flex: 1; overflow-x: auto; display: flex; align-items: center; justify-content: center; background: #08030b; border-radius: 10px; padding: 10px; border: 1px solid rgba(255, 255, 255, 0.05);">
            <!-- Rendered by renderORTMatrix -->
          </div>

          <div style="margin-top: 8px; font-size: 11px; color: var(--text-muted); text-align: center;">
            Row = Stack Top &bull; Col = Lookahead &bull; Blank = Fault
          </div>
        </div>

        <!-- PANEL 3: INTERACTIVE CENTERED BOTTOM-UP PARSE TREE VIEWPORT -->
        <div class="card-glass-surface" style="padding: 14px; display: flex; flex-direction: column;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <strong style="color: var(--peach-primary); font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">
                🌳 Bottom-Up Parse Tree
              </strong>
              <span id="opp-tree-status-badge" class="cyber-pill green" style="font-size: 10px; padding: 2px 6px;">
                Derivation View
              </span>
            </div>
            <small style="color: var(--text-muted); font-size: 10.5px;">Built node-by-node</small>
          </div>

          <!-- Centered Tree Viewport -->
          <div id="opp-tree-viewport" class="opp-centered-tree-viewport">
            <div id="opp-tree-inner" class="opp-tree-canvas-inner" style="transform: scale(${this.zoomLevel});">
              <!-- Rendered by renderBottomUpTree -->
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; align-items: center; margin-top: 8px; gap: 4px;">
            <button class="tree-zoom-btn" onclick="oppUIController.zoomIn()" title="Zoom In">+</button>
            <button class="tree-zoom-btn" onclick="oppUIController.zoomOut()" title="Zoom Out">-</button>
            <button class="tree-zoom-btn" onclick="oppUIController.resetZoom()" title="Center & Reset Zoom">🎯 Center</button>
          </div>
        </div>

      </div>

      <!-- DOCKED STUDENT ACTION CONSOLE: Just ONE single button for compare & build tree! -->
      <div class="card-glass-surface opp-sticky-action-console">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
          <!-- Single Unified Primary Action Button -->
          <div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
            <button class="btn-cyber-primary" style="font-size: 13px; font-weight: 800; padding: 7px 22px; background: linear-gradient(135deg, #ffaa90, #f43f5e); box-shadow: 0 4px 16px rgba(255, 170, 144, 0.45);" onclick="oppUIController.nextStep()" title="Advance to Next Step (Compare, Stack & Build Tree) [Key: Space or Enter]">
              ▶ Next Step <span class="opp-hotkey-badge">Space</span>
            </button>
            <button class="btn-cyber-secondary" style="font-size: 11.5px; padding: 6px 12px;" onclick="oppUIController.stepBackward()" title="Step Backward [Key: ←]">
              ◀ Back <span class="opp-hotkey-badge">←</span>
            </button>
            <button class="btn-cyber-secondary" style="font-size: 11.5px; padding: 6px 12px;" onclick="oppUIController.reset()" title="Reset to Step 1 [Key: R]">
              ↺ Reset <span class="opp-hotkey-badge">R</span>
            </button>
          </div>

          <!-- Step Counter & Viewport Controls -->
          <div style="display: flex; gap: 6px; align-items: center;">
            <span id="opp-step-counter-badge" class="cyber-pill purple" style="font-size: 11px; padding: 4px 10px;">
              Step ${this.stepIndex + 1} / ${this.parseResult ? this.parseResult.steps.length : 1}
            </span>
            <button class="tree-zoom-btn" onclick="oppUIController.zoomIn()" title="Zoom In">+</button>
            <button class="tree-zoom-btn" onclick="oppUIController.zoomOut()" title="Zoom Out">-</button>
            <button class="tree-zoom-btn" onclick="oppUIController.resetZoom()" title="Center & Reset Zoom">🎯 Center</button>
            <span id="opp-tree-zoom-val" style="font-size: 10.5px; font-family: var(--font-mono); color: #ffaa90; min-width: 32px; text-align: center;">100%</span>
          </div>
        </div>

        <!-- Real-time Hint Strip -->
        <div id="opp-interaction-hint" style="margin-top: 6px; padding: 5px 10px; background: rgba(15, 6, 18, 0.7); border-radius: 6px; border-left: 3px solid #fb7185; font-size: 11.5px; font-family: var(--font-mono); color: #e2e8f0;">
          Step ${this.stepIndex + 1}: Click <strong>"▶ Next Step"</strong> <span class="opp-hotkey-badge">Space</span> to advance derivation.
        </div>
      </div>

      <!-- ERROR & PANIC-MODE AUTO-REPAIR SECTION -->
      <div id="opp-error-panel" style="margin-top: 14px;">
        <!-- Rendered conditionally -->
      </div>
    `;

    this.renderTraceBar();
    this.renderStack();
    this.renderORTMatrix();
    this.renderBottomUpTree();
    this.renderErrorPanel();
  }

  // Renders the real-time action trace strip
  renderTraceBar() {
    const container = document.getElementById('opp-trace-strip');
    const counterBadge = document.getElementById('opp-step-counter-badge');
    const curStep = this.getCurrentStep();
    if (!container || !curStep) return;

    if (counterBadge && this.parseResult) {
      counterBadge.textContent = `Step ${this.stepIndex + 1} / ${this.parseResult.steps.length}`;
    }

    let statusPill = `<span class="confidence-badge" style="background: rgba(251, 113, 133, 0.25); color: #fda4af;">${curStep.action}</span>`;
    if (curStep.isSuccess) {
      statusPill = `<span class="confidence-badge confidence-high">✓ PARSE ACCEPTED</span>`;
    } else if (curStep.isError) {
      statusPill = `<span class="confidence-badge" style="background: rgba(239, 68, 68, 0.3); color: #fca5a5;">❌ BLANK CELL SYNTAX FAULT</span>`;
    }

    container.innerHTML = `
      <div style="background: rgba(20, 10, 24, 0.85); border: 1px solid rgba(251, 113, 133, 0.3); border-radius: 10px; padding: 12px 16px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px;">
        <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
          ${statusPill}
          <div style="font-family: var(--font-mono); font-size: 12.5px; color: #fff;">
            <span style="color: var(--text-muted);">Stack:</span> <strong style="color: #ffaa90;">${curStep.stackStr}</strong>
            <span style="color: var(--text-muted); margin: 0 6px;">|</span>
            <span style="color: var(--text-muted);">Lookahead Input:</span> <strong style="color: #38bdf8;">${curStep.inputStr || '$'}</strong>
          </div>
        </div>

        <div style="font-family: var(--font-mono); font-size: 12px; color: #cbd5e1;">
          ${curStep.calculation || ''}
        </div>
      </div>
    `;
  }

  // Renders the animated Shift-Reduce Stack with error pulsing
  renderStack() {
    const container = document.getElementById('opp-stack-tower');
    const curStep = this.getCurrentStep();
    if (!container || !curStep) return;

    const stackItems = curStep.stack || [];
    if (stackItems.length === 0) {
      container.innerHTML = '<span style="color: var(--text-muted); font-size: 12px; margin: auto;">Stack empty</span>';
      return;
    }

    container.innerHTML = stackItems.map((item, idx) => {
      const isTop = idx === stackItems.length - 1;
      const isError = isTop && curStep.isError;
      const isNonTerminal = item.symbol === 'E';

      let blockClass = 'opp-stack-block';
      if (isNonTerminal) blockClass += ' opp-stack-nonterminal';
      if (isTop) blockClass += ' opp-stack-top';
      if (isError) blockClass += ' opp-stack-error';

      return `
        <div class="${blockClass}">
          <span style="font-weight: 800; font-family: var(--font-mono); font-size: 14px;">${item.display || item.symbol}</span>
          <span style="font-size: 10px; text-transform: uppercase; background: rgba(0,0,0,0.3); padding: 2px 6px; border-radius: 4px;">
            ${isNonTerminal ? 'Non-Terminal (E)' : (item.symbol === '$' ? 'Base Marker' : 'Terminal')}
          </span>
        </div>
      `;
    }).join('');
  }

  // Renders the Operator Relation Table (ORT Matrix)
  renderORTMatrix() {
    const container = document.getElementById('opp-ort-matrix-box');
    if (!container || !window.oppParser) return;

    const terminals = window.oppParser.terminals;
    const table = window.oppParser.ortTable;

    let tableHTML = `
      <table class="ort-matrix-table" style="font-size: 11px; border-collapse: separate; border-spacing: 3px;">
        <thead>
          <tr>
            <th style="padding: 4px; color: var(--text-muted); font-size: 10px;">Top \\ Next</th>
            ${terminals.map(t => `<th style="padding: 4px 6px; color: #ffaa90; font-family: var(--font-mono); font-size: 11px;">${t}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
    `;

    terminals.forEach(rowT => {
      tableHTML += `<tr><th style="padding: 4px 6px; color: #ffaa90; font-family: var(--font-mono); font-size: 11px;">${rowT}</th>`;
      terminals.forEach(colT => {
        const rel = table[rowT] ? table[rowT][colT] : null;
        let displayRel = rel || '--';
        if (rel === 'accept') displayRel = 'ACC';

        tableHTML += `
          <td id="ort-cell-${rowT}-${colT}" class="ort-cell" style="padding: 5px 7px; text-align: center; font-family: var(--font-mono); font-weight: bold; border-radius: 4px; color: ${rel ? '#e2e8f0' : 'rgba(255,255,255,0.2)'};">
            ${displayRel}
          </td>
        `;
      });
      tableHTML += `</tr>`;
    });

    tableHTML += `</tbody></table>`;
    container.innerHTML = tableHTML;

    const curStep = this.getCurrentStep();
    if (curStep && curStep.tableCoord) {
      this.highlightORTCell(this.comparedCoord || curStep.tableCoord);
    }
  }

  // Highlights active cell in the live ORT Matrix
  highlightORTCell(coord) {
    if (!coord) return;
    document.querySelectorAll('.ort-cell').forEach(c => {
      c.classList.remove('active-cell', 'error-cell');
    });

    const target = document.getElementById(`ort-cell-${coord.row}-${coord.col}`);
    const curStep = this.getCurrentStep();
    if (target) {
      if (curStep && curStep.isError) {
        target.classList.add('error-cell');
      } else {
        target.classList.add('active-cell');
      }
    }
  }

  // Renders the Bottom-Up Parse Tree in the centered viewport
  renderBottomUpTree() {
    const container = document.getElementById('opp-tree-inner');
    const statusBadge = document.getElementById('opp-tree-status-badge');
    const curStep = this.getCurrentStep();
    if (!container) return;

    let activeForest = [];
    let isRepairedView = false;

    if (this.showingRepaired && this.repairedResult && this.repairedResult.repaired) {
      activeForest = [this.repairedResult.repaired.finalTree];
      isRepairedView = true;
      if (statusBadge) {
        statusBadge.className = 'cyber-pill green';
        statusBadge.textContent = '✅ Repaired Canonical AST';
      }
    } else if (curStep && curStep.treeForest) {
      activeForest = curStep.treeForest;
      if (statusBadge) {
        if (curStep.isSuccess) {
          statusBadge.className = 'cyber-pill green';
          statusBadge.textContent = '✓ Derivation Complete';
        } else if (curStep.isError) {
          statusBadge.className = 'cyber-pill';
          statusBadge.style.background = 'rgba(239, 68, 68, 0.25)';
          statusBadge.style.color = '#fca5a5';
          statusBadge.textContent = '❌ Syntax Fault Node Present';
        } else {
          statusBadge.className = 'cyber-pill purple';
          statusBadge.textContent = `Deriving Node (Step ${this.stepIndex + 1})`;
        }
      }
    }

    if (!activeForest || activeForest.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; color: var(--text-muted); padding: 40px 20px;">
          <div style="font-size: 32px; margin-bottom: 8px;">🌱</div>
          <div style="font-size: 13.5px; font-weight: bold; color: #e2e8f0;">Tree Derivation Base Ready</div>
          <p style="font-size: 11.5px; max-width: 280px; margin: 4px auto 0;">
            Click <strong>"🔨 2. Step & Build Node"</strong> to shift leaves and reduce grammar handles into nodes.
          </p>
        </div>
      `;
      return;
    }

    // Build hierarchical HTML tree from forest roots
    let forestHTML = activeForest.map(node => `
      <ul style="display: flex; justify-content: center; list-style-type: none; padding: 0; margin: 0 10px;">
        ${this.renderNodeToHTML(node, isRepairedView)}
      </ul>
    `).join('');

    container.innerHTML = `
      <div class="css-tree" style="display: flex; justify-content: center; align-items: flex-start; padding: 20px;">
        ${forestHTML}
      </div>
    `;
  }

  // Recursive renderer for parse tree nodes
  renderNodeToHTML(node, isRepaired = false) {
    if (!node) return '';

    let nodeClass = 'tree-node bloom-anim';
    if (node.isError) {
      nodeClass += ' status-error';
    } else if (isRepaired) {
      nodeClass += ' status-ok highlight-fixed';
    } else if (node.isLeaf) {
      nodeClass += ' status-ok';
    } else {
      nodeClass += ' status-ok';
    }

    let nodeTitle = node.label || 'E';
    let nodeVal = node.display !== node.label ? node.display : '';

    let errorBadge = '';
    if (node.isError) {
      nodeTitle = '❌ Syntax Error';
      nodeVal = node.display || 'Cannot be parsed further';
      errorBadge = `<span class="tree-node-badge" style="background: #ef4444; color: #fff; font-weight: 800; font-size: 10px;">Cannot be parsed further</span>`;
    }

    let html = `
      <li style="list-style-type: none; text-align: center; position: relative; padding: 18px 8px 0 8px;">
        <div class="${nodeClass}">
          <span class="tree-node-title">${nodeTitle}</span>
          ${nodeVal ? `<span class="tree-node-value" style="font-size: 11px; color: #ffaa90;">${nodeVal}</span>` : ''}
          ${errorBadge}
        </div>
    `;

    if (node.children && node.children.length > 0) {
      html += `<ul style="display: flex; justify-content: center; list-style-type: none; padding-top: 18px; margin: 0; padding-left: 0;">`;
      node.children.forEach(child => {
        html += this.renderNodeToHTML(child, isRepaired);
      });
      html += `</ul>`;
    }

    html += `</li>`;
    return html;
  }

  // Renders the Diagnostic & Panic-Mode Auto-Repair Card
  renderErrorPanel() {
    const container = document.getElementById('opp-error-panel');
    const curStep = this.getCurrentStep();
    if (!container) return;

    if (!curStep || !curStep.isError) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = `
      <div class="card-glass-surface" style="padding: 16px 20px; border-color: rgba(244, 63, 94, 0.45); background: rgba(50, 10, 22, 0.85); box-shadow: 0 0 25px rgba(244, 63, 94, 0.25);">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; margin-bottom: 12px;">
          <div>
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 22px;">⚠️</span>
              <h4 style="font-size: 15px; font-weight: 800; color: #fecdd3;">
                ${curStep.errorTitle}
              </h4>
            </div>
            <div style="font-size: 12.5px; color: #fda4af; margin-top: 4px; line-height: 1.5;">
              ${curStep.errorReason}
            </div>
          </div>

          <button class="btn-cyber-primary" style="font-size: 12.5px; padding: 8px 18px; background: linear-gradient(135deg, #10b981, #059669); border-color: #34d399;" onclick="oppUIController.applyFixAndShowRepaired()">
            ✓ Apply Panic-Mode Fix & Show Repaired Tree
          </button>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: rgba(15, 4, 8, 0.6); padding: 10px 14px; border-radius: 8px; font-size: 12px; font-family: var(--font-mono);">
          <div>
            <span style="color: #94a3b8;">Broken Expression:</span>
            <div style="color: #fca5a5; font-weight: bold; margin-top: 2px;">${this.currentExpression}</div>
          </div>
          <div>
            <span style="color: #94a3b8;">Proposed Panic-Mode Repair:</span>
            <div style="color: #86efac; font-weight: bold; margin-top: 2px;">${curStep.suggestedFix}</div>
          </div>
        </div>
      </div>
    `;
  }
}

// Global OPP UI singleton
if (typeof window !== 'undefined') {
  window.oppUIController = new OPPUIController();
}
