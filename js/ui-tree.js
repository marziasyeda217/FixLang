/**
 * FixLang - UI Parse Tree & Step-Through Player (ui-tree.js)
 * 
 * What this file does:
 * 1. Renders the parse tree using nested HTML <ul> and <li> elements styled with CSS connector lines.
 * 2. Visualizes node states: green for ok, red for error, grey for skipped tokens, faded for pending.
 * 3. Provides node inspection speech bubbles explaining grammar rules.
 * 4. Powers the signature Step-Through Parser player (Play/Pause/Step slider updating tokens, call stack, and tree).
 * 5. Handles "Apply Fix" and renders the old vs new parse trees side-by-side with changed nodes highlighted.
 */

class TreeVisualizer {
  constructor() {
    this.currentSteps = [];
    this.currentStepIndex = 0;
    this.isPlaying = false;
    this.playTimer = null;
    this.treeData = null;
    this.oldTreeData = null;
    this.zoomLevels = {
      'tree-container': 1.0,
      'tree-before-container': 1.0,
      'tree-after-container': 1.0
    };
    this.panOffsets = {
      'tree-container': { x: 0, y: 0 },
      'tree-before-container': { x: 0, y: 0 },
      'tree-after-container': { x: 0, y: 0 }
    };
  }

  // Converts a parse tree node into nested HTML list elements with blooming animation delay
  renderNodeToHTML(node, isNewFixed = false, depth = 0, childIdx = 0) {
    if (!node) return '';

    let statusClass = 'status-' + (node.status || 'ok') + ' bloom-anim';
    if (isNewFixed && node.isChangedNode) {
      statusClass += ' highlight-fixed';
    }

    // Determine node text and subtitle
    let nodeTitle = node.rule || 'token';
    let nodeVal = '';

    if (node.tokens && node.tokens.length > 0) {
      nodeVal = node.tokens.map(t => t.raw || t.value).join(' ');
    }

    let errorBadge = '';
    if (node.status === 'error') {
      const expStr = node.expected && node.expected.length > 0 ? node.expected.join('|') : 'syntax';
      errorBadge = `<span class="tree-node-badge">Expected: ${expStr}</span>`;
    }

    // Cascading bloom animation delay based on node tree depth
    const bloomDelay = (depth * 0.07 + childIdx * 0.03).toFixed(2);
    const styleAttr = `style="animation-delay: ${bloomDelay}s; animation-fill-mode: both;"`;

    // Node Card HTML
    let html = `<li>
      <div class="tree-node ${statusClass}" data-node-id="${node.id}" ${styleAttr} onclick="TreeVisualizer.onNodeClick(event, '${node.rule}', '${encodeURIComponent(node.explanation || '')}')">
        <span class="tree-node-title">${nodeTitle}</span>
        ${nodeVal ? `<span class="tree-node-value">${this.escapeHTML(nodeVal)}</span>` : ''}
        ${errorBadge}
      </div>`;

    // Render skipped tokens during panic mode as grey sibling nodes
    if (node.skipped && node.skipped.length > 0) {
      html += `<ul>`;
      node.skipped.forEach((skippedTok, sIdx) => {
        const sDelay = (depth * 0.07 + (childIdx + sIdx + 1) * 0.03).toFixed(2);
        html += `<li>
          <div class="tree-node status-skipped bloom-anim" style="animation-delay: ${sDelay}s; animation-fill-mode: both;" title="Skipped during panic mode recovery">
            <span class="tree-node-title">skipped</span>
            <span class="tree-node-value">${this.escapeHTML(skippedTok.value)}</span>
          </div>
        </li>`;
      });
      html += `</ul>`;
    }

    // Recursively render child rules
    if (node.children && node.children.length > 0) {
      html += `<ul>`;
      node.children.forEach((child, cIdx) => {
        html += this.renderNodeToHTML(child, isNewFixed, depth + 1, cIdx);
      });
      html += `</ul>`;
    }

    html += `</li>`;
    return html;
  }

