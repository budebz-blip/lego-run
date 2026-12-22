export function initRotatePrompt(): void {
  const el = document.getElementById('rotate-prompt');
  if (!el) return;

  el.innerHTML = `
    <div class="rotate-phone-icon">↻</div>
    <div style="font-size:40px;" aria-hidden="true">↔️</div>
  `;

  const update = (): void => {
    const isPortrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
    el.hidden = !isPortrait;
  };
  update();
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
}
