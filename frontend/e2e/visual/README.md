# Evidências visuais do MVP

> **Nova gestão de acesso: especificação aprovada, implementação pendente.** Exemplos de perfis e contas deste guia ainda pertencem ao código anterior. Para o alvo sem perfis fixos, consulte [regras](../../../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e [contrato](../../../docs/contracts/frontend-auth.md). Não tratar resultados históricos como validação da mudança.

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

## Alcance da comparação

Foram capturadas as 12 telas do protótipo em 390, 768, 1024 e 1440px e revisados
os pares de estrutura, posições e estados. Foram corrigidos grade mensal,
slots, agenda móvel de Escalas, diálogos, tabelas internas com rolagem, cores,
layout de convocação, calendário público e posição da ação de salvar.

As referências da implementação verificam regressões; **não certificam igualdade
com o protótipo usando a mesma massa de dados**. As capturas originais usam nomes,
contagens, meses e estados fixos diferentes dos dados da API. Esse requisito da
comparação continua pendente, e não deve ser considerado aceito por uma suíte
com screenshots verdes.

## Diferenças e pendências por tela

| Tela            | Conferência                                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Login           | Estrutura revisada; removidas instruções de login simulado e índice do protótipo.                                      |
| Painel          | Indicadores e ciclo refletem API; sem contagens de ciência/cadastros não fornecidas pelo dashboard.                    |
| Membros         | Chips seguem o catálogo real; filtros de aprovação/situação existentes ainda diferem das abas de estado do protótipo.  |
| Cadastro/edição | Responsável condicional e contrato preservados; ainda há dicas fixas nos campos que precisam ser movidas para a ajuda. |
| Perfil          | Sem histórico de serviço, log de acessos e arquivo LGPD ausentes do contrato.                                          |
| Homologação     | Sem formação/arquivo LGPD fictícios; aprovação/recusa persistem no servidor.                                           |
| Escalas         | Calendário e ocupação reais; publicação só após envio ao pároco, conforme servidor.                                    |
| Missas          | Catálogo vem da API (pastorais cadastradas); mês/estado reais e grade inteira, sem dados fixos.                        |
| Última hora     | Vagas de todas as pastorais e seleção do mês; hora/minuto em listas.                                                   |
| Perfis          | Todas as Pessoas elegíveis da API, chips e busca; sem tempo de serviço inventado.                                      |
| Disponibilidade | Prazo real, sem regra fixa de cinco dias; sem quantidade de postos que a resposta pública não fornece.                 |
| Ciência         | Sem equipe/horário de chegada ausentes da resposta pública; confirmação real.                                          |

Além da massa de dados comum, permanece a necessidade de concluir a revisão
estrita de todos os textos/controles contra o protótipo; em particular a barra
de filtros de Membros e as dicas fixas de Cadastro não devem ser classificadas
como fiéis ainda.
