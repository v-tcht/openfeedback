// Hand-written plain CSS injected into the shadow root. Scoped by the shadow
// boundary, so it cannot collide with (or be overridden by) host-app styles.

export const STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Space+Mono:ital,wght@0,400;0,700;1,400&display=swap');

:host {
  all: initial;
  --of-primary: #4f46e5;
  --of-primary-hover: #3a30c9;
  --of-launcher-radius: 999px;
  --of-launcher-bottom: 20px;
  --of-launcher-right: 20px;
  --of-launcher-top: auto;
  --of-launcher-left: auto;
  /* Design tokens */
  --ink-900: #16161d; --ink-700: #34343f; --ink-500: #5d5d6b;
  --ink-300: #9a9aa6; --ink-200: #c4c4cc;
  --paper: #fbf3e0; --paper-deep: #f3e7cb; --paper-line: #e7d8b3;
  --amber: #ffb22e;
  --success: #1fa85c; --success-100: #d8f3e3;
  --danger: #e23d3d; --danger-100: #fbe0e0;
  --font-display: 'Space Grotesk', 'Segoe UI', system-ui, sans-serif;
  --font-mono: 'Space Mono', ui-monospace, 'SF Mono', Menlo, monospace;
  --shadow-sticker: 3px 3px 0 var(--ink-900);
  --shadow-pop: 5px 5px 0 var(--ink-900);
  --shadow-float: 0 8px 24px rgba(22, 22, 29, 0.18);
  --ring: 0 0 0 3px color-mix(in srgb, var(--of-primary) 35%, transparent);
  --ease-snap: cubic-bezier(0.2, 0.9, 0.3, 1.2);
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --dur-fast: 120ms; --dur-base: 180ms;
}
*, *::before, *::after {
  box-sizing: border-box;
}
.of-root {
  font-family: var(--font-display);
  font-size: 14px;
  line-height: 1.5;
  color: var(--ink-700);
}

/* ── Launcher ────────────────────────────────────────────────────────────── */
.of-launcher {
  position: fixed;
  bottom: var(--of-launcher-bottom);
  right: var(--of-launcher-right);
  top: var(--of-launcher-top);
  left: var(--of-launcher-left);
  z-index: 2147483000;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 18px;
  border: 2px solid var(--ink-900);
  border-radius: var(--of-launcher-radius);
  background: var(--of-primary);
  color: #fff;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 14px;
  cursor: pointer;
  /* Hard pop + soft float — one place the brand uses blur so it reads as hovering */
  box-shadow: var(--shadow-pop), var(--shadow-float);
  transition: transform var(--dur-fast) var(--ease-snap),
              box-shadow var(--dur-fast) var(--ease-snap),
              background-color var(--dur-fast);
}
.of-launcher:hover {
  background: var(--of-primary-hover);
  transform: translate(-1px,-1px);
  box-shadow: 6px 6px 0 var(--ink-900), var(--shadow-float);
}
.of-launcher:active {
  transform: translate(2px,2px);
  box-shadow: 1px 1px 0 var(--ink-900), var(--shadow-float);
}
.of-launcher svg { width: 18px; height: 18px; }

/* ── Modal overlay + panel ───────────────────────────────────────────────── */
.of-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483100;
  display: flex;
  align-items: center;
  justify-content: center;
}
.of-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(22, 22, 29, 0.6);
}
.of-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 680px;
  max-height: 90vh;
  margin: 0 16px;
  background: var(--paper);
  border: 2px solid var(--ink-900);
  border-radius: 12px;
  box-shadow: var(--shadow-pop-lg, 8px 8px 0 var(--ink-900));
  outline: none;
}
.of-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 2px solid var(--paper-line);
  flex-shrink: 0;
  background: #fff;
  border-radius: 10px 10px 0 0;
}
.of-panel-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 17px; font-weight: 700;
  color: var(--ink-900);
  letter-spacing: -0.01em;
}
.of-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px; height: 32px;
  border: 2px solid var(--ink-900);
  border-radius: 6px;
  background: var(--paper);
  color: var(--ink-700);
  cursor: pointer;
  flex-shrink: 0;
  transition: background var(--dur-fast);
  box-shadow: 2px 2px 0 var(--ink-900);
}
.of-icon-btn:hover { background: var(--paper-deep); }
.of-icon-btn:active { transform: translate(1px,1px); box-shadow: 1px 1px 0 var(--ink-900); }
.of-icon-btn svg { width: 14px; height: 14px; }
.of-panel-body {
  overflow-y: auto;
  padding: 20px 22px;
  flex: 1;
  min-height: 0;
}

