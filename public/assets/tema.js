// Aplica o tema antes do CSS carregar, para não piscar o tema errado.
// Temas: dark · light · purple. Ordem: escolha salva > preferência do sistema operacional > escuro.
(function () {
  var t = null;
  try { t = localStorage.getItem('is-theme'); } catch (e) { }
  if (t !== 'light' && t !== 'dark' && t !== 'purple') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
})();
