/**
 * FixLang - Game Engine: FixLang Quest (game.js)
 * 
 * What this file does:
 * 1. Guides the student through FixLang Quest with Fixie the friendly robot mascot.
 * 2. Tracks XP, level stars, badges, and saves progress persistently in localStorage.
 * 3. Manages the 6 quest map stops (Lexer Lagoon, Parser Peak, Semantic Swamp, etc.).
 * 4. Powers the four interactive game modes: Learn Mode, Bug Hunt, Fix It, and Free Play.
 * 5. Triggers pure CSS celebrations (star bursts, confetti, Fixie dances).
 */

const BADGES_CATALOG = [
  { id: 'first_compile', name: 'First Compile', desc: 'Successfully compiled your first program.', icon: '🚀' },
  { id: 'bug_squasher', name: 'Bug Squasher', desc: 'Repaired 5 syntax or semantic errors.', icon: '🐛' },
  { id: 'panic_survivor', name: 'Panic Survivor', desc: 'Compiled a file with 3 or more errors recovered by panic mode.', icon: '🛡️' },
  { id: 'tree_climber', name: 'Tree Climber', desc: 'Inspected 5 or more grammar rule speech bubbles in the parse tree.', icon: '🌳' },
  { id: 'master_optimizer', name: 'Code Polisher', desc: 'Explored the constant folding and dead code optimizer.', icon: '✨' }
];

const KID_LEVEL_EXPLANATIONS = {
  1: {
    kid: 'The Lexer is a word-cutter! It chops your code into small pieces called tokens so the computer can read them easily.',
    formal: 'Lexical analysis translates a raw character stream into a linear token sequence using regular definitions and an indentation stack.'
  },
  2: {
    kid: 'The Parser is a sentence-builder! It checks if your tokens make grammatical sense and draws a family tree of rules.',
    formal: 'Syntax analysis uses a recursive descent parser matching context-free LL(1) grammar rules, building an abstract syntax tree and recovering via panic-mode synchronization.'
  },
  3: {
    kid: 'The Semantic Checker is the rule-referee! It makes sure variables are introduced before use and that numbers aren\'t added to text.',
    formal: 'Semantic analysis constructs a symbol table, performs type inference, and enforces static scoping, parameter counts, and loop context validity.'
  },
  4: {
    kid: 'Intermediate Code simplifies big calculations! It turns long formulas into baby steps with at most 3 parts.',
    formal: 'Intermediate code generation translates syntax trees into linear Three-Address Code (TAC), flattening nested expressions with temporary variables.'
  },
  5: {
    kid: 'The Optimizer is a smart helper! It does simple math before the program runs and throws away useless code you never reach.',
    formal: 'Machine-independent optimization implements constant folding via compile-time arithmetic evaluation and eliminates dead code following control transfers.'
  },
  6: {
    kid: 'The Machine Castle is the runner! It turns code into stack blocks that pile up and calculate real answers in the console.',
    formal: 'Code generation translates intermediate code into zero-address stack bytecode, which executes within a stack-based virtual machine.'
  }
};

class GameEngine {
  constructor() {
    this.xp = 0;
    this.stars = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    this.unlockedLevels = [1];
    this.badges = {};
    this.fixesApplied = 0;
    this.clickedNodes = new Set();
    this.currentMode = 'free_play'; // 'free_play', 'learn', 'bughunt', 'fixit'
    this.bugHuntTargetLine = null;

    this.loadState();
  }

  // Loads saved progress from localStorage
  loadState() {
    try {
      const saved = localStorage.getItem('fixlang_quest_save');
      if (saved) {
        const data = JSON.parse(saved);
        this.xp = data.xp || 0;
        this.stars = data.stars || this.stars;
        this.unlockedLevels = data.unlockedLevels || [1];
        this.badges = data.badges || {};
        this.fixesApplied = data.fixesApplied || 0;
      }
    } catch (e) {
      console.warn('Could not load FixLang save from localStorage');
    }
  }

  // Saves current game state to localStorage
  saveState() {
    try {
      const data = {
        xp: this.xp,
        stars: this.stars,
        unlockedLevels: this.unlockedLevels,
        badges: this.badges,
        fixesApplied: this.fixesApplied
      };
      localStorage.setItem('fixlang_quest_save', JSON.stringify(data));
    } catch (e) {
      console.warn('Could not persist to localStorage');
    }
  }

  // Adds XP points and checks for level ups
  addXP(amount, reason = '') {
    this.xp += amount;
    this.updateStatsUI();
    this.saveState();
    if (reason) {
      this.setFixieMessage(`+${amount} XP! ${reason}`, 'bounce');
    }
  }

