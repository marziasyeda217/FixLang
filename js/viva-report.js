/**
 * FixLang - Viva Defense Report & CFG Rule Inspector (viva-report.js)
 * 
 * What this file does:
 * 1. CFG Rule Inspector: Displays exact Context-Free Grammar production rules in BNF format
 *    when any AST node is clicked, answering examiner questions instantly.
 * 2. Printable Viva Report: Generates a complete, formal academic lab report ready
 *    for 1-click printing or PDF export to submit to semester project examiners.
 */

const CFG_BNF_GRAMMAR = {
  'program': {
    bnf: 'program -> statement* EOF',
    first: ['NAME', 'print', 'if', 'while', 'for', 'def', 'return'],
    desc: 'Top-level start symbol deriving all sequential statements until EOF.'
  },
  'statement': {
    bnf: 'statement -> simple_stmt NEWLINE | compound_stmt',
    first: ['NAME', 'print', 'return', 'break', 'if', 'while', 'for', 'def'],
    desc: 'Separates single-line statements terminating in NEWLINE from multi-line blocks.'
  },
  'simple_stmt': {
    bnf: "simple_stmt -> assignment | print_stmt | return_stmt | 'break' | 'continue' | 'pass' | expression",
    first: ['NAME', 'print', 'return', 'break', 'NUMBER', 'STRING'],
    desc: 'Atomic one-line instructions executing in sequence.'
  },
  'compound_stmt': {
    bnf: 'compound_stmt -> if_stmt | while_stmt | for_stmt | def_stmt',
    first: ['if', 'while', 'for', 'def'],
    desc: 'Header structures governing indented block execution scopes.'
  },
  'assignment': {
    bnf: "assignment -> NAME ('=' | '+=' | '-=' | '*=' | '/=') expression",
    first: ['NAME'],
    desc: 'Stores the evaluated right-hand expression into a named variable identifier.'
  },
  'print_stmt': {
    bnf: "print_stmt -> 'print' '(' arguments? ')'",
    first: ['print'],
    desc: 'Invokes console display on zero or more comma-delimited argument expressions.'
  },
  'return_stmt': {
    bnf: "return_stmt -> 'return' expression?",
    first: ['return'],
    desc: 'Exits function execution and optionally returns an expression value.'
  },
  'if_stmt': {
    bnf: "if_stmt -> 'if' expression ':' block ('elif' expression ':' block)* ('else' ':' block)?",
    first: ['if'],
    desc: 'Conditional branching construct evaluating boolean guard expressions.'
  },
  'while_stmt': {
    bnf: "while_stmt -> 'while' expression ':' block",
    first: ['while'],
    desc: 'Loop construct executing block repeatedly while guard expression holds True.'
  },
  'for_stmt': {
    bnf: "for_stmt -> 'for' NAME 'in' expression ':' block",
    first: ['for'],
    desc: 'Definite collection iteration; evaluates range generator to bind iteration variable.'
  },
  'def_stmt': {
    bnf: "def_stmt -> 'def' NAME '(' parameters? ')' ':' block",
    first: ['def'],
    desc: 'Declares named subroutine, binds local parameters, and defines isolated scope.'
  },
  'block': {
    bnf: 'block -> NEWLINE INDENT statement+ DEDENT',
    first: ['NEWLINE'],
    desc: 'Python layout-sensitive block delimited by explicit INDENT and DEDENT tokens.'
  },
  'comparison': {
    bnf: "comparison -> arithmetic (('==' | '!=' | '<' | '>' | '<=' | '>=') arithmetic)*",
    first: ['NUMBER', 'STRING', 'NAME', '('],
    desc: 'Evaluates relational equality or magnitude between arithmetic expressions.'
  },
  'arithmetic': {
    bnf: "arithmetic -> term (('+' | '-') term)*",
    first: ['NUMBER', 'STRING', 'NAME', '('],
    desc: 'Lower-precedence additive and subtractive arithmetic operations.'
  },
  'term': {
    bnf: "term -> factor (('*' | '/' | '//' | '%') factor)*",
    first: ['NUMBER', 'NAME', '('],
    desc: 'Higher-precedence multiplicative and division operations.'
  },
  'primary': {
    bnf: "primary -> NUMBER | STRING | 'True' | 'False' | NAME | call | '(' expression ')'",
    first: ['NUMBER', 'STRING', 'NAME', 'True', 'False', '('],
    desc: 'Atomic terminal values and parenthesized nested sub-expressions.'
  },
  'call': {
    bnf: "call -> NAME '(' arguments? ')'",
    first: ['NAME'],
    desc: 'Subroutine invocation pushing argument values onto call frame.'
  }
};

