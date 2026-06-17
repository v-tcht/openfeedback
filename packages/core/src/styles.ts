// Hand-written plain CSS injected into the shadow root. Scoped by the shadow
// boundary, so it cannot collide with (or be overridden by) host-app styles.
// No Tailwind — every rule is explicit.

export const STYLES = `
:host {
  all: initial;
}
*, *::before, *::after {
  box-sizing: border-box;
}
.of-root {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  font-size: 14px;
  line-height: 1.5;
  color: #18181b;
}

/* Launcher button */
.of-launcher {
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 2147483000;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border: none;
  border-radius: 999px;
  background: #4f46e5;
  color: #fff;
  font: inherit;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
  transition: background-color 0.15s, transform 0.1s;
}
.of-launcher:hover { background: #4338ca; }
.of-launcher:active { transform: translateY(1px); }
.of-launcher svg { width: 18px; height: 18px; }

/* Modal */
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
  background: rgba(0, 0, 0, 0.55);
}
.of-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 720px;
  max-height: 90vh;
  margin: 0 16px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
  outline: none;
}
.of-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  border-bottom: 1px solid #e4e4e7;
  flex-shrink: 0;
}
.of-panel-title { margin: 0; font-size: 17px; font-weight: 600; }
.of-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: #71717a;
  cursor: pointer;
}
.of-icon-btn:hover { background: #f4f4f5; }
.of-icon-btn svg { width: 18px; height: 18px; }
.of-panel-body {
  overflow-y: auto;
  padding: 16px 20px;
  flex: 1;
  min-height: 0;
}

/* Form */
.of-form { display: flex; flex-direction: column; gap: 16px; }
.of-field { display: flex; flex-direction: column; gap: 4px; }
.of-label { font-size: 12px; font-weight: 500; color: #3f3f46; }
.of-required { color: #dc2626; }
.of-input, .of-textarea {
  width: 100%;
  padding: 8px 12px;
  font: inherit;
  font-size: 14px;
  color: #18181b;
  background: #fff;
  border: 1px solid #d4d4d8;
  border-radius: 8px;
  outline: none;
}
.of-input:focus, .of-textarea:focus {
  border-color: #4f46e5;
  box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.25);
}
.of-textarea { resize: vertical; min-height: 110px; }
.of-counter { font-size: 12px; text-align: right; color: #a1a1aa; }
.of-counter.of-counter-max { color: #dc2626; }
.of-reporting { font-size: 12px; color: #71717a; }
.of-reporting strong { color: #3f3f46; font-weight: 500; }

.of-error {
  padding: 8px 12px;
  font-size: 12px;
  color: #dc2626;
  background: #fef2f2;
  border: 1px solid #fee2e2;
  border-radius: 8px;
}
.of-inline-error { font-size: 12px; color: #dc2626; }

.of-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 4px;
}
.of-disclaimer { font-size: 12px; color: #71717a; flex: 1; margin: 0; }
.of-submit {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px;
  font: inherit;
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  background: #4f46e5;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  flex-shrink: 0;
}
.of-submit:hover { background: #4338ca; }
.of-submit:disabled { background: #e4e4e7; color: #a1a1aa; cursor: not-allowed; }
.of-submit svg { width: 16px; height: 16px; }

/* Screenshot list */
.of-shots { display: flex; flex-direction: column; gap: 8px; }
.of-shot-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.of-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  font: inherit;
  font-size: 12px;
  color: #3f3f46;
  background: #fff;
  border: 1px solid #d4d4d8;
  border-radius: 8px;
  cursor: pointer;
}
.of-btn:hover { background: #f4f4f5; }
.of-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.of-btn svg { width: 14px; height: 14px; }
.of-shot-count { margin-left: auto; font-size: 12px; color: #a1a1aa; }
.of-shot-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.of-shot-item { position: relative; }
.of-shot-item img {
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e4e4e7;
  background: #fafafa;
  display: block;
}
.of-shot-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0);
  transition: background-color 0.15s;
}
.of-shot-item:hover .of-shot-overlay { background: rgba(0, 0, 0, 0.4); }
.of-shot-overlay button {
  opacity: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 999px;
  background: #fff;
  color: #3f3f46;
  cursor: pointer;
  transition: opacity 0.15s;
}
.of-shot-item:hover .of-shot-overlay button { opacity: 1; }
.of-shot-overlay button.of-remove { color: #dc2626; }
.of-shot-overlay button svg { width: 14px; height: 14px; }
.of-hidden { display: none; }

/* Context disclosure */
.of-ctx { border: 1px solid #e4e4e7; border-radius: 8px; background: #fafafa; }
.of-ctx-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  color: #52525b;
  background: transparent;
  border: none;
  cursor: pointer;
  text-align: left;
}
.of-ctx-toggle svg { width: 14px; height: 14px; transition: transform 0.15s; }
.of-ctx-toggle.of-open svg { transform: rotate(90deg); }
.of-ctx-muted { color: #a1a1aa; font-weight: 400; }
.of-ctx-list { margin: 0; padding: 0 12px 8px; font-size: 12px; }
.of-ctx-row {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 8px;
  padding: 2px 0;
}
.of-ctx-row dt { color: #71717a; margin: 0; }
.of-ctx-row dd { color: #3f3f46; margin: 0; word-break: break-all; }

/* Success */
.of-success {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 32px 24px;
  gap: 16px;
}
.of-success-badge {
  width: 48px;
  height: 48px;
  border-radius: 999px;
  background: #d1fae5;
  color: #059669;
  display: flex;
  align-items: center;
  justify-content: center;
}
.of-success-badge svg { width: 28px; height: 28px; }
.of-success h3 { margin: 0; font-size: 16px; font-weight: 600; }

/* Annotator (full-shadow overlay) */
.of-annot {
  position: fixed;
  inset: 0;
  z-index: 2147483200;
  background: #09090b;
  display: flex;
  flex-direction: column;
  outline: none;
}
.of-annot-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px;
  background: #18181b;
  color: #fff;
}
.of-annot-title { font-size: 14px; font-weight: 500; }
.of-annot-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.of-seg {
  display: flex;
  align-items: center;
  border: 1px solid #3f3f46;
  border-radius: 8px;
  overflow: hidden;
}
.of-seg button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  background: #27272a;
  color: #d4d4d8;
  cursor: pointer;
}
.of-seg button.of-active { background: #52525b; color: #fff; }
.of-seg button svg { width: 14px; height: 14px; }
.of-colors { display: flex; align-items: center; gap: 6px; padding-left: 4px; }
.of-color {
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 999px;
  cursor: pointer;
  padding: 0;
}
.of-color.of-active { outline: 2px solid #fff; outline-offset: 1px; }
.of-annot-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  font: inherit;
  font-size: 12px;
  color: #fff;
  background: #3f3f46;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}
.of-annot-btn:hover { background: #52525b; }
.of-annot-btn:disabled { background: #27272a; color: #71717a; cursor: not-allowed; }
.of-annot-btn.of-primary { background: #4f46e5; }
.of-annot-btn.of-primary:hover { background: #4338ca; }
.of-annot-btn svg { width: 14px; height: 14px; }
.of-annot-stage {
  flex: 1;
  overflow: auto;
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.of-annot-canvas-wrap { position: relative; display: inline-block; max-width: 100%; max-height: 100%; }
.of-annot-canvas-wrap img { display: block; max-width: 100%; max-height: calc(100vh - 110px); object-fit: contain; }
.of-annot-overlay { position: absolute; inset: 0; width: 100%; height: 100%; }
.of-annot-overlay.of-cursor-text { cursor: text; }
.of-annot-overlay.of-cursor-cross { cursor: crosshair; }
.of-annot-text-input {
  position: absolute;
  transform: translateY(-2px);
  padding: 2px 6px;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  background: rgba(24, 24, 27, 0.8);
  border: 2px solid;
  border-radius: 4px;
  outline: none;
  min-width: 130px;
}
.of-annot-foot {
  padding: 8px 16px;
  background: #18181b;
  font-size: 12px;
  text-align: center;
}
.of-annot-foot .of-hint { color: #d4d4d8; }
.of-annot-foot .of-err { color: #f87171; }
`
