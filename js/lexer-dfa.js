/**
 * FixLang - Interactive DFA State Machine Visualizer (lexer-dfa.js)
 * 
 * Visualizes Phase 1 Lexical Scanner as a live Deterministic Finite Automaton (DFA):
 * - States: S0 (Start), S1 (In_Ident), S2 (In_Number), S3 (In_Float), S4 (In_Op), S5 (In_String), S6 (Accepting), Trap (Error)
 * - Animated glowing particle traveling along transition edges delta(state, char)
 * - Step-by-step character scanner
 * - Transition table lookup display
 */

class LexerDFAVisualizer {
  constructor() {
    this.sourceText = 'total = 42 + 3.14';
    this.charIndex = 0;
    this.currentState = 'S0_START';
    this.lastTransition = null;
    this.isPlaying = false;
    this.playTimer = null;
    this.emittedTokens = [];

    // DFA State Positions on 2D/3D Canvas (Normalized x, y coordinates)
    this.states = {
      'S0_START':    { x: 70,  y: 160, label: 'S0: START', isAccept: false, isStart: true },
      'S1_IDENT':    { x: 230, y: 70,  label: 'S1: IDENT', isAccept: true, tokenType: 'NAME' },
      'S2_NUMBER':   { x: 230, y: 250, label: 'S2: NUMBER', isAccept: true, tokenType: 'INT' },
      'S3_FLOAT':    { x: 390, y: 250, label: 'S3: FLOAT', isAccept: true, tokenType: 'FLOAT' },
      'S4_OPERATOR': { x: 230, y: 160, label: 'S4: OP', isAccept: true, tokenType: 'OP' },
      'S5_STRING':   { x: 390, y: 70,  label: 'S5: STRING', isAccept: true, tokenType: 'STR' },
      'S_TRAP':      { x: 390, y: 160, label: 'TRAP: ERROR', isAccept: false, isTrap: true }
    };
  }

  // Transitions: delta(currentState, char) -> nextState
  getNextState(state, ch) {
    if (state === 'S0_START') {
      if (/[a-zA-Z_]/.test(ch)) return { next: 'S1_IDENT', label: '[a-zA-Z_]' };
      if (/[0-9]/.test(ch)) return { next: 'S2_NUMBER', label: '[0-9]' };
      if (['+', '-', '*', '/', '=', '<', '>', ':', '(', ')', '[', ']'].includes(ch)) return { next: 'S4_OPERATOR', label: 'operator' };
      if (ch === '"' || ch === "'") return { next: 'S5_STRING', label: 'quote' };
      if (/\s/.test(ch)) return { next: 'S0_START', label: 'whitespace' };
      return { next: 'S_TRAP', label: 'illegal char' };
    }

    if (state === 'S1_IDENT') {
      if (/[a-zA-Z0-9_]/.test(ch)) return { next: 'S1_IDENT', label: '[a-zA-Z0-9_]' };
      // Terminal boundary reached -> Accept and reset
      return { next: 'ACCEPT_RESET', label: 'delimiter' };
    }

    if (state === 'S2_NUMBER') {
      if (/[0-9]/.test(ch)) return { next: 'S2_NUMBER', label: '[0-9]' };
      if (ch === '.') return { next: 'S3_FLOAT', label: "'.'" };
      return { next: 'ACCEPT_RESET', label: 'delimiter' };
    }

    if (state === 'S3_FLOAT') {
      if (/[0-9]/.test(ch)) return { next: 'S3_FLOAT', label: '[0-9]' };
      return { next: 'ACCEPT_RESET', label: 'delimiter' };
    }

    if (state === 'S4_OPERATOR') {
      if (['=', '>'].includes(ch)) return { next: 'S4_OPERATOR', label: 'comp op' };
      return { next: 'ACCEPT_RESET', label: 'delimiter' };
    }

    if (state === 'S5_STRING') {
      if (ch === '"' || ch === "'") return { next: 'ACCEPT_RESET', label: 'close quote' };
      return { next: 'S5_STRING', label: 'any char' };
    }

    return { next: 'S_TRAP', label: 'trap' };
  }