/* ── Form ────────────────────────────────────────────────────────────────── */
.of-form { display: flex; flex-direction: column; gap: 16px; }
.of-field { display: flex; flex-direction: column; gap: 5px; }
.of-label {
  font-family: var(--font-display);
  font-size: 13px; font-weight: 600; color: var(--ink-700);
}
.of-required { color: var(--danger); }
.of-input, .of-textarea {
  width: 100%;
  padding: 9px 12px;
  font-family: var(--font-display);
  font-size: 14px;
  color: var(--ink-900);
  background: #fff;
  border: 2px solid var(--ink-900);
  border-radius: 8px;
  outline: none;
  box-shadow: inset 2px 2px 0 rgba(22,22,29,.06);
  transition: box-shadow var(--dur-fast), border-color var(--dur-fast);
}
.of-input:focus, .of-textarea:focus {
  border-color: var(--of-primary);
  box-shadow: var(--ring), inset 2px 2px 0 rgba(22,22,29,.06);
}

/* ── NPS field ───────────────────────────────────────────────────────────── */
.of-nps { display: flex; flex-wrap: wrap; gap: 5px; }
.of-nps-btn {
  width: 36px; height: 36px;
  border: 2px solid var(--ink-900);
  border-radius: 6px;
  background: #fff;
  font-family: var(--font-display);
  font-weight: 700; font-size: 13px;
  cursor: pointer;
  box-shadow: 2px 2px 0 var(--ink-900);
  transition: transform var(--dur-fast) var(--ease-snap), box-shadow var(--dur-fast) var(--ease-snap);
}
.of-nps-btn:hover {
  background: var(--paper-deep);
  transform: translate(-1px,-1px);
  box-shadow: 3px 3px 0 var(--ink-900);
}
.of-nps-selected {
  background: var(--of-primary) !important;
  color: #fff !important;
  border-color: var(--of-primary) !important;
  box-shadow: 2px 2px 0 var(--of-primary-hover) !important;
}

/* ── Star rating ─────────────────────────────────────────────────────────── */
.of-rating { display: flex; gap: 3px; }
.of-star {
  background: none; border: none; font-size: 26px; cursor: pointer;
  color: var(--paper-line);
  transition: color var(--dur-fast), transform var(--dur-fast) var(--ease-snap);
  padding: 0 1px; line-height: 1;
}
.of-star:hover { transform: scale(1.15); }
.of-star-filled { color: var(--amber) !important; }

/* ── Toggle ──────────────────────────────────────────────────────────────── */
.of-toggle-label {
  display: flex; align-items: center; gap: 10px;
  font-family: var(--font-display); font-size: 14px; cursor: pointer;
}
.of-toggle-label input[type="checkbox"] {
  width: 18px; height: 18px;
  border: 2px solid var(--ink-900); border-radius: 4px;
  cursor: pointer; accent-color: var(--of-primary);
}

/* ── Textarea ────────────────────────────────────────────────────────────── */
.of-textarea { resize: vertical; min-height: 110px; }
.of-counter { font-size: 12px; text-align: right; color: var(--ink-300); }
.of-counter.of-counter-max { color: var(--danger); }
.of-reporting {
  font-size: 12px; color: var(--ink-500);
  padding: 6px 10px; background: var(--paper-deep);
  border: 1px solid var(--paper-line); border-radius: 6px;
}
.of-reporting strong { color: var(--ink-700); font-weight: 600; }

.of-error {
  padding: 10px 14px;
  font-size: 13px;
  color: var(--danger);
  background: var(--danger-100);
  border: 2px solid var(--danger);
  border-radius: 8px;
}
.of-inline-error { font-size: 12px; color: var(--danger); }