  // Renders the entire parse tree into a target container
  renderTree(tree, containerElement, isNewFixed = false) {
    if (!containerElement) return;
    this.treeData = tree;

    if (!tree) {
      containerElement.innerHTML = `
        <div style="text-align: center; padding: 48px; color: var(--text-muted);">
          <div style="font-size: 32px; margin-bottom: 8px;">🌳</div>
          <div style="font-size: 14px; font-weight: 700;">No Parse Tree Derived Yet</div>
          <p style="font-size: 12px; max-width: 320px; margin: 6px auto 0;">Click "▶ Compile & Run" in the Code Editor to build the derivation tree.</p>
        </div>
      `;
      return;
    }

    const containerId = containerElement.id || 'tree-container';
    const zoom = this.zoomLevels[containerId] || 1.0;
    const pan = this.panOffsets[containerId] || { x: 0, y: 0 };

    const treeHTML = `
      <div class="tree-canvas-inner" id="${containerId}-inner" style="transform: translate(${pan.x}px, ${pan.y}px) scale(${zoom});">
        <div class="css-tree">
          <ul>
            ${this.renderNodeToHTML(tree, isNewFixed, 0, 0)}
          </ul>
        </div>
      </div>
    `;
    containerElement.innerHTML = treeHTML;

    // Attach student pan & drag interaction
    this.attachPanListeners(containerId);

    // Auto-fit to screen after initial layout pass
    setTimeout(() => {
      this.fitToScreen(containerId);
    }, 60);
  }

  // Attach student interactive click-and-drag and mouse wheel listeners
  attachPanListeners(containerId) {
    const container = document.getElementById(containerId);
    if (!container || container._hasPanAttached) return;
    container._hasPanAttached = true;

    let isDown = false;
    let startX = 0;
    let startY = 0;

    container.addEventListener('mousedown', (e) => {
      if (e.target.closest('.tree-node') || e.target.closest('button') || e.target.closest('input')) return;
      isDown = true;
      container.classList.add('is-dragging');
      if (!this.panOffsets[containerId]) this.panOffsets[containerId] = { x: 0, y: 0 };
      startX = e.clientX - this.panOffsets[containerId].x;
      startY = e.clientY - this.panOffsets[containerId].y;
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDown) return;
      if (!this.panOffsets[containerId]) this.panOffsets[containerId] = { x: 0, y: 0 };
      this.panOffsets[containerId].x = e.clientX - startX;
      this.panOffsets[containerId].y = e.clientY - startY;
      this.applyTransform(containerId);
    });

    window.addEventListener('mouseup', () => {
      if (isDown) {
        isDown = false;
        container.classList.remove('is-dragging');
      }
    });

