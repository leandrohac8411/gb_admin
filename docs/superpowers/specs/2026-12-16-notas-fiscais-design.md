# Notas fiscais (lista para emitir) — desenho

Aprovado pelo Leandro em 16/12/2026 (opção 1 de 3).

## Por quê
A academia (Ltda, Microempresa, CNAE 8591-1/00 Ensino de esportes, DF) precisa emitir NFS-e das mensalidades.
No DF, desde o fim de 2026 a ME/Simples emite pelo **Emissor Nacional** (gov.br). Automatizar a emissão custa
(empresa de notas) ou exige guardar o certificado A1 no servidor; por agora, o painel prepara tudo e a pessoa
emite à mão ou manda a planilha ao contador.

## Objetivos
- Financeiro › visão **Notas fiscais**: as mensalidades **pagas no mês** (data do pagamento) com tomador
  (quem paga: o aluno adulto ou o responsável do kids), CPF, aluno, valor, data, forma e a descrição pronta.
- Números do mês: a emitir (quantas e valor), emitidas, sem CPF (com link para a ficha).
- Por linha: **Copiar dados** (texto para colar no Emissor Nacional) e **Marcar emitida** (número opcional; desfaz).
- **Baixar planilha do mês** (CSV para o Excel, separador ;) para o contador.

## Fora
Venda de produtos (mercadoria, outro tipo de nota); emissão automática (opções 2 e 3, depois).

## Caminhos considerados
1. Lista para emitir/contador — escolhido: custo zero, nada sensível no servidor.
2. Empresa de notas (API paga) — depois, se o volume crescer.
3. Emissor Nacional direto pelo PHP — exige o certificado A1 no Hostinger; depois, se for o caso.

## Decisões
- Mês = mês do `pagoEm` (regime de caixa); valor = `valor` do lançamento; sem pagamento ou valor 0 fica fora.
- Descrição: "Mensalidade de jiu-jítsu — Dezembro 2026 — aluno X"; plano de N meses: "Plano de N meses de
  jiu-jítsu a partir de Dezembro 2026 — aluno X"; taxa: "Taxa de matrícula — jiu-jítsu — aluno X".
- Marcar emitida grava `nota: { emitidaEm, numero }` no próprio lançamento (balde mensalidades).
- CPF ausente ou inválido: a linha avisa "sem CPF" e não sai em "Copiar" sem o aviso.