  stepChar() {
    if (this.charIndex >= this.sourceText.length) {
      this.pause();
      return;
    }

    const ch = this.sourceText[this.charIndex];
    const trans = this.getNextState(this.currentState, ch);

    if (trans.next === 'ACCEPT_RESET') {
      // Token accepted, loop back to start with current char
      this.emittedTokens.push({ state: this.currentState, char: ch });
      this.currentState = 'S0_START';
      // Re-evaluate current char from S0
      const restartTrans = this.getNextState('S0_START', ch);
      this.lastTransition = { from: 'S0_START', to: restartTrans.next, char: ch, label: restartTrans.label };
      this.currentState = restartTrans.next;
    } else {
      this.lastTransition = { from: this.currentState, to: trans.next, char: ch, label: trans.label };
      this.currentState = trans.next;
    }

    this.charIndex++;
    this.drawCanvas();
    this.updateControlsUI();
  }

  init() {
    this.drawCanvas();
    this.updateControlsUI();
  }

  setStream(str) {
    this.reset(str);
  }

  step() {
    this.stepChar();
  }

  reset(newText = null) {
    this.pause();
    if (newText !== null) this.sourceText = newText;
    this.charIndex = 0;
    this.currentState = 'S0_START';
    this.lastTransition = null;
    this.emittedTokens = [];
    this.drawCanvas();
    this.updateControlsUI();
  }

  togglePlay() {
    if (this.isPlaying) {
      this.pause();
    } else {
      this.play();
    }
  }

  play() {
    this.isPlaying = true;
    const btn = document.getElementById('btn-dfa-play');
    if (btn) btn.textContent = '⏸ Pause';

    if (this.charIndex >= this.sourceText.length) {
      this.reset();
    }

    this.playTimer = setInterval(() => {
      if (this.charIndex < this.sourceText.length) {
        this.stepChar();
      } else {
        this.pause();
      }
    }, 450);
  }

  pause() {
    this.isPlaying = false;
    if (this.playTimer) {
      clearInterval(this.playTimer);
      this.playTimer = null;
    }
    const btn = document.getElementById('btn-dfa-play');
    if (btn) btn.textContent = '▶ Scan Animation';
  }

