/** Horizontal rotation lock removed — game plays natively in vertical portrait like Super Mario Run. */
export function initRotatePrompt(): void {
  const el = document.getElementById('rotate-prompt');
  if (el) el.hidden = true;
}
