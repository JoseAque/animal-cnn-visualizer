/* ==========================================================================
   Language toggle — EN | ES pill, mounted in the header.
   ========================================================================== */
window.App = window.App || {};
App.UI = App.UI || {};

App.UI.LanguageToggle = (function () {
  function mount(containerId) {
    const container = document.getElementById(containerId);
    container.innerHTML = `
      <button data-lang="en" class="active">EN</button>
      <button data-lang="es">ES</button>
    `;
    container.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.getAttribute('data-lang');
        App.I18n.setLanguage(lang);
        container.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
  }
  return { mount };
})();
