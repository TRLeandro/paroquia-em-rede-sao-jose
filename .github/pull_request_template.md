## O que muda

<!-- Resumo da mudança. -->

<!-- Vincule a issue quando houver. Use Closes #numero somente se este PR a concluir. -->

## Como testar

<!-- Comandos executados, resultados e passos para o revisor conferir.
Informe limitações ou verificações não executadas. Em docs, valide links e diff. -->

## Contratos, dados e segurança

<!-- Se aplicável: mudanças de API/permissões, migrations, impacto sobre dados e
compatibilidade. Caso contrário, escreva "Não se aplica". Não inclua segredos ou
dados reais. Orientações: AGENTS.md e SECURITY.md. -->

## Checklist

- [ ] Commits no padrão `tipo(escopo): resumo`
- [ ] Validações adequadas à mudança executadas e resultados descritos acima

**Se mexe em tela do frontend**
- [ ] Segue o protótipo (`docs/design/README.md` tem o link de cada tela)
- [ ] Conferido no celular (360-480px) e no desktop

**Se altera o protótipo (`docs/design/`)**
- [ ] Testei o protótipo localmente
- [ ] Atualizei o `DESIGN.md`, se mudou cor, fonte, espaçamento ou componente
- [ ] Só dados fictícios
