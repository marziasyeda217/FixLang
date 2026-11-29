/**
 * FixLang - Phase 1: Lexical Analysis (Lexer)
 * 
 * What this file does:
 * The lexer scans raw Python source code character by character and turns it
 * into a clean list of "tokens" (the individual words, numbers, and symbols).
 * It also manages Python's indentation rules with an indentation stack,
 * creating INDENT and DEDENT tokens so the parser knows where blocks start and end.
 */

// List of all reserved keywords in Mini Python
const KEYWORDS = new Set([
  'if', 'elif', 'else', 'while', 'for', 'in',
  'def', 'return', 'print', 'break', 'continue', 'pass',
  'and', 'or', 'not', 'True', 'False',
  'import', 'from', 'class', 'try', 'except', 'finally', 'with', 'lambda', 'async', 'yield'
]);

// Multi-character operators recognized by Mini Python
const MULTI_CHAR_OPERATORS = [
  '**', '//', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '++'
];

// Single-character operators recognized by Mini Python
const SINGLE_CHAR_OPERATORS = [
  '+', '-', '*', '/', '%', '<', '>', '='
];

// Single-character punctuation marks
const PUNCTUATION = ['(', ')', ':', ',', ';'];

/**
 * Creates a structured token object.
 * Storing line and column numbers makes error highlighting precise.
 */
function createToken(type, value, line, column, rawValue = null) {
  return {
    type: type,                   // e.g. 'KEYWORD', 'NAME', 'NUMBER', 'INDENT'
    value: value,                 // The parsed value
    line: line,                   // 1-based line number in source
    column: column,               // 1-based column number
    raw: rawValue !== null ? rawValue : String(value),
    isError: false,               // Flagged if this token represents a lexical error
    errorReason: null,            // Plain-English explanation if invalid
    suggestedFix: null            // What the user can change to fix it
  };
}

/**
 * Creates an error token for unknown characters or unclosed strings.
 */
function createLexerErrorToken(message, suggestion, line, column, rawChar) {
  const token = createToken('LEXER_ERROR', rawChar, line, column, rawChar);
  token.isError = true;
  token.errorReason = message;
  token.suggestedFix = suggestion;
  token.title = 'LexicalError: ' + message;
  token.message = message;
  return token;
}

/**
 * Main Lexer class.
 * Reads source code and outputs an array of tokens.
 */
class Lexer {
  constructor(sourceCode) {
    this.source = sourceCode;
    this.index = 0;              // Current position in source string
    this.line = 1;               // Current line number
    this.column = 1;             // Current column number
    this.indentStack = [0];      // Stack of indentation spaces, starts at 0
    this.tokens = [];            // Collected tokens
    this.errors = [];            // Collected lexical errors
  }

  // Returns the current character without advancing
  peekCharacter() {
    if (this.index >= this.source.length) {
      return null;
    }
    return this.source[this.index];
  }

  // Returns the character ahead by an offset without advancing
  peekAhead(offset = 1) {
    const target = this.index + offset;
    if (target >= this.source.length) {
      return null;
    }
    return this.source[target];
  }

  // Consumes and returns the current character, updating line and column
  consumeCharacter() {
    const ch = this.peekCharacter();
    if (ch === null) return null;
    this.index++;
    if (ch === '\n') {
      this.line++;
      this.column = 1;
    } else {
      this.column++;
    }
    return ch;
  }

  // Checks if a character is an ASCII letter or underscore
  isIdentifierStart(ch) {
    if (!ch) return false;
    return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
  }

  // Checks if a character is a letter, digit, or underscore
  isIdentifierPart(ch) {
    if (!ch) return false;
    return this.isIdentifierStart(ch) || (ch >= '0' && ch <= '9');
  }

  // Checks if a character is a digit
  isDigit(ch) {
    if (!ch) return false;
    return ch >= '0' && ch <= '9';
  }

  // Scans an identifier or keyword (e.g. 'while', 'total_count')
  scanIdentifierOrKeyword() {
    const startColumn = this.column;
    const startLine = this.line;
    let text = '';

    while (this.isIdentifierPart(this.peekCharacter())) {
      text += this.consumeCharacter();
    }

    if (KEYWORDS.has(text)) {
      return createToken('KEYWORD', text, startLine, startColumn);
    }
    return createToken('NAME', text, startLine, startColumn);
  }

