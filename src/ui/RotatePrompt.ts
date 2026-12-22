export function initRotatePrompt(): void {
  const el = document.getElementById('rotate-prompt');
  if (!el) return;

  el.innerHTML = `
    <div class="rotate-phone-icon">↻</div>
    <h2 style="margin:0;font-size:26px;">Tourne ton téléphone !</h2>
    <p style="margin:0;font-size:15px;opacity:0.88;max-width:260px;">
      Brique Lecture se joue en mode paysage pour mieux voir les sauts et les mots.
    </p>
  `;

  const update = (): void => {
    const isPortrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
    el.hidden = !isPortrait;
  };
  update();
  window.addEventListener('resize', update);
  window.addEventListener('orientationchange', update);
}
