/* ============================================================
   LiveCode Editor — script.js
   ============================================================ */

/* ---------- State ---------- */
const state = {
  html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>My Page</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>

  <!-- Write your HTML here -->

  <script src="script.js"><\/script>
</body>
</html>`,

  css: ``,
  js: ``,
  activeLang: 'html',
};

/* ---------- DOM Refs ---------- */
const textarea   = document.getElementById('code-editor');
const highlightEl = document.getElementById('code-highlight');
const lineNums   = document.getElementById('line-numbers');
const tabs       = document.querySelectorAll('.tab');
const langBadge  = document.getElementById('lang-badge');
const filename   = document.getElementById('editor-filename');
const cursorPos  = document.getElementById('cursor-pos');
const charCount  = document.getElementById('char-count');
const previewFrame   = document.getElementById('preview-frame');
const previewOverlay = document.getElementById('preview-overlay');
const statusDot  = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const toast      = document.getElementById('toast');
const btnRun     = document.getElementById('btn-run');
const btnClear   = document.getElementById('btn-clear');
const btnRefresh = document.getElementById('btn-refresh');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnLayout  = document.getElementById('btn-layout');
const resizeHandle = document.getElementById('resize-handle');
const editorPanel  = document.getElementById('editor-panel');

/* ---------- Filenames per lang ---------- */
const langMeta = {
  html: { label: 'HTML', file: 'index.html', badgeClass: 'html-badge' },
  css:  { label: 'CSS',  file: 'styles.css',   badgeClass: 'css-badge'  },
  js:   { label: 'JS',   file: 'script.js',  badgeClass: 'js-badge'   },
};

/* ============================================================
   SYNTAX HIGHLIGHTING
   ============================================================ */

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlightHTML(code) {
  return escapeHtml(code)
    // Comments
    .replace(/(&lt;!--[\s\S]*?--&gt;)/g, '<span class="tok-comment">$1</span>')
    // Tags
    .replace(/(&lt;\/?)([\w-]+)/g, '$1<span class="tok-tag">$2</span>')
    // Attribute values (double quotes)
    .replace(/([\w-]+)(?==&quot;[^&]*&quot;)/g, '<span class="tok-attr">$1</span>')
    .replace(/(&quot;[^&]*&quot;)/g, '<span class="tok-val">$1</span>')
    // Attribute values (single quotes)
    .replace(/([\w-]+)(?==&#039;[^&]*&#039;)/g, '<span class="tok-attr">$1</span>')
    .replace(/(&#039;[^&]*&#039;)/g, '<span class="tok-val">$1</span>');
}

function highlightCSS(code) {
  return escapeHtml(code)
    // Block comments
    .replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="tok-comment">$1</span>')
    // Selectors (lines up to {)
    .replace(/^([^{}\n]+)(?=\s*\{)/gm, '<span class="tok-selector">$1</span>')
    // Values: strings
    .replace(/(["'][^"']*["'])/g, '<span class="tok-string">$1</span>')
    // CSS colors #hex
    .replace(/(#[0-9a-fA-F]{3,8}(?=[;\s),]))/g, '<span class="tok-val">$1</span>')
    // Numbers + units
    .replace(/(\b\d*\.?\d+)(px|em|rem|vh|vw|%|s|ms|deg|fr|ch|ex|vmin|vmax)?\b/g,
      (_, n, u) => `<span class="tok-number">${n}</span>${u ? `<span class="tok-unit">${u}</span>` : ''}`)
    // Important / var / url keywords
    .replace(/\b(important|var|calc|url|rgba?|hsla?|linear-gradient|radial-gradient)\b/g,
      '<span class="tok-keyword">$1</span>')
    // Properties (word before colon)
    .replace(/^\s*([\w-]+)(?=\s*:)/gm, '<span class="tok-prop">$1</span>');
}

function highlightJS(code) {
  return escapeHtml(code)
    // Multi-line strings (template literals)
    .replace(/(`[^`]*`)/gs, '<span class="tok-string">$1</span>')
    // Single-line comments
    .replace(/(\/\/[^\n]*)/g, '<span class="tok-comment">$1</span>')
    // Block comments
    .replace(/(\/\*[\s\S]*?\*\/)/g, '<span class="tok-comment">$1</span>')
    // Strings
    .replace(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g, '<span class="tok-string">$1</span>')
    // Keywords
    .replace(/\b(const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|class|extends|import|export|default|from|of|in|typeof|instanceof|void|delete|throw|try|catch|finally|async|await|yield|this|super|static|get|set|null|undefined|true|false)\b/g,
      '<span class="tok-keyword">$1</span>')
    // Numbers
    .replace(/\b(\d+\.?\d*)\b/g, '<span class="tok-number">$1</span>')
    // Function calls
    .replace(/\b([\w$]+)(?=\s*\()/g, '<span class="tok-fn">$1</span>')
    // Operators
    .replace(/([+\-*/%=!<>&|^~?:]{1,3})/g, '<span class="tok-op">$1</span>')
    // Brackets / braces
    .replace(/([{}[\]()])/g, '<span class="tok-bracket">$1</span>');
}