  drawCanvas() {
    const canvas = document.getElementById('dfa-state-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high-DPI
    const width = canvas.clientWidth || 540;
    const height = 320;
    canvas.width = width;
    canvas.height = height;

    // Clear Background
    ctx.clearRect(0, 0, width, height);

    // 1. Draw Transition Arrows
    this.drawTransitions(ctx);

    // 2. Draw State Circles
    Object.entries(this.states).forEach(([stateKey, s]) => {
      const isActive = this.currentState === stateKey;
      const radius = 28;

      // Outer glow for active state
      if (isActive) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, radius + 8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 170, 144, 0.35)';
        ctx.fill();
      }

      // Circle Body
      ctx.beginPath();
      ctx.arc(s.x, s.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? 'rgba(251, 113, 133, 0.85)' : 'rgba(38, 22, 44, 0.85)';
      ctx.fill();

      // Border (Double border for accepting states)
      ctx.lineWidth = isActive ? 3 : 2;
      ctx.strokeStyle = s.isTrap ? '#f43f5e' : (s.isAccept ? '#34d399' : '#ffaa90');
      ctx.stroke();

      if (s.isAccept) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, radius - 4, 0, Math.PI * 2);
        ctx.strokeStyle = s.isTrap ? '#f43f5e' : '#34d399';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // State Label
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10.5px Plus Jakarta Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.label, s.x, s.y);
    });

    // 3. Draw Traveling Particle along Active Transition
    if (this.lastTransition && this.states[this.lastTransition.from] && this.states[this.lastTransition.to]) {
      const fromS = this.states[this.lastTransition.from];
      const toS = this.states[this.lastTransition.to];
      
      const midX = (fromS.x + toS.x) / 2;
      const midY = (fromS.y + toS.y) / 2;

      ctx.beginPath();
      ctx.arc(midX, midY, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffaa90';
      ctx.shadowColor = '#fb7185';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  drawTransitions(ctx) {
    const edges = [
      { from: 'S0_START', to: 'S1_IDENT', label: '[a-z]' },
      { from: 'S0_START', to: 'S2_NUMBER', label: '[0-9]' },
      { from: 'S0_START', to: 'S4_OPERATOR', label: 'op' },
      { from: 'S0_START', to: 'S5_STRING', label: 'quote' },
      { from: 'S2_NUMBER', to: 'S3_FLOAT', label: "'.'" },
      { from: 'S0_START', to: 'S_TRAP', label: 'other' }
    ];

    edges.forEach(e => {
      const s1 = this.states[e.from];
      const s2 = this.states[e.to];
      if (!s1 || !s2) return;

      const isCurrentEdge = this.lastTransition && this.lastTransition.from === e.from && this.lastTransition.to === e.to;

      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(s2.x, s2.y);
      ctx.strokeStyle = isCurrentEdge ? '#ffaa90' : 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = isCurrentEdge ? 2.5 : 1;
      ctx.stroke();

      // Label on edge
      const midX = (s1.x + s2.x) / 2;
      const midY = (s1.y + s2.y) / 2 - 6;
      ctx.fillStyle = isCurrentEdge ? '#ffaa90' : 'rgba(255, 255, 255, 0.4)';
      ctx.font = '9px JetBrains Mono, monospace';
      ctx.fillText(e.label, midX, midY);
    });
  }

  updateControlsUI() {
    const charEl = document.getElementById('dfa-cur-char');
    const stateEl = document.getElementById('dfa-cur-state');
    const streamEl = document.getElementById('dfa-source-preview');

    if (stateEl) {
      stateEl.textContent = this.currentState;
      stateEl.style.color = this.currentState === 'S_TRAP' ? '#f43f5e' : '#ffaa90';
    }

    if (charEl) {
      const cur = this.charIndex > 0 ? this.sourceText[this.charIndex - 1] : 'None';
      charEl.textContent = cur === ' ' ? 'SPACE' : `'${cur}'`;
    }

    if (streamEl) {
      let html = '';
      for (let i = 0; i < this.sourceText.length; i++) {
        const isPast = i < this.charIndex - 1;
        const isCurrent = i === this.charIndex - 1;
        let color = '#94a3b8';
        if (isCurrent) color = '#ffaa90';
        if (isPast) color = '#34d399';

        html += `<span style="color: ${color}; ${isCurrent ? 'font-weight: 800; background: rgba(255,170,144,0.3); padding: 1px 4px; border-radius: 3px;' : ''}">${this.sourceText[i]}</span>`;
      }
      streamEl.innerHTML = html;
    }

    const banner = document.getElementById('dfa-status-banner');
    if (banner) {
      const curChar = this.charIndex > 0 ? (this.sourceText[this.charIndex - 1] === ' ' ? 'SPACE' : `'${this.sourceText[this.charIndex - 1]}'`) : 'None';
      const label = this.lastTransition ? `via ${this.lastTransition.label}` : 'Ready to scan';
      banner.innerHTML = `State: <strong>${this.currentState}</strong> | Last Char: <strong>${curChar}</strong> | Transition: <strong>${label}</strong> | Progress: ${this.charIndex}/${this.sourceText.length}`;
      banner.style.color = this.currentState === 'S_TRAP' ? '#f43f5e' : (this.currentState === 'S0_START' ? '#ffaa90' : '#86efac');
    }
  }
}

// Global DFA Visualizer singleton
if (typeof window !== 'undefined') {
  window.lexerDFAVisualizer = new LexerDFAVisualizer();
}
