# Conferência das regras do multiacademia

As regras do banco (`firestore.rules`) são testadas pelo texto (`tests/regras-academias.test.mjs`). Sem Java não roda o emulador do Firebase, então esta lista confere na prática o que o teste de texto não alcança.

## Antes de publicar
- `firebase deploy --only firestore:rules` **compila as regras antes de publicar**. Se houver erro de escrita, ele recusa e nada muda no banco. Rode e confira que terminou com "Deploy complete!".

## Conferência (fase 1 publicada, app local, com uma "Academia Teste" e duas contas de teste)
Use duas contas de e-mail suas, uma em cada academia. Marque cada item:

- [ ] **A não lê B.** Entrando como equipe da Academia Teste, o painel mostra só os dados dela; nada da GB Sobradinho aparece.
- [ ] **Suspensa bloqueia.** No `#bjjcore`, suspenda a Academia Teste. A conta dela, ao recarregar, vê "Acesso suspenso". O portal de um aluno dela também não abre. Reative e confira que tudo volta.
- [ ] **Aluno só da própria academia.** Um aluno liberado na Academia Teste entra no portal e vê só as aulas e eventos dela.
- [ ] **Convite cria só na academia certa.** Convide um e-mail novo como equipe da Academia Teste. Ao fazer o Primeiro acesso, ele entra na Academia Teste (e não em outra).
- [ ] **Segundo convite recusado.** Convide esse mesmo e-mail pela GB Sobradinho. Ele continua entrando só na Academia Teste.
- [ ] **Equipe não grava as Configurações.** Com uma conta de equipe (não dono), mude algo em Configurações e salve: aparece o aviso de que não salvou.
- [ ] **E-mail de aluno de outra academia.** Na Academia Teste, cadastre como e-mail de aluno um e-mail que já é aluno da GB Sobradinho: aparece "Esse e-mail já está em uso no BJJ Core".
- [ ] **O site no ar continua normal.** Com a fase 1 publicada, `admin.bjjcore.com.br` (versão antiga) continua abrindo e salvando a GB Sobradinho.

## Fase 2
Publicar `firestore.rules.fase2` (copiando-o por cima do `firestore.rules`) **só depois** que:
1. o app novo estiver no ar;
2. a migração da GB Sobradinho estiver conferida;
3. os dados antigos tiverem sido apagados pelo botão do `#bjjcore`.

A fase 2 não deixa mais ninguém mexer no espaço antigo da raiz. Só sobra o diário antigo, que cada aluno leva para dentro da academia ao entrar.