function highlight(lang, code) {
  if (lang === 'html') return highlightHTML(code);
  if (lang === 'css')  return highlightCSS(code);
  if (lang === 'js')   return highlightJS(code);
  return escapeHtml(code);
}

function applyHighlight() {
  const lang = state.activeLang;
  const code = textarea.value;
  const highlighted = highlight(lang, code) + '\n'; // trailing newline keeps height in sync
  highlightEl.innerHTML = highlighted;
}

/* ============================================================
   LINE NUMBERS
   ============================================================ */

function updateLineNumbers() {
  const lines = textarea.value.split('\n').length;
  let nums = '';
  for (let i = 1; i <= lines; i++) {
    nums += i + '\n';
  }
  lineNums.textContent = nums;

  // Sync scroll
  lineNums.scrollTop = textarea.scrollTop;
}

/* ============================================================
   CURSOR & STATS
   ============================================================ */

function updateStats() {
  const val = textarea.value;
  const sel = textarea.selectionStart;
  const lines = val.substr(0, sel).split('\n');
  const ln  = lines.length;
  const col = lines[lines.length - 1].length + 1;
  cursorPos.textContent = `Ln ${ln}, Col ${col}`;

  const selected = Math.abs(textarea.selectionEnd - textarea.selectionStart);
  charCount.textContent = selected
    ? `${val.length} chars · ${selected} selected`
    : `${val.length} chars`;
}

/* ============================================================
   TAB SWITCHING
   ============================================================ */

function switchTab(lang) {
  // Save current
  state[state.activeLang] = textarea.value;
  state.activeLang = lang;

  // Update UI
  tabs.forEach(t => t.classList.toggle('active', t.dataset.lang === lang));

  const meta = langMeta[lang];
  langBadge.textContent = meta.label;
  langBadge.className = `editor-lang-badge ${meta.badgeClass}`;
  filename.textContent = meta.file;

  // Load new content
  textarea.value = state[lang];
  applyHighlight();
  updateLineNumbers();
  updateStats();
  textarea.focus();
}

tabs.forEach(tab => {
  tab.addEventListener('click', () => switchTab(tab.dataset.lang));
});

/* ============================================================
   LIVE PREVIEW
   ============================================================ */

let previewTimer = null;