  // Updates top status bar XP and badge counts
  updateStatsUI() {
    const xpDisplay = document.getElementById('user-xp-display');
    if (xpDisplay) {
      xpDisplay.textContent = `${this.xp} XP`;
    }

    const badgeCount = Object.values(this.badges).filter(Boolean).length;
    const badgeBtn = document.getElementById('btn-badges-modal');
    if (badgeBtn) {
      badgeBtn.innerHTML = `🏆 Badges (${badgeCount}/${BADGES_CATALOG.length})`;
    }

    // Update quest map nodes
    for (let p = 1; p <= 6; p++) {
      const nodeEl = document.querySelector(`.map-node[data-phase="${p}"]`);
      if (nodeEl) {
        const starCount = this.stars[p] || 0;
        const starStr = '★'.repeat(starCount) + '☆'.repeat(3 - starCount);
        const starSpan = nodeEl.querySelector('.stars');
        if (starSpan) starSpan.textContent = starStr;
        if (this.unlockedLevels.includes(p)) {
          nodeEl.classList.remove('locked');
        } else {
          nodeEl.classList.add('locked');
        }
      }
    }
  }

  // Unlocks an achievement badge
  awardBadge(badgeId) {
    if (!this.badges[badgeId]) {
      this.badges[badgeId] = true;
      const bInfo = BADGES_CATALOG.find(b => b.id === badgeId);
      this.addXP(100);
      this.triggerConfetti();
      this.setFixieMessage(`🎉 Badge Unlocked: ${bInfo.name}! ${bInfo.desc}`, 'dance');
      this.updateStatsUI();
      this.saveState();
    }
  }

  // Sets Fixie's speech bubble message and animation
  setFixieMessage(message, animation = 'normal') {
    const bubble = document.getElementById('fixie-speech-bubble');
    const avatar = document.getElementById('fixie-avatar-icon');

    if (bubble) bubble.innerHTML = message;
    if (avatar) {
      avatar.className = 'fixie-avatar'; // Reset
      if (animation !== 'normal') {
        avatar.classList.add(animation);
        setTimeout(() => avatar.classList.remove(animation), 1600);
      }
    }
  }

  // Called when active phase is changed
  onPhaseChange(phaseNum) {
    const exp = KID_LEVEL_EXPLANATIONS[phaseNum];
    if (exp) {
      this.setFixieMessage(exp.kid, 'bounce');
    }

    // Award XP for exploring new phase
    if (!this.unlockedLevels.includes(phaseNum)) {
      this.unlockedLevels.push(phaseNum);
      this.stars[phaseNum] = 1;
      this.addXP(30, `Discovered Level ${phaseNum}!`);
    }

    if (phaseNum === 5) {
      this.awardBadge('master_optimizer');
    }
  }

  // Called after compilation
  onCompileComplete(compilerData) {
    const syntaxErrors = compilerData.syntaxErrors || [];
    const semanticErrors = compilerData.semanticErrors || [];
    const totalErrors = syntaxErrors.length + semanticErrors.length;

    if (totalErrors === 0) {
      this.awardBadge('first_compile');
      this.stars[window.uiController.currentPhase] = 3;
      this.addXP(20, 'Zero errors! Your code is fully valid.');
      this.setFixieMessage('Awesome! Everything compiled cleanly down to the Virtual Machine!', 'bounce');
    } else {
      this.setFixieMessage(`Found ${totalErrors} issue(s). Don't worry, FixLang has suggested fixes ready!`, 'wobble');
      if (syntaxErrors.length >= 3) {
        this.awardBadge('panic_survivor');
      }
    }

    // If in Bug Hunt mode, set the target line for the student to guess
    if (this.currentMode === 'bughunt' && totalErrors > 0) {
      this.bugHuntTargetLine = syntaxErrors[0] ? syntaxErrors[0].line : semanticErrors[0].line;
      this.setFixieMessage('🎯 <strong>Bug Hunt Mode:</strong> Click the line number in the code editor where you think the bug is!', 'bounce');
    }

    this.updateStatsUI();
  }

  // Called when user clicks "Apply Fix"
  recordFixApplied() {
    this.fixesApplied++;
    this.addXP(40, 'Error repaired and parse tree updated!');
    this.triggerConfetti();
    this.setFixieMessage('Look at that! The red error node turned into a valid parse tree!', 'dance');

    if (this.fixesApplied >= 5) {
      this.awardBadge('bug_squasher');
    }
  }

  // Called when user inspects a tree node
  recordNodeClick(ruleName) {
    this.clickedNodes.add(ruleName);
    if (this.clickedNodes.size >= 5) {
      this.awardBadge('tree_climber');
    }
  }