  // Scans a numeric literal (integer or floating point)
  scanNumber() {
    const startColumn = this.column;
    const startLine = this.line;
    let numText = '';
    let hasDot = false;

    while (this.isDigit(this.peekCharacter()) || (this.peekCharacter() === '.' && !hasDot)) {
      if (this.peekCharacter() === '.') {
        // Lookahead: ensure dot is followed by a digit
        if (!this.isDigit(this.peekAhead(1))) {
          break;
        }
        hasDot = true;
      }
      numText += this.consumeCharacter();
    }

    // Check if directly followed by an identifier letter (e.g. 2name, 10x, 1var)
    if (this.isIdentifierStart(this.peekCharacter())) {
      let fullBadIdentifier = numText;
      while (this.isIdentifierPart(this.peekCharacter())) {
        fullBadIdentifier += this.consumeCharacter();
      }
      const token = createToken('LEXER_ERROR', fullBadIdentifier, startLine, startColumn, fullBadIdentifier);
      token.isError = true;
      token.errorReason = `invalid decimal literal or identifier '${fullBadIdentifier}' (identifiers cannot start with a digit)`;
      token.title = `SyntaxError: Invalid Identifier '${fullBadIdentifier}'`;
      token.message = `SyntaxError: invalid decimal literal or identifier '${fullBadIdentifier}'. In Python, variable names cannot start with a number.`;
      const cleaned = fullBadIdentifier.replace(/^\d+/, '');
      token.suggestedFix = cleaned.length > 0 ? cleaned : `_${fullBadIdentifier}`;
      this.errors.push(token);
      return token;
    }

    const numericValue = hasDot ? parseFloat(numText) : parseInt(numText, 10);
    return createToken('NUMBER', numericValue, startLine, startColumn, numText);
  }

  // Scans a single-line string literal enclosed in '...' or "..."
  scanString(quoteChar) {
    const startColumn = this.column;
    const startLine = this.line;
    this.consumeCharacter(); // Consume opening quote
    let strContent = '';
    let isClosed = false;

    while (this.peekCharacter() !== null) {
      const ch = this.peekCharacter();
      if (ch === '\n') {
        break; // Python strings cannot cross newlines without escape
      }
      if (ch === quoteChar) {
        this.consumeCharacter(); // Consume closing quote
        isClosed = true;
        break;
      }
      if (ch === '\\') {
        this.consumeCharacter(); // Consume backslash
        const nextCh = this.consumeCharacter();
        if (nextCh === 'n') strContent += '\n';
        else if (nextCh === 't') strContent += '\t';
        else if (nextCh !== null) strContent += nextCh;
      } else {
        strContent += this.consumeCharacter();
      }
    }

    if (!isClosed) {
      const errorMsg = 'Unclosed string literal: string opened here was never closed';
      const suggestion = `Add a closing ${quoteChar} at the end of the line`;
      const errToken = createLexerErrorToken(errorMsg, suggestion, startLine, startColumn, quoteChar + strContent);
      this.errors.push(errToken);
      return errToken;
    }

    return createToken('STRING', strContent, startLine, startColumn, quoteChar + strContent + quoteChar);
  }

  // Scans operators matching two characters first, then one character
  scanOperator() {
    const startColumn = this.column;
    const startLine = this.line;
    const twoChars = (this.peekCharacter() || '') + (this.peekAhead(1) || '');

    if (MULTI_CHAR_OPERATORS.includes(twoChars)) {
      this.consumeCharacter();
      this.consumeCharacter();
      return createToken('OPERATOR', twoChars, startLine, startColumn);
    }

    const oneChar = this.peekCharacter();
    if (SINGLE_CHAR_OPERATORS.includes(oneChar)) {
      this.consumeCharacter();
      return createToken('OPERATOR', oneChar, startLine, startColumn);
    }

    return null;
  }

  // Measures leading spaces on a line and compares with indentation stack
  handleLineIndentation(leadingSpaces, lineNum) {
    const currentIndent = this.indentStack[this.indentStack.length - 1];

    if (leadingSpaces > currentIndent) {
      // Deeper indentation: push new level and emit INDENT
      this.indentStack.push(leadingSpaces);
      this.tokens.push(createToken('INDENT', leadingSpaces, lineNum, 1));
    } else if (leadingSpaces < currentIndent) {
      // Shallower indentation: pop until matching level is found
      while (this.indentStack.length > 1 && this.indentStack[this.indentStack.length - 1] > leadingSpaces) {
        this.indentStack.pop();
        this.tokens.push(createToken('DEDENT', leadingSpaces, lineNum, 1));
      }

      // If indentation does not align with any outer block, report error
      if (this.indentStack[this.indentStack.length - 1] !== leadingSpaces) {
        const errorMsg = `Inconsistent indentation: ${leadingSpaces} spaces does not match any outer block`;
        const suggestion = 'Use 4 spaces for each level of indentation';
        const errToken = createLexerErrorToken(errorMsg, suggestion, lineNum, 1, ' '.repeat(leadingSpaces));
        this.errors.push(errToken);
        this.tokens.push(errToken);
      }
    }
  }

  // Skips inline whitespace (spaces and tabs) within a line
  skipInlineWhitespace() {
    while (this.peekCharacter() === ' ' || this.peekCharacter() === '\t') {
      this.consumeCharacter();
    }
  }

  // Skips comments that start with '#' until the end of the line
  skipComment() {
    if (this.peekCharacter() === '#') {
      while (this.peekCharacter() !== null && this.peekCharacter() !== '\n') {
        this.consumeCharacter();
      }
    }
  }