/* ── Footer + submit ─────────────────────────────────────────────────────── */
.of-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 4px;
}
.of-disclaimer { font-size: 12px; color: var(--ink-400, #7a7a88); flex: 1; margin: 0; }
.of-submit {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 20px;
  font-family: var(--font-display);
  font-size: 14px; font-weight: 700;
  color: #fff;
  background: var(--of-primary);
  border: 2px solid var(--ink-900);
  border-radius: 8px;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: var(--shadow-sticker);
  transition: transform var(--dur-fast) var(--ease-snap),
              box-shadow var(--dur-fast) var(--ease-snap),
              background-color var(--dur-fast);
}
.of-submit:not(:disabled):hover {
  background: var(--of-primary-hover);
  transform: translate(-1px,-1px);
  box-shadow: 5px 5px 0 var(--ink-900);
}
.of-submit:not(:disabled):active {
  transform: translate(2px,2px);
  box-shadow: 1px 1px 0 var(--ink-900);
}
.of-submit:disabled {
  background: var(--paper-deep);
  color: var(--ink-300);
  border-color: var(--ink-200);
  box-shadow: none;
  cursor: not-allowed;
}
.of-submit svg { width: 15px; height: 15px; }

/* ── Screenshot list ─────────────────────────────────────────────────────── */
.of-shots { display: flex; flex-direction: column; gap: 8px; }
.of-shot-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.of-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  font-family: var(--font-display);
  font-size: 12px; font-weight: 600;
  color: var(--ink-900);
  background: #fff;
  border: 2px solid var(--ink-900);
  border-radius: 7px;
  cursor: pointer;
  box-shadow: 2px 2px 0 var(--ink-900);
  transition: transform var(--dur-fast), box-shadow var(--dur-fast);
}
.of-btn:hover { background: var(--paper-deep); transform: translate(-1px,-1px); box-shadow: 3px 3px 0 var(--ink-900); }
.of-btn:active { transform: translate(1px,1px); box-shadow: 1px 1px 0 var(--ink-900); }
.of-btn:disabled { opacity: 0.4; cursor: not-allowed; pointer-events: none; }
.of-btn svg { width: 14px; height: 14px; }
.of-shot-count { margin-left: auto; font-size: 12px; color: var(--ink-300); }
.of-shot-grid {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(3,1fr); gap: 8px;
}
.of-shot-item { position: relative; }
.of-shot-item img {
  width: 100%; aspect-ratio: 16 / 9; object-fit: cover;
  border-radius: 6px; border: 2px solid var(--ink-900); background: var(--paper);
  display: block;
}
.of-shot-overlay {
  position: absolute; inset: 0;
  display: flex; align-items: center; justify-content: center; gap: 6px;
  border-radius: 6px;
  background: rgba(0,0,0,0);
  transition: background-color 0.15s;
}
.of-shot-item:hover .of-shot-overlay { background: rgba(22,22,29,0.45); }
.of-shot-overlay button {
  opacity: 0;
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px;
  border: 2px solid var(--ink-900); border-radius: 6px;
  background: #fff; color: var(--ink-700);
  cursor: pointer;
  transition: opacity 0.15s;
}
.of-shot-item:hover .of-shot-overlay button { opacity: 1; }
.of-shot-overlay button.of-remove { color: var(--danger); }
.of-shot-overlay button svg { width: 14px; height: 14px; }
.of-hidden { display: none; }

/* ── Context disclosure ──────────────────────────────────────────────────── */
.of-ctx {
  border: 2px solid var(--paper-line); border-radius: 8px;
  background: var(--paper-deep); overflow: hidden;
}
.of-ctx-toggle {
  width: 100%;
  display: flex; align-items: center; gap: 6px;
  padding: 9px 12px;
  font-family: var(--font-display);
  font-size: 13px; font-weight: 600;
  color: var(--ink-700);
  background: transparent; border: none; cursor: pointer; text-align: left;
}
.of-ctx-toggle svg { width: 14px; height: 14px; transition: transform 0.15s; }
.of-ctx-toggle.of-open svg { transform: rotate(90deg); }
.of-ctx-muted { color: var(--ink-300); font-weight: 400; }
.of-ctx-list { margin: 0; padding: 0 12px 10px; font-size: 12px; }
.of-ctx-row {
  display: grid; grid-template-columns: 120px 1fr;
  gap: 8px; padding: 3px 0;
}
.of-ctx-row dt { color: var(--ink-500); margin: 0; font-family: var(--font-mono); }
.of-ctx-row dd { color: var(--ink-900); margin: 0; font-family: var(--font-mono); word-break: break-all; }

/* ── Success ─────────────────────────────────────────────────────────────── */
.of-success {
  display: flex; flex-direction: column;
  align-items: center; text-align: center;
  padding: 32px 24px; gap: 16px;
}
.of-success-badge {
  width: 52px; height: 52px;
  border-radius: 999px;
  background: var(--success-100);
  border: 2px solid var(--success);
  color: var(--success);
  display: flex; align-items: center; justify-content: center;
  box-shadow: 3px 3px 0 var(--success);
}
.of-success-badge svg { width: 28px; height: 28px; }
.of-success h3 {
  margin: 0; font-family: var(--font-display);
  font-size: 18px; font-weight: 700; color: var(--ink-900);
}
.of-success p { margin: 0; font-size: 14px; color: var(--ink-500); }

/* ── Annotator ───────────────────────────────────────────────────────────── */
.of-annot {
  position: fixed; inset: 0; z-index: 2147483200;
  background: #09090b;
  display: flex; flex-direction: column; outline: none;
}
.of-annot-bar {
  display: flex; flex-wrap: wrap; align-items: center;
  justify-content: space-between; gap: 12px;
  padding: 12px; background: #18181b; color: #fff;
}
.of-annot-title { font-size: 14px; font-weight: 500; }
.of-annot-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.of-seg {
  display: flex; align-items: center;
  border: 1px solid #3f3f46; border-radius: 8px; overflow: hidden;
}
.of-seg button {
  display: inline-flex; align-items: center; justify-content: center;
  width: 30px; height: 30px; border: none;
  background: #27272a; color: #d4d4d8; cursor: pointer;
}
.of-seg button.of-active { background: #52525b; color: #fff; }
.of-seg button svg { width: 14px; height: 14px; }
.of-colors { display: flex; align-items: center; gap: 6px; padding-left: 4px; }
.of-color { width: 20px; height: 20px; border: none; border-radius: 999px; cursor: pointer; padding: 0; }
.of-color.of-active { outline: 2px solid #fff; outline-offset: 1px; }
.of-annot-btn {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 12px; font-family: var(--font-display);
  font-size: 12px; color: #fff;
  background: #3f3f46; border: none; border-radius: 8px; cursor: pointer;
}
.of-annot-btn:hover { background: #52525b; }
.of-annot-btn:disabled { background: #27272a; color: #71717a; cursor: not-allowed; }
.of-annot-btn.of-primary { background: var(--of-primary); }
.of-annot-btn.of-primary:hover { background: var(--of-primary-hover); }
.of-annot-btn svg { width: 14px; height: 14px; }
.of-annot-stage { flex: 1; overflow: auto; padding: 16px; display: flex; align-items: center; justify-content: center; }
.of-annot-canvas-wrap { position: relative; display: inline-block; max-width: 100%; max-height: 100%; }
.of-annot-canvas-wrap img { display: block; max-width: 100%; max-height: calc(100vh - 110px); object-fit: contain; }
.of-annot-overlay { position: absolute; inset: 0; width: 100%; height: 100%; }
.of-annot-overlay.of-cursor-text { cursor: text; }
.of-annot-overlay.of-cursor-cross { cursor: crosshair; }
.of-annot-text-input {
  position: absolute; transform: translateY(-2px);
  padding: 2px 6px; font-family: var(--font-display);
  font-size: 14px; font-weight: 600;
  background: rgba(24, 24, 27, 0.8); border: 2px solid;
  border-radius: 4px; outline: none; min-width: 130px;
}
.of-annot-foot { padding: 8px 16px; background: #18181b; font-size: 12px; text-align: center; }
.of-annot-foot .of-hint { color: #d4d4d8; }
.of-annot-foot .of-err { color: #f87171; }
`
