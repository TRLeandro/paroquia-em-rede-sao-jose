# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Coordenadores de pastoral** (Coroinhas ~30 pessoas, Acólitos ~20): montam a escala mensal, gerem membros, convocam, no computador.
- **Pároco**: visão geral de todas as pastorais, homologa cadastros de novos membros e aprova a escala final.
- **Membros e responsáveis legais**: coroinhas (muitos menores de idade) e acólitos, ou pais/responsáveis, abrindo um link recebido pelo WhatsApp no celular, sem login, para informar disponibilidade e confirmar ciência de convocação.
- **Admin de sistema** (suporte UNITINS): gestão técnica e perfis de acesso.
Mobile público e admin desktop têm o mesmo peso (confirmado).

## Product Purpose
Informatizar o ciclo mensal de escalas litúrgicas do Santuário Nossa Senhora de Fátima (Palmas, TO), substituindo Google Forms + montagem manual + PDF no WhatsApp, que hoje consomem ~24h de trabalho voluntário por mês. Sucesso: coleta de disponibilidade pelo celular, escala prévia equilibrada por rodízio, homologação em duas etapas (coordenador → pároco), convocações e lembretes automáticos.

## Positioning
Feito para o rito real de uma paróquia: grade fixa de missas, missas solenes e esporádicas, menores de idade com responsável legal e LGPD, aprovação final do pároco, e WhatsApp como canal principal (Magic Link sem senha).

## Operating Context
- Ciclo mensal: formulário de disponibilidade aberto por ~5 dias, escala montada ~1 semana antes do mês, validação do coordenador, validação final do pároco, publicação.
- Grade de horários fixa (muda raramente): Missa Semanal 19:30, Vigília Dominical sáb 18:00, Missa Dominical dom 08:00 e 19:00; missas solenes e de última hora (ex.: exequial) fora da grade.
- Calendário litúrgico (tempo comum, advento etc.) aparece na interface.
- Projeto Integrador de Sistemas de Informação, UNITINS, 2º semestre de 2026, fase piloto.

## Capabilities and Constraints
- Stack de produção: Angular 17+ com TailwindCSS (mobile-first), Django REST, PostgreSQL, Celery/Redis, gateway WhatsApp (Evolution API).
- O protótipo é um arquivo Claude Design (`.dc.html`, runtime x-dc com React), navegável, com índice e perfis simulados (Pároco, Coordenador, Admin).
- Perfis RBAC: Pároco, Coordenador, Membro/Responsável (público via link), Admin.
- Dados pessoais só no perfil individual; acessos registrados em log de auditoria (RNF 1.3).
- Telas já entregues (Dashboard Geral, Escalas Litúrgicas, Calendário Litúrgico, Relatórios & Assiduidade) existem no visual antigo; o redesenho das 10 telas novas passa a ser o padrão a que as entregues vão migrar.
- Sem app nativo nesta fase.

## Brand Commitments
- Cores do Santuário: azul-marinho e dourado devem ser mantidos (confirmado pelo usuário).
- Nome: "Paróquia em Rede"; instituição "Santuário Nossa Senhora de Fátima".
- Idioma: português do Brasil.
- Direção visual: padrão SaaS limpo, no nível de acabamento de Linear/Notion (escolha do usuário na rodada de direção).

## Evidence on Hand
- Requisitos e casos de uso em `docs/` (contexto.md, PRD, casos de uso RF 1–8).
- Nenhum logo oficial fornecido; não inventar um logotipo como se fosse oficial.
- Nomes de membros no protótipo são fictícios.

## Product Principles
1. O rito manda: a interface segue o calendário e a hierarquia reais da paróquia (coordenador valida, pároco aprova).
2. Um toque no celular: quem vem do WhatsApp resolve sem senha e sem instrução.
3. Dados de menores são sagrados: LGPD visível, acesso mínimo, tudo auditado.
4. Equilíbrio no serviço: rodízio justo e visível entre os membros.

## Accessibility & Inclusion
Público inclui crianças (coroinhas a partir de ~9 anos) e pais/responsáveis de várias idades, no celular; exige texto legível, alvos de toque grandes e contraste AA.