  // Handles line clicks in Bug Hunt mode
  onEditorLineClick(lineNumber) {
    if (this.currentMode !== 'bughunt') return;

    if (this.bugHuntTargetLine && lineNumber === this.bugHuntTargetLine) {
      this.addXP(50, 'Bullseye! You found the broken line!');
      this.triggerConfetti();
      this.setFixieMessage(`Spot on! Line ${lineNumber} was indeed the buggy line!`, 'dance');
      this.bugHuntTargetLine = null;
    } else {
      this.setFixieMessage(`Not quite! Line ${lineNumber} seems fine. Look closer!`, 'wobble');
    }
  }

  // Switches game mode (Learn, Bug Hunt, Fix It, Free Play)
  switchMode(modeName) {
    this.currentMode = modeName;
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === modeName);
    });

    const huntBanner = document.getElementById('mode-banner');
    if (!huntBanner) return;

    switch (modeName) {
      case 'learn':
        huntBanner.style.display = 'block';
        huntBanner.innerHTML = '📘 <strong>Learn Mode:</strong> Fixie walks you through each compiler phase with kid-level analogies!';
        this.setFixieMessage('Welcome to Learn Mode! Explore the phase tabs to see how compilers work step-by-step.', 'bounce');
        break;

      case 'bughunt':
        huntBanner.style.display = 'block';
        huntBanner.innerHTML = '🎯 <strong>Bug Hunt Mode:</strong> Pick an error example, then click the line number you think is broken to score XP!';
        this.setFixieMessage('Bug Hunt is active! Click a line number in the editor before FixLang reveals the error node!', 'bounce');
        break;

      case 'fixit':
        huntBanner.style.display = 'block';
        huntBanner.innerHTML = '🛠️ <strong>Fix It Mode:</strong> Can you fix the code yourself? Edit the line or click Apply Fix to compare answers!';
        this.setFixieMessage('Fix It Mode: Try editing the code on the left to resolve the red node!', 'bounce');
        break;

      default:
        huntBanner.style.display = 'none';
        this.setFixieMessage('Free Play Mode: Write or paste any Mini Python code to experiment!', 'bounce');
        break;
    }
  }

  // Opens the academic Learn More definition modal
  showLearnMoreModal() {
    const modal = document.getElementById('learn-more-modal');
    const content = document.getElementById('learn-more-content');
    const title = document.getElementById('learn-more-title');
    const phase = window.uiController.currentPhase;
    const info = KID_LEVEL_EXPLANATIONS[phase];

    if (modal && content && title && info) {
      title.textContent = `Phase ${phase}: Academic Definition`;
      content.innerHTML = `
        <div style="margin-bottom: 12px; font-size: 14px; color: var(--accent-yellow);">
          <strong>Simple Explanation:</strong> ${info.kid}
        </div>
        <div style="background: #090e1a; padding: 14px; border-radius: 8px; border: 1px solid #334155; font-size: 13px; line-height: 1.6;">
          <strong>Formal Compiler Theory:</strong><br>
          ${info.formal}
        </div>
      `;
      modal.classList.add('active');
    }
  }

  // Opens the Badges showcase modal
  showBadgesModal() {
    const modal = document.getElementById('badges-modal');
    const grid = document.getElementById('badges-grid-container');
    if (!modal || !grid) return;

    grid.innerHTML = BADGES_CATALOG.map(badge => {
      const isUnlocked = !!this.badges[badge.id];
      return `
        <div class="badge-item ${isUnlocked ? 'unlocked' : 'locked'}">
          <div class="badge-icon">${badge.icon}</div>
          <div class="badge-name">${badge.name}</div>
          <div class="badge-desc">${badge.desc}</div>
          <div style="margin-top: 6px; font-size: 10px; font-weight: bold; color: ${isUnlocked ? '#86efac' : '#64748b'};">
            ${isUnlocked ? '✓ UNLOCKED' : '🔒 LOCKED'}
          </div>
        </div>
      `;
    }).join('');

    modal.classList.add('active');
  }

  // Closes any active modal
  closeModals() {
    document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
  }

  // Pure CSS celebration confetti burst
  triggerConfetti() {
    const colors = ['#38bdf8', '#22c55e', '#eab308', '#ec4899', '#a855f7'];
    for (let i = 0; i < 28; i++) {
      const confetti = document.createElement('div');
      confetti.className = 'confetti-piece';
      confetti.style.left = Math.random() * 95 + 'vw';
      confetti.style.top = (Math.random() * 40 + 10) + 'px';
      confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      confetti.style.transform = `rotate(${Math.random() * 360}deg)`;
      document.body.appendChild(confetti);

      setTimeout(() => confetti.remove(), 2400);
    }
  }
}

// Global Game Engine singleton instance
window.FixLangGame = new GameEngine();
