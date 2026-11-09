# Evidências visuais do MVP

> **Gestão de acessos implementada localmente.** Exemplos históricos de perfis não concedem acesso no modelo atual. Consulte [regras](../../../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e [contrato](../../../docs/contracts/frontend-auth.md). Não tratar resultados históricos como validação da mudança.

`baselines/chromium/` guarda referências da implementação para `toHaveScreenshot`.
São imagens deliberadamente versionadas, distintas das capturas temporárias na
raiz desta pasta (ignoradas pelo Git). Cobrem 360, 390, 768, 1024 e 1440px.

A suíte real usa relógio de teste fixo em `2026-10-28T12:00:00-03:00`, com
PostgreSQL real e fixtures determinísticas. `E2E_NOW` permite mudar esse relógio,
mas exige nova revisão das referências. O relógio só altera os processos de
E2E, nunca o servidor de desenvolvimento já existente.

```bash
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/google/chrome/chrome \
E2E_API_PORT=8002 npm run test:e2e:real
```

O protótipo antigo em HTML foi removido: as referências em `baselines/` comparam a
própria implementação entre versões.

## Alcance da comparação histórica

Foram capturadas as 12 telas do protótipo em 390, 768, 1024 e 1440px e revisados
os pares de estrutura, posições e estados. Foram corrigidos grade mensal,
slots, agenda móvel de Escalas, diálogos, tabelas internas com rolagem, cores,
layout de convocação, calendário público e posição da ação de salvar.

As referências da implementação verificam regressões; **não certificam igualdade
com o protótipo usando a mesma massa de dados**. As capturas originais usam nomes,
contagens, meses e estados fixos diferentes dos dados da API. Esse requisito da
comparação continua pendente, e não deve ser considerado aceito por uma suíte
com screenshots verdes.

## Estado atual e limites

A comparação descrita acima é histórica. A implementação atual usa filtros e abas de Membros, cadastro de Pessoa existente, gestão de contas por permissões e a tela Segurança da conta. Essas entregas não foram certificadas visualmente por esta revisão documental; imagens de referência só devem ser alteradas após revisão humana.

| Área | Comportamento conferido no código |
| --- | --- |
| Membros | Filtros de pastoral e situação, busca, linha que abre perfil e ações autorizadas no detalhe |
| Cadastro | Responsável para menor e reutilização autorizada de Pessoa existente, com versão e dados preservados |
| Usuários e grupos | Permissões por ação/alcance, modelos opcionais na criação completa e cópias sem herança |
| Escalas | Publicação em EM_MONTAGEM ou AGUARDANDO_APROVACAO, conforme permissão própria; envio prévio não é obrigatório |
| Disponibilidade | API usa fim_coleta; texto e medidor do frontend ainda usam uma janela ilustrativa de cinco dias, conforme limite documentado nas regras |
| Ciência | Resposta pública contém os dados da missa e do convocado; a interface calcula chegada 30 minutos antes, sem campo próprio da API |
| Segurança da conta | Lista das sessões próprias e encerramento individual; sem cartão de navegadores confiáveis ou ação em lote na tela |

O build, os testes unitários e os cenários E2E aprovados não comprovam por si só fidelidade visual integral. Cenários desabilitados também não são evidência de funcionamento. Estado funcional e limites atuais estão no [contexto](../../../docs/CONTEXTO_PROJETO.md) e nos [contratos](../../../docs/contracts/).