if (typeof window !== 'undefined') {
  window.CFG_BNF_GRAMMAR = CFG_BNF_GRAMMAR;
}
if (typeof global !== 'undefined') {
  global.CFG_BNF_GRAMMAR = CFG_BNF_GRAMMAR;
}

class VivaReportSystem {
  constructor() {}

  // =========================================================================
  // CFG RULE INSPECTOR DRAWER
  // =========================================================================
  showCFGInspector(ruleName) {
    const drawer = document.getElementById('cfg-drawer');
    const content = document.getElementById('cfg-drawer-content');
    if (!drawer || !content) return;

    const ruleInfo = CFG_BNF_GRAMMAR[ruleName] || {
      bnf: `${ruleName} -> production rule`,
      first: ['token'],
      desc: `Grammar production rule for ${ruleName}.`
    };

    content.innerHTML = `
      <div style="margin-bottom: 12px;">
        <span class="confidence-badge confidence-high" style="font-size: 11px;">Non-Terminal: ${ruleName}</span>
      </div>
      <div style="background: rgba(0, 242, 254, 0.08); border: 1px solid #00f2fe; padding: 12px; border-radius: 8px; font-family: var(--font-mono); font-size: 13px; color: #00f2fe; margin-bottom: 12px; line-height: 1.6;">
        <strong>BNF Production:</strong><br>
        ${this.escapeHTML(ruleInfo.bnf)}
      </div>
      <div style="font-size: 13px; color: #cbd5e1; margin-bottom: 10px;">
        <strong>Explanation for Viva:</strong><br>${ruleInfo.desc}
      </div>
      <div style="font-size: 12px; color: var(--text-muted);">
        <strong>FIRST Set:</strong> <code>{ ${ruleInfo.first.join(', ')} }</code>
      </div>
    `;

    drawer.classList.add('active');
  }

  closeCFGInspector() {
    const drawer = document.getElementById('cfg-drawer');
    if (drawer) drawer.classList.remove('active');
  }