  // Tokenizes an entire source code string
  tokenize() {
    // Split into lines to manage Python indentation accurately
    const lines = this.source.split(/\r?\n/);
    let currentLineNum = 1;

    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i];
      let linePos = 0;

      // Count leading spaces
      let leadingSpaces = 0;
      while (linePos < lineText.length && lineText[linePos] === ' ') {
        leadingSpaces++;
        linePos++;
      }

      // Check if remainder of line is empty or a comment
      const remainingLine = lineText.slice(linePos).trim();
      const isEmptyOrComment = remainingLine.length === 0 || remainingLine.startsWith('#');

      // Empty or comment-only lines do not affect indentation
      if (!isEmptyOrComment) {
        this.handleLineIndentation(leadingSpaces, currentLineNum);

        // Tokenize the rest of the line
        this.tokenizeLine(lineText, linePos, currentLineNum);

        // Emit NEWLINE after every non-empty statement line
        this.tokens.push(createToken('NEWLINE', '\\n', currentLineNum, lineText.length + 1));
      }

      currentLineNum++;
    }

    // Unwind all remaining indentation levels at EOF
    while (this.indentStack.length > 1) {
      this.indentStack.pop();
      this.tokens.push(createToken('DEDENT', 0, currentLineNum, 1));
    }

    // Final EOF token
    this.tokens.push(createToken('EOF', 'EOF', currentLineNum, 1));
    return { tokens: this.tokens, errors: this.errors };
  }

  // Tokenizes the characters inside a single line
  tokenizeLine(lineText, startPos, lineNum) {
    let col = startPos + 1;
    let pos = startPos;

    while (pos < lineText.length) {
      const ch = lineText[pos];

      // 1. Skip spaces
      if (ch === ' ' || ch === '\t') {
        pos++;
        col++;
        continue;
      }

      // 2. Comments stop the line
      if (ch === '#') {
        break;
      }

      // 3. String literals
      if (ch === '"' || ch === "'") {
        this.index = this.findIndexInSource(lineNum, col);
        this.line = lineNum;
        this.column = col;
        const stringToken = this.scanString(ch);
        this.tokens.push(stringToken);
        pos += stringToken.raw.length;
        col += stringToken.raw.length;
        continue;
      }

      // 4. Numbers
      if (this.isDigit(ch)) {
        this.index = this.findIndexInSource(lineNum, col);
        this.line = lineNum;
        this.column = col;
        const numToken = this.scanNumber();
        this.tokens.push(numToken);
        pos += numToken.raw.length;
        col += numToken.raw.length;
        continue;
      }

      // 5. Identifiers and Keywords
      if (this.isIdentifierStart(ch)) {
        this.index = this.findIndexInSource(lineNum, col);
        this.line = lineNum;
        this.column = col;
        const identToken = this.scanIdentifierOrKeyword();
        this.tokens.push(identToken);
        pos += identToken.raw.length;
        col += identToken.raw.length;
        continue;
      }

      // 6. Multi-character and single-character operators
      const twoChars = lineText.substr(pos, 2);
      if (MULTI_CHAR_OPERATORS.includes(twoChars)) {
        this.tokens.push(createToken('OPERATOR', twoChars, lineNum, col));
        pos += 2;
        col += 2;
        continue;
      }

      if (SINGLE_CHAR_OPERATORS.includes(ch)) {
        this.tokens.push(createToken('OPERATOR', ch, lineNum, col));
        pos++;
        col++;
        continue;
      }

      // 7. Punctuation
      if (PUNCTUATION.includes(ch)) {
        this.tokens.push(createToken('PUNCTUATION', ch, lineNum, col));
        pos++;
        col++;
        continue;
      }

      // 8. Unrecognized character error
      const errorMsg = `Unrecognized symbol '${ch}'`;
      const suggestion = `Remove or replace the character '${ch}'`;
      const errToken = createLexerErrorToken(errorMsg, suggestion, lineNum, col, ch);
      this.errors.push(errToken);
      this.tokens.push(errToken);
      pos++;
      col++;
    }
  }

  // Calculates character offset into source string from line and column
  findIndexInSource(lineNum, colNum) {
    const lines = this.source.split(/\r?\n/);
    let offset = 0;
    for (let l = 0; l < lineNum - 1 && l < lines.length; l++) {
      offset += lines[l].length + 1; // +1 for newline character
    }
    return offset + (colNum - 1);
  }
}

/**
 * Convenience helper function to tokenize source code in one call.
 */
function tokenizeSource(sourceCode) {
  const lexer = new Lexer(sourceCode);
  return lexer.tokenize();
}

if (typeof window !== 'undefined') {
  window.Lexer = Lexer;
  window.tokenizeSource = tokenizeSource;
}
if (typeof global !== 'undefined') {
  global.Lexer = Lexer;
  global.tokenizeSource = tokenizeSource;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Lexer, tokenizeSource };
}