    // Touch events for mobile/tablet
    container.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        isDown = true;
        if (!this.panOffsets[containerId]) this.panOffsets[containerId] = { x: 0, y: 0 };
        startX = t.clientX - this.panOffsets[containerId].x;
        startY = t.clientY - this.panOffsets[containerId].y;
      }
    }, { passive: true });

    container.addEventListener('touchmove', (e) => {
      if (!isDown || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (!this.panOffsets[containerId]) this.panOffsets[containerId] = { x: 0, y: 0 };
      this.panOffsets[containerId].x = t.clientX - startX;
      this.panOffsets[containerId].y = t.clientY - startY;
      this.applyTransform(containerId);
    }, { passive: true });

    container.addEventListener('touchend', () => {
      isDown = false;
    });

    // Mouse wheel zoom
    container.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.deltaY < 0) {
        this.zoomIn(containerId);
      } else {
        this.zoomOut(containerId);
      }
    }, { passive: false });
  }

  // Adjusts tree viewport to show entire tree without clipping
  fitToScreen(containerId) {
    const container = document.getElementById(containerId);
    const inner = document.getElementById(`${containerId}-inner`);
    if (!container || !inner) return;

    const cssTree = inner.querySelector('.css-tree');
    if (!cssTree) return;

    // Temporarily clear inline transform to calculate natural size
    inner.style.transform = 'none';
    const treeW = cssTree.scrollWidth || cssTree.offsetWidth || 800;
    const treeH = cssTree.scrollHeight || cssTree.offsetHeight || 400;
    const contW = container.clientWidth - 40;
    const contH = container.clientHeight - 40;

    let scale = Math.min(1.0, Math.min(contW / treeW, contH / treeH));
    scale = Math.max(0.4, Math.min(1.2, Math.round(scale * 100) / 100));

    this.zoomLevels[containerId] = scale;
    if (!this.panOffsets[containerId]) this.panOffsets[containerId] = { x: 0, y: 0 };

    // Center horizontally
    this.panOffsets[containerId].x = Math.max(10, Math.round((container.clientWidth - treeW * scale) / 2));
    this.panOffsets[containerId].y = 20;

    this.applyTransform(containerId);
  }

  // Zooms in on a tree viewport
  zoomIn(containerId) {
    const cur = this.zoomLevels[containerId] || 1.0;
    if (cur < 2.2) {
      this.zoomLevels[containerId] = Math.round((cur + 0.12) * 100) / 100;
      this.applyTransform(containerId);
    }
  }

  // Zooms out on a tree viewport
  zoomOut(containerId) {
    const cur = this.zoomLevels[containerId] || 1.0;
    if (cur > 0.35) {
      this.zoomLevels[containerId] = Math.round((cur - 0.12) * 100) / 100;
      this.applyTransform(containerId);
    }
  }

  // Resets zoom to 1.0 and recenters
  resetZoom(containerId) {
    this.zoomLevels[containerId] = 1.0;
    if (this.panOffsets[containerId]) {
      this.panOffsets[containerId] = { x: 0, y: 20 };
    }
    this.applyTransform(containerId);
  }

  applyTransform(containerId) {
    const inner = document.getElementById(`${containerId}-inner`);
    const zoomDisplay = document.getElementById(`${containerId}-zoom-val`);
    const level = this.zoomLevels[containerId] || 1.0;
    const pan = this.panOffsets[containerId] || { x: 0, y: 0 };
    if (inner) {
      inner.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${level})`;
    }
    if (zoomDisplay) {
      zoomDisplay.textContent = `${Math.round(level * 100)}%`;
    }
  }

  // Re-triggers the blooming animation on an existing tree
  triggerBloom(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const nodes = container.querySelectorAll('.tree-node');
    nodes.forEach(n => {
      n.classList.remove('bloom-anim');
      n.style.animation = 'none';
      void n.offsetWidth; // Trigger reflow
      n.style.animation = '';
      n.classList.add('bloom-anim');
    });
  }

  // Generates a speculative repaired tree if user hasn't clicked "Apply Fix" yet
  generateSpeculativeRepairedTree(sourceCode, syntaxErrors) {
    if (!syntaxErrors || syntaxErrors.length === 0) return null;
    const firstErr = syntaxErrors[0];
    if (!firstErr || !firstErr.suggestedLine) return null;

    try {
      const lines = sourceCode.split(/\r?\n/);
      if (firstErr.line <= lines.length) {
        lines[firstErr.line - 1] = firstErr.suggestedLine;
      }
      const fixedCode = lines.join('\n');
      const lexer = new Lexer(fixedCode);
      const tokens = lexer.tokenize();
      const parser = new Parser(tokens, fixedCode);
      const repairedTree = parser.parse();
      if (repairedTree) {
        this.markChangedNodes(repairedTree);
      }
      return repairedTree;
    } catch (e) {
      console.warn('Speculative parse repair failed:', e);
      return null;
    }
  }

  // Renders two parse trees side-by-side for before/after comparison
  renderSideBySideTrees(oldTree, newTree, containerElement) {
    if (!containerElement) return;

    // Mark changed nodes in the new tree
    this.markChangedNodes(newTree);

    const html = `
      <div class="side-by-side-trees">
        <div class="tree-compare-pane">
          <div class="tree-compare-title old">
            <span>❌ Before Fix (With Syntax Error)</span>
            <small>Red error node & Panic Path</small>
          </div>
          <div class="css-tree">
            <ul>${this.renderNodeToHTML(oldTree, false, 0, 0)}</ul>
          </div>
        </div>

        <div class="tree-compare-pane">
          <div class="tree-compare-title new">
            <span>✅ After Fix (Repaired AST)</span>
            <small>Highlighted valid structure</small>
          </div>
          <div class="css-tree">
            <ul>${this.renderNodeToHTML(newTree, true, 0, 0)}</ul>
          </div>
        </div>
      </div>
    `;

    containerElement.innerHTML = html;
  }

  // Marks nodes in new tree that correspond to repaired statements
  markChangedNodes(newTree) {
    if (!newTree) return;
    // Highlight first statement node
    if (newTree.children && newTree.children.length > 0) {
      newTree.children[0].isChangedNode = true;
    }
  }

  // Displays speech bubble explanation on clicking any tree node
  static onNodeClick(event, ruleName, encodedExplanation) {
    event.stopPropagation();
    const targetNode = event.currentTarget;
    const explanation = decodeURIComponent(encodedExplanation);

    // Remove any existing tooltip
    const existing = document.querySelector('.node-tooltip');
    if (existing) existing.remove();

    const tooltip = document.createElement('div');
    tooltip.className = 'node-tooltip';
    tooltip.innerHTML = `<strong>${ruleName}</strong><br>${explanation}`;

    targetNode.appendChild(tooltip);

    // Auto-remove after 4 seconds or on body click
    setTimeout(() => {
      if (tooltip.parentNode) tooltip.remove();
    }, 4000);

    // Notify game engine for "Tree Climber" badge tracking
    if (window.FixLangGame) {
      window.FixLangGame.recordNodeClick(ruleName);
    }
  }

  // Initializes the Step-Through Parser with recorded steps
  initStepPlayer(steps, tokens) {
    this.currentSteps = steps || [];
    this.currentStepIndex = 0;
    this.tokens = tokens || [];
    this.pause();
    this.updateStepUI();
  }

  // Steps forward by one recorded parser action
  stepForward() {
    if (this.currentStepIndex < this.currentSteps.length - 1) {
      this.currentStepIndex++;
      this.updateStepUI();
    } else {
      this.pause();
    }
  }

  // Steps backward by one recorded parser action
  stepBackward() {
    if (this.currentStepIndex > 0) {
      this.currentStepIndex--;
      this.updateStepUI();
    }
  }

  // Jumps to a specific step index
  jumpToStep(index) {
    this.currentStepIndex = Math.max(0, Math.min(index, this.currentSteps.length - 1));
    this.updateStepUI();
  }

  // Starts automatic playback
  play() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    const playBtn = document.getElementById('btn-step-play');
    if (playBtn) playBtn.textContent = '⏸ Pause';

    this.playTimer = setInterval(() => {
      if (this.currentStepIndex < this.currentSteps.length - 1) {
        this.stepForward();
        const step = this.currentSteps[this.currentStepIndex];
        if (step && step.action === 'ERROR') {
          this.pause(); // Pause when error appears as per PRD Section 11
          if (window.FixLangGame) {
            window.FixLangGame.setFixieMessage('Whoops! The parser hit a roadblock here. Check the red node!', 'wobble');
          }
        }
      } else {
        this.pause();
      }
    }, 450);
  }

  // Pauses automatic playback
  pause() {
    this.isPlaying = false;
    if (this.playTimer) {
      clearInterval(this.playTimer);
      this.playTimer = null;
    }
    const playBtn = document.getElementById('btn-step-play');
    if (playBtn) playBtn.textContent = '▶ Play';
  }

  // Updates the 3 synchronized panels: tokens, call stack, step slider
  updateStepUI() {
    if (this.currentSteps.length === 0) return;
    const step = this.currentSteps[this.currentStepIndex];

    // 1. Slider and counter
    const slider = document.getElementById('step-slider');
    const counter = document.getElementById('step-counter');
    if (slider) {
      slider.max = this.currentSteps.length - 1;
      slider.value = this.currentStepIndex;
    }
    if (counter) {
      counter.textContent = `Step ${this.currentStepIndex + 1} / ${this.currentSteps.length}`;
    }

    // 2. Parser Call Stack panel
    const stackContainer = document.getElementById('step-call-stack');
    if (stackContainer && step) {
      stackContainer.innerHTML = step.callStack.map(rule =>
        `<span class="call-stack-tag">${rule}</span>`
      ).join(' ➔ ');
    }

    // 3. Current token and remaining count panel
    const tokenInfo = document.getElementById('step-token-info');
    if (tokenInfo && step) {
      const tokVal = step.currentToken ? `${step.currentToken.type}: "${step.currentToken.value}"` : 'EOF';
      tokenInfo.innerHTML = `<strong>Current Token:</strong> <span class="token-chip keyword" style="padding: 2px 8px; font-size: 11px;">${this.escapeHTML(tokVal)}</span> <small>(${step.remainingCount} remaining)</small>`;
    }

    // 4. Highlight Active Derivation Node in the Parse Tree
    const treeContainers = ['tree-before-container', 'tree-container'];
    treeContainers.forEach(cId => {
      const container = document.getElementById(cId);
      if (!container) return;

      // Remove existing active node highlights
      container.querySelectorAll('.active-step-node').forEach(el => el.classList.remove('active-step-node'));

      if (step) {
        let targetNode = null;
        if (step.action === 'ERROR') {
          targetNode = container.querySelector('.tree-node.status-error');
        } else if (step.callStack && step.callStack.length > 0) {
          const topRule = step.callStack[step.callStack.length - 1];
          const allNodes = Array.from(container.querySelectorAll('.tree-node'));
          targetNode = allNodes.find(n => {
            const title = n.querySelector('.tree-node-title');
            return title && title.textContent.trim().toLowerCase() === topRule.toLowerCase();
          });
        }

        if (targetNode) {
          targetNode.classList.add('active-step-node');
        }
      }
    });
  }

  // Helper to escape HTML characters
  escapeHTML(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

// Global visualizer singleton instance
window.treeVisualizer = new TreeVisualizer();
