// Botões do formulário de demonstração (sem onclick no HTML, por causa da CSP).
document.addEventListener("click", e => {
  const b = e.target.closest("[data-acao]");
  if (!b) return;
  const d = document.querySelector("dialog");
  if (b.dataset.acao === "abrir-demo") d.showModal();
  if (b.dataset.acao === "fechar-demo") b.closest("dialog").close();
});