function buildPreviewDoc() {
  // Start with the full HTML the user wrote
  let html = state.html;

  // Replace <link rel="stylesheet" href="styles.css"> with inline <style>
  html = html.replace(
    /<link[^>]+href=["']styles\.css["'][^>]*\/?>/gi,
    `<style>\n${state.css}\n</style>`
  );

  // Replace <script src="script.js"></script> with inline <script>
  html = html.replace(
    /<script[^>]+src=["']script\.js["'][^>]*><\/script>/gi,
    `<script>\n${state.js}\n<\/script>`
  );

  return html;
}

function updatePreview(immediate = false) {
  // Save current tab first
  state[state.activeLang] = textarea.value;

  if (previewTimer) clearTimeout(previewTimer);

  setStatus('updating');

  const delay = immediate ? 0 : 600;
  previewTimer = setTimeout(() => {
    try {
      const doc = buildPreviewDoc();
      const blob = new Blob([doc], { type: 'text/html' });
      const url  = URL.createObjectURL(blob);
      previewFrame.src = url;
      previewFrame.onload = () => {
        URL.revokeObjectURL(url);
        setStatus('ready');
      };
    } catch (e) {
      setStatus('error');
    }
  }, delay);
}

function setStatus(s) {
  statusDot.className = 'status-dot';
  if (s === 'updating') { statusDot.classList.add('updating'); statusText.textContent = 'Updating…'; }
  else if (s === 'ready')   { statusText.textContent = 'Ready'; }
  else if (s === 'error')   { statusDot.classList.add('error'); statusText.textContent = 'Error'; }
}

/* ============================================================
   KEY HANDLING
   ============================================================ */

textarea.addEventListener('keydown', e => {
  const start = textarea.selectionStart;
  const end   = textarea.selectionEnd;
  const val   = textarea.value;

  // Tab → insert 2 spaces
  if (e.key === 'Tab') {
    e.preventDefault();
    if (start !== end) {
      // Indent selected lines
      const before = val.substring(0, start);
      const selected = val.substring(start, end);
      const after = val.substring(end);
      const indented = e.shiftKey
        ? selected.replace(/^  /gm, '')
        : selected.replace(/^/gm, '  ');
      textarea.value = before + indented + after;
      textarea.selectionStart = start;
      textarea.selectionEnd   = start + indented.length;
    } else {
      textarea.value = val.substring(0, start) + '  ' + val.substring(end);
      textarea.selectionStart = textarea.selectionEnd = start + 2;
    }
    onEditorChange();
    return;
  }

  // Auto-close brackets & quotes
  const pairs = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' };
  if (pairs[e.key] && start === end) {
    e.preventDefault();
    const close = pairs[e.key];
    textarea.value = val.substring(0, start) + e.key + close + val.substring(end);
    textarea.selectionStart = textarea.selectionEnd = start + 1;
    onEditorChange();
    return;
  }

  // Enter → auto-indent
  if (e.key === 'Enter') {
    const lineStart = val.lastIndexOf('\n', start - 1) + 1;
    const lineText  = val.substring(lineStart, start);
    const indent    = lineText.match(/^(\s*)/)[1];
    const prevChar  = val[start - 1];
    const nextChar  = val[start];
    const openBrackets = ['{', '[', '('];
    const closeBrackets = ['}', ']', ')'];

    if (openBrackets.includes(prevChar) && closeBrackets.includes(nextChar)) {
      e.preventDefault();
      const extraIndent = indent + '  ';
      const insert = '\n' + extraIndent + '\n' + indent;
      textarea.value = val.substring(0, start) + insert + val.substring(end);
      textarea.selectionStart = textarea.selectionEnd = start + 1 + extraIndent.length;
      onEditorChange();
      return;
    }
    if (indent) {
      e.preventDefault();
      const insert = '\n' + indent;
      textarea.value = val.substring(0, start) + insert + val.substring(end);
      textarea.selectionStart = textarea.selectionEnd = start + insert.length;
      onEditorChange();
    }
  }

  // Ctrl/Cmd+S → run
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    updatePreview(true);
    showToast('✓ Preview updated');
  }

  // Ctrl/Cmd+/ → toggle comment
  if ((e.ctrlKey || e.metaKey) && e.key === '/') {
    e.preventDefault();
    toggleComment(start, end);
  }
});

function toggleComment(start, end) {
  const val = textarea.value;
  const lang = state.activeLang;
  const lineStart = val.lastIndexOf('\n', start - 1) + 1;
  const lineEnd   = val.indexOf('\n', end);
  const line = val.substring(lineStart, lineEnd === -1 ? val.length : lineEnd);

  let newLine;
  if (lang === 'js' || lang === 'css') {
    newLine = line.startsWith('// ') ? line.slice(3) : '// ' + line;
  } else {
    newLine = line.startsWith('<!-- ') ? line.slice(5, -4) : '<!-- ' + line + ' -->';
  }

  const before = val.substring(0, lineStart);
  const after  = val.substring(lineEnd === -1 ? val.length : lineEnd);
  textarea.value = before + newLine + after;
  textarea.selectionStart = start;
  textarea.selectionEnd   = end + (newLine.length - line.length);
  onEditorChange();
}

/* ============================================================
   EDITOR CHANGE HANDLER
   ============================================================ */

function onEditorChange() {
  applyHighlight();
  updateLineNumbers();
  updateStats();
  updatePreview(false);
}

textarea.addEventListener('input', onEditorChange);
textarea.addEventListener('keyup', updateStats);
textarea.addEventListener('click', updateStats);

// Sync scroll: textarea ↔ highlight & line-numbers
textarea.addEventListener('scroll', () => {
  highlightEl.scrollTop  = textarea.scrollTop;
  highlightEl.scrollLeft = textarea.scrollLeft;
  lineNums.scrollTop = textarea.scrollTop;
});

/* ============================================================
   TOOLBAR BUTTONS
   ============================================================ */

btnRun.addEventListener('click', () => {
  updatePreview(true);
  showToast('▶ Running preview');
});

btnClear.addEventListener('click', () => {
  if (!confirm('Clear the current tab?')) return;
  textarea.value = '';
  state[state.activeLang] = '';
  onEditorChange();
  showToast('Editor cleared');
});

btnRefresh.addEventListener('click', () => {
  updatePreview(true);
  showToast('↻ Preview refreshed');
});

btnFullscreen.addEventListener('click', () => {
  const frame = document.getElementById('preview-frame');
  if (frame.requestFullscreen) frame.requestFullscreen();
  else if (frame.webkitRequestFullscreen) frame.webkitRequestFullscreen();
});

/* Layout toggle: vertical ↔ horizontal */
let isVertical = false;
btnLayout.addEventListener('click', () => {
  isVertical = !isVertical;
  const workspace = document.querySelector('.workspace');
  workspace.style.flexDirection = isVertical ? 'column' : 'row';
  editorPanel.style.width  = isVertical ? '100%' : '50%';
  editorPanel.style.height = isVertical ? '50%' : '100%';
  resizeHandle.style.cursor = isVertical ? 'row-resize' : 'col-resize';
  resizeHandle.style.width  = isVertical ? '100%' : '6px';
  resizeHandle.style.height = isVertical ? '6px'  : '100%';
  showToast(isVertical ? 'Stacked layout' : 'Side-by-side layout');
});

/* ============================================================
   DRAG RESIZE
   ============================================================ */

let isDragging = false;

resizeHandle.addEventListener('mousedown', e => {
  isDragging = true;
  resizeHandle.classList.add('dragging');
  document.body.style.cursor = 'col-resize';
  document.body.style.userSelect = 'none';
  e.preventDefault();
});

document.addEventListener('mousemove', e => {
  if (!isDragging) return;
  const workspace = document.querySelector('.workspace');
  const rect = workspace.getBoundingClientRect();
  const cursor = isVertical ? e.clientY - rect.top : e.clientX - rect.left;
  const total  = isVertical ? rect.height : rect.width;
  const pct = Math.min(Math.max(cursor / total * 100, 15), 85);
  if (isVertical) {
    editorPanel.style.height = pct + '%';
    editorPanel.style.width  = '100%';
  } else {
    editorPanel.style.width  = pct + '%';
    editorPanel.style.height = '100%';
  }
});

document.addEventListener('mouseup', () => {
  if (!isDragging) return;
  isDragging = false;
  resizeHandle.classList.remove('dragging');
  document.body.style.cursor = '';
  document.body.style.userSelect = '';
});

/* ============================================================
   TOAST
   ============================================================ */

let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2000);
}

/* ============================================================
   INIT
   ============================================================ */

function init() {
  switchTab('html');
  updatePreview(true);
}

init();
