// Botões do formulário de demonstração (sem onclick no HTML, por causa da CSP).
// Todo link "#demo" (Solicitar demonstração, Agendar demo...) abre o formulário direto, em vez de só rolar a página.
document.addEventListener("click", e => {
  const d = document.querySelector("dialog");
  const link = e.target.closest('a[href="#demo"]');
  if (link) { e.preventDefault(); d.showModal(); d.querySelector("input")?.focus(); return; }
  const b = e.target.closest("[data-acao]");
  if (!b) return;
  if (b.dataset.acao === "abrir-demo") { d.showModal(); d.querySelector("input")?.focus(); }
  if (b.dataset.acao === "fechar-demo") b.closest("dialog").close();
});

// Envio do pedido de demonstração: vai para o demo.php (Hostinger), que manda o e-mail.
const form = document.getElementById("lead");
if (form) form.addEventListener("submit", async e => {
  e.preventDefault();
  const msg = form.querySelector("#msg"), bt = form.querySelector(".demo-enviar"), f = new FormData(form);
  msg.className = "demo-msg";
  const falta = [["nome", "Preencha seu nome."], ["academia", "Preencha o nome da academia."]].find(([n]) => String(f.get(n) || "").trim().length < 2);
  if (falta) { msg.textContent = falta[1]; form.querySelector(`[name="${falta[0]}"]`).focus(); return; }
  if (!form.querySelector('[name="email"]').checkValidity() || !f.get("email")) { msg.textContent = "Confira o e-mail."; form.querySelector('[name="email"]').focus(); return; }
  bt.disabled = true; bt.textContent = "Enviando…"; msg.textContent = "";
  try {
    // Formato simples de formulário (urlencoded): passa melhor por firewall/CDN que o multipart.
    let r;
    try { r = await fetch("/site/demo.php", { method: "POST", body: new URLSearchParams(f), headers: { Accept: "application/json" } }); }
    catch (falha) { console.error("demo.php sem resposta:", falha); throw new Error("Não consegui conectar ao servidor. Confira a internet e tente de novo; se continuar, escreva para contato@bjjcore.com.br."); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.msg || "Não consegui enviar agora. Tente de novo em alguns minutos.");
    form.innerHTML = `<button type="button" class="demo-x" data-acao="fechar-demo" aria-label="Fechar">×</button>
      <div class="demo-ok"><b>✓</b><h2>Pedido recebido!</h2><p class="demo-sub">Obrigado, ${String(f.get("nome")).split(" ")[0].replace(/[<>&"]/g, "")}. Vamos falar com você em breve para marcar a demonstração.</p></div>
      <button type="button" class="btn demo-enviar" data-acao="fechar-demo">Fechar</button>`;
  } catch (err) {
    msg.textContent = err.message; bt.disabled = false; bt.textContent = "Enviar pedido →";
  }
});
