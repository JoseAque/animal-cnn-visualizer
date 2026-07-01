/* ==========================================================================
   Header UI — GitHub identity, project title, clickable animal class chips.
   ========================================================================== */
window.App = window.App || {};
App.UI = App.UI || {};

App.UI.Header = (function () {
  const GITHUB_USER = 'JoseAque';
  const GITHUB_AVATAR = 'https://avatars.githubusercontent.com/u/105752782?s=400&u=66437471b58f7673fa89fa828e1f5ad9c23d70a5&v=4';
  const REPO_URL = 'https://github.com/JoseAque'; // TODO: update once the repo is published

  let onAnimalSelected = null;

  function mount(onAnimalSelectedCb) {
    onAnimalSelected = onAnimalSelectedCb;

    document.getElementById('gh-identity').innerHTML = `
      <img src="${GITHUB_AVATAR}" alt="${GITHUB_USER}" />
      <span class="gh-user">@${GITHUB_USER}</span>
    `;
    document.getElementById('gh-identity').addEventListener('click', () => {
      window.open(REPO_URL, '_blank', 'noopener');
    });

    renderAnimalTabs();
    App.I18n.onChange(renderAnimalTabs);
  }

  function renderAnimalTabs() {
    const wrap = document.getElementById('animal-tabs');
    wrap.innerHTML = '';
    App.Classes.forEach((c, idx) => {
      const chip = document.createElement('div');
      chip.className = 'animal-chip';
      chip.dataset.classIndex = idx;
      chip.style.setProperty('--chip-color', c.color);
      const name = App.I18n.getLanguage() === 'en' ? c.nameEn : c.nameEs;
      const displayName = name.charAt(0).toUpperCase() + name.slice(1);
      chip.innerHTML = `<span class="chip-swatch" style="background:${c.color}"></span><span class="name">${displayName}</span>`;
      chip.addEventListener('click', () => onAnimalSelected && onAnimalSelected(c, idx));
      wrap.appendChild(chip);
    });
  }

  function markWinner(classIndex) {
    document.querySelectorAll('.animal-chip').forEach((chip) => {
      chip.classList.toggle('winner', Number(chip.dataset.classIndex) === classIndex);
    });
  }

  function clearWinner() {
    document.querySelectorAll('.animal-chip').forEach((chip) => chip.classList.remove('winner'));
  }

  return { mount, markWinner, clearWinner };
})();