  // =========================================================================
  // PRINTABLE VIVA DEFENSE SUMMARY REPORT
  // =========================================================================
  openReportModal() {
    const modal = document.getElementById('viva-report-modal');
    const content = document.getElementById('viva-report-content');
    if (!modal || !content) return;

    const data = window.uiController ? window.uiController.compilerData : {};
    const tokens = data.tokens || [];
    const syntaxErrors = data.syntaxErrors || [];
    const semanticErrors = data.semanticErrors || [];
    const symbols = data.symbols || [];
    const tac = data.tac || [];
    const opt = data.optimizedTAC || { before: [], after: [], foldedCount: 0, deadCount: 0 };
    const vm = data.vmResult || { output: [] };
    const rawLines = data.rawLines || [];

    const totalErrors = syntaxErrors.length + semanticErrors.length;
    const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    // Retrieve full persistent Syntax & Semantic Diagnostic Log (preserved even after code fix)
    const diagnosticLog = (window.uiController && window.uiController.diagnosticHistory && window.uiController.diagnosticHistory.length > 0)
      ? window.uiController.diagnosticHistory
      : [...syntaxErrors, ...semanticErrors].map(e => ({
          line: e.line,
          title: e.title,
          message: e.message,
          whyError: e.whyError || e.message,
          compilerConcept: e.compilerConcept || 'Predictive LL(1) Grammar Validation',
          originalLine: e.originalLine,
          suggestedLine: e.suggestedLine,
          manualFix: e.manualFix,
          status: 'ACTIVE'
        }));

    const repairedCount = diagnosticLog.filter(d => d.status === 'REPAIRED').length;
    const activeCount = diagnosticLog.filter(d => d.status === 'ACTIVE').length;

    let errorsTableHTML = '';
    let cardsHTML = '';

    if (diagnosticLog.length === 0) {
      errorsTableHTML = `
        <tr>
          <td colspan="5" style="text-align: center; color: #16a34a; padding: 14px; font-weight: bold;">
            ✓ Pristine Code: Program compiled on first run with 0 syntax or semantic faults.
          </td>
        </tr>
      `;
    } else {
      errorsTableHTML = diagnosticLog.map(item => {
        const isRepaired = item.status === 'REPAIRED';
        const badgeHTML = isRepaired
          ? `<span style="background: #dcfce7; color: #15803d; border: 1px solid #86efac; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: 800;">✅ REPAIRED</span>`
          : `<span style="background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: 800;">⚠️ ACTIVE ERROR</span>`;

        return `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 8px; font-weight: bold; font-family: monospace;">Line ${item.line}</td>
            <td style="padding: 8px; font-weight: bold; color: ${isRepaired ? '#0f172a' : '#dc2626'};">${this.escapeHTML(item.title)}</td>
            <td style="padding: 8px; font-size: 11.5px; color: #334155;">${this.escapeHTML(item.whyError || item.message)}</td>
            <td style="padding: 8px; font-family: monospace; font-size: 11.5px;">
              ${item.originalLine ? `<div style="color: #b91c1c; text-decoration: ${isRepaired ? 'line-through' : 'none'};">❌ ${this.escapeHTML(item.originalLine.trim())}</div>` : ''}
              <div style="color: #15803d; font-weight: bold;">✅ ${this.escapeHTML((item.suggestedLine || '').trim())}</div>
            </td>
            <td style="padding: 8px; text-align: center;">${badgeHTML}</td>
          </tr>
        `;
      }).join('');

      cardsHTML = `
        <div style="margin-top: 14px; margin-bottom: 24px;">
          <h4 style="font-size: 13px; font-weight: 700; color: #1e293b; margin-bottom: 10px; display: flex; align-items: center; gap: 6px;">
            <span>📖 Detailed Student Mistake Analysis & Fix Breakdown</span>
            <small style="font-size: 11px; font-weight: normal; color: #64748b;">(Preserved even after 'Apply Fix' to audit learning history)</small>
          </h4>
          <div style="display: flex; flex-direction: column; gap: 10px;">
            ${diagnosticLog.map((item, idx) => {
              const isRepaired = item.status === 'REPAIRED';
              const badgeHTML = isRepaired
                ? `<span style="background: #dcfce7; color: #15803d; border: 1px solid #86efac; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 800;">✅ REPAIRED VIA APPLY FIX</span>`
                : `<span style="background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 800;">⚠️ UNRESOLVED ACTIVE ERROR</span>`;

              return `
                <div style="border: 1px solid ${isRepaired ? '#bbf7d0' : '#fecaca'}; background: ${isRepaired ? 'rgba(240, 253, 244, 0.6)' : 'rgba(254, 242, 242, 0.6)'}; border-radius: 8px; padding: 12px 14px;">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 6px;">
                    <div>
                      <strong style="color: #0f172a; font-size: 13px;">Mistake #${idx + 1}: Line ${item.line} — ${this.escapeHTML(item.title)}</strong>
                      <span style="font-size: 11px; color: #64748b; margin-left: 8px;">(Detected: ${item.firstDetected || 'initial compile'}${item.repairedAt ? ` • Repaired: ${item.repairedAt}` : ''})</span>
                    </div>
                    ${badgeHTML}
                  </div>

                  <!-- Code Before & After Comparison -->
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; font-family: monospace; font-size: 12px;">
                    <div style="background: #ffffff; border: 1px solid #fca5a5; border-radius: 6px; padding: 8px 10px;">
                      <span style="color: #b91c1c; font-weight: bold; font-family: sans-serif; font-size: 11px; display: block; margin-bottom: 4px;">❌ Mistake in Student's Code:</span>
                      <code style="color: #b91c1c; white-space: pre-wrap; font-weight: bold;">${this.escapeHTML(item.originalLine ? item.originalLine.trim() : '(Missing or unexpected construct)')}</code>
                    </div>
                    <div style="background: #ffffff; border: 1px solid #86efac; border-radius: 6px; padding: 8px 10px;">
                      <span style="color: #15803d; font-weight: bold; font-family: sans-serif; font-size: 11px; display: block; margin-bottom: 4px;">✅ Corrected Code (What Was The Fix):</span>
                      <code style="color: #15803d; font-weight: bold; white-space: pre-wrap;">${this.escapeHTML(item.suggestedLine ? item.suggestedLine.trim() : 'Correct grammar rule')}</code>
                    </div>
                  </div>

                  <!-- Why This Was An Error -->
                  <div style="font-size: 12px; color: #334155; margin-bottom: 6px; line-height: 1.5;">
                    <strong style="color: #0f172a;">🔍 Why This Was An Error:</strong> ${this.escapeHTML(item.whyError || item.message)}
                  </div>

                  <!-- Theoretical Concept & DIY Fix Note -->
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 11.5px; background: rgba(0,0,0,0.03); padding: 8px 10px; border-radius: 6px;">
                    <div>
                      <strong style="color: #0284c7;">📚 Compiler Theory Concept:</strong><br>
                      <span style="color: #334155;">${this.escapeHTML(item.compilerConcept || 'Deterministic Grammar Production Validation')}</span>
                    </div>
                    <div>
                      <strong style="color: #d97706;">🛠️ Student DIY Action (Self-Repair):</strong><br>
                      <span style="color: #334155;">${this.escapeHTML(item.manualFix || (item.suggestedLine ? `Change line ${item.line} to: ` + item.suggestedLine.trim() : item.message))}</span>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    let symbolsHTML = symbols.length === 0
      ? `<tr><td colspan="4" style="text-align: center; color: #64748b; padding: 12px;">No user variables declared.</td></tr>`
      : symbols.map(s => `
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 8px; font-family: monospace; font-weight: bold;">${s.name}</td>
          <td style="padding: 8px;">${s.kind}</td>
          <td style="padding: 8px;">${s.type}</td>
          <td style="padding: 8px;">Line ${s.line}</td>
        </tr>
      `).join('');

    content.innerHTML = `
      <div class="printable-viva-paper" id="printable-report-area">
        <!-- University Header -->
        <div style="border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-start;">
          <div>
            <h1 style="font-size: 20px; font-weight: 800; color: #0f172a; margin: 0 0 4px 0;">FixLang: Compiler Construction Viva Defense Report</h1>
            <div style="font-size: 13px; color: #475569;">Compiler Construction Project | Automated Program Repair & Fault Analysis Engine</div>
          </div>
          <div style="text-align: right; font-size: 12px; color: #64748b;">
            <div><strong>Date:</strong> ${dateStr}</div>
            <div><strong>Mode:</strong> Deterministic LL(1) RD</div>
          </div>
        </div>

        <!-- Metric Badges Row -->
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px;">
          <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; text-align: center;">
            <div style="font-size: 11px; text-transform: uppercase; color: #64748b;">Tokens Scanned</div>
            <div style="font-size: 20px; font-weight: 800; color: #0284c7;">${tokens.length}</div>
          </div>
          <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; text-align: center;">
            <div style="font-size: 11px; text-transform: uppercase; color: #64748b;">Diagnosed Issues</div>
            <div style="font-size: 20px; font-weight: 800; color: ${activeCount > 0 ? '#dc2626' : '#16a34a'};">
              ${diagnosticLog.length} <span style="font-size: 11px; color: #16a34a;">(${repairedCount} fixed)</span>
            </div>
          </div>
          <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; text-align: center;">
            <div style="font-size: 11px; text-transform: uppercase; color: #64748b;">Folded Math</div>
            <div style="font-size: 20px; font-weight: 800; color: #d97706;">${opt.foldedCount}</div>
          </div>
          <div style="border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; text-align: center;">
            <div style="font-size: 11px; text-transform: uppercase; color: #64748b;">Dead Code Lines</div>
            <div style="font-size: 20px; font-weight: 800; color: #9333ea;">${opt.deadCount}</div>
          </div>
        </div>

        <!-- 1. Source Code Listing -->
        <h3 style="font-size: 14px; color: #0f172a; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
          1. Mini Python Source Code
        </h3>
        <pre style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px 14px; font-family: monospace; font-size: 12px; border-radius: 6px; margin-bottom: 20px; white-space: pre-wrap;">${this.escapeHTML(rawLines.join('\n'))}</pre>

        <!-- 2. Persistent Syntax & Semantic Diagnostic Log -->
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-bottom: 10px;">
          <h3 style="font-size: 14px; color: #0f172a; margin: 0;">
            2. Syntax & Semantic Diagnostic Log (Preserved Across Repairs)
          </h3>
          <div style="display: flex; gap: 8px; align-items: center;">
            <span style="font-size: 11px; color: #64748b;">${repairedCount} fixed / ${diagnosticLog.length} total logged</span>
            <button onclick="if (window.uiController) { window.uiController.clearDiagnosticHistory(); } window.vivaReportSystem.openReportModal();" style="background: #f1f5f9; border: 1px solid #cbd5e1; color: #475569; border-radius: 4px; padding: 2px 8px; font-size: 11px; cursor: pointer; font-weight: bold;">
              🗑️ Reset History
            </button>
          </div>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: left; margin-bottom: 14px;">
          <thead>
            <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
              <th style="padding: 6px 8px;">Line</th>
              <th style="padding: 6px 8px;">Error Class</th>
              <th style="padding: 6px 8px;">Diagnostic Reason</th>
              <th style="padding: 6px 8px;">Broken vs Repaired Code</th>
              <th style="padding: 6px 8px; text-align: center;">Resolution Status</th>
            </tr>
          </thead>
          <tbody>
            ${errorsTableHTML}
          </tbody>
        </table>

        <!-- 2.1 Detailed Student Mistake Analysis & Fix Breakdown -->
        ${cardsHTML}

        <!-- 3. Symbol Table -->
        <h3 style="font-size: 14px; color: #0f172a; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
          3. Semantic Symbol Table
        </h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: left; margin-bottom: 20px;">
          <thead>
            <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1;">
              <th style="padding: 6px 8px;">Identifier</th>
              <th style="padding: 6px 8px;">Kind</th>
              <th style="padding: 6px 8px;">Inferred Type</th>
              <th style="padding: 6px 8px;">Scope Line</th>
            </tr>
          </thead>
          <tbody>
            ${symbolsHTML}
          </tbody>
        </table>

        <!-- 4. Execution Output -->
        <h3 style="font-size: 14px; color: #0f172a; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">
          4. Virtual Machine Execution Transcript
        </h3>
        <div style="background: #0f172a; color: #22c55e; padding: 10px 14px; font-family: monospace; font-size: 12px; border-radius: 6px;">
          ${vm.output && vm.output.length > 0 
            ? vm.output.map(o => `&gt; ${this.escapeHTML(o)}`).join('<br>') 
            : '&gt; (No execution output produced or compilation halted due to errors)'}
        </div>
      </div>
    `;

    modal.classList.add('active');
  }

  printReport() {
    window.print();
  }

  closeReportModal() {
    const modal = document.getElementById('viva-report-modal');
    if (modal) modal.classList.remove('active');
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

// Global Viva Report Singleton
window.vivaReportSystem = new VivaReportSystem();
