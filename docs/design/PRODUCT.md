# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Coordenadores de pastoral** (Coroinhas ~30 pessoas, Acólitos ~20): montam a escala mensal e gerem membros da própria pastoral. A convocação de última hora é de Pároco e Administrador.
- **Pároco**: visão geral de todas as pastorais, homologa cadastros de novos membros e aprova a escala final.
- **Membros e responsáveis legais**: coroinhas (muitos menores de idade) e acólitos, ou pais/responsáveis, abrindo um link recebido pelo WhatsApp no celular, sem login, para informar disponibilidade e confirmar ciência de convocação.
- **Admin de sistema** (suporte UNITINS): gestão técnica e perfis de acesso.
Mobile público e admin desktop têm o mesmo peso (confirmado).

## Product Purpose
Informatizar o ciclo mensal de escalas litúrgicas do Santuário Nossa Senhora de Fátima (Palmas, TO), substituindo Google Forms + montagem manual + PDF no WhatsApp, que hoje consomem ~24h de trabalho voluntário por mês. Sucesso: coleta de disponibilidade pelo celular, escala prévia equilibrada por rodízio, homologação em duas etapas (coordenador → pároco), convocações e lembretes automáticos.

## Positioning
Feito para o rito real de uma paróquia: grade fixa de missas, missas solenes e esporádicas, menores de idade com responsável legal e LGPD, aprovação final do pároco, e WhatsApp como canal principal (Magic Link sem senha).

## Operating Context
- Ciclo mensal: formulário de disponibilidade aberto até o prazo definido pelo pároco, escala montada ~1 semana antes do mês, validação do coordenador, validação final do pároco, publicação.
- Grade de horários fixa (muda raramente): Missa Semanal 19:30, Vigília Dominical sáb 18:00, Missa Dominical dom 08:00 e 19:00; missas solenes e de última hora (ex.: exequial) fora da grade.
- O calendário litúrgico do ano é importado (.ics) pelo administrador e define nome e cor das missas; não há indicador de tempo litúrgico na barra lateral.
- Projeto Integrador de Sistemas de Informação, UNITINS, 2º semestre de 2026, fase piloto.

## Capabilities and Constraints
- Stack de produção: Angular 22 com TailwindCSS (mobile-first), Django REST, PostgreSQL, Celery/Redis, gateway WhatsApp (Evolution API).
- O protótipo é o próprio frontend publicado no modo de demonstração (GitHub Pages), com perfis simulados (Pároco, Coordenador, Admin).
- Perfis de login: Pároco, Coordenador e Admin. Membro/Responsável usa links públicos, sem perfil de login.
- Dados pessoais só no perfil individual. Não há log de auditoria de acessos.
- Todas as telas seguem o redesenho. Relatórios e assiduidade saíram do MVP.
- Sem app nativo nesta fase.

## Brand Commitments
- Cores do Santuário: azul-marinho e dourado devem ser mantidos (confirmado pelo usuário).
- Nome: "Paróquia em Rede"; instituição "Santuário Nossa Senhora de Fátima".
- Idioma: português do Brasil.
- Direção visual: padrão SaaS limpo, no nível de acabamento de Linear/Notion (escolha do usuário na rodada de direção).

## Evidence on Hand
- Requisitos e casos de uso em `docs/` (contexto.md, PRD, casos de uso RF 1–9).
- Nenhum logo oficial fornecido; não inventar um logotipo como se fosse oficial.
- Nomes de membros no protótipo são fictícios.

## Product Principles
1. O rito manda: a interface segue o calendário e a hierarquia reais da paróquia (coordenador valida, pároco aprova).
2. Um toque no celular: quem vem do WhatsApp resolve sem senha e sem instrução.
3. Dados de menores são sagrados: LGPD visível e acesso mínimo. Há datas de cadastro e atualização, mas não há log de auditoria de acessos.
4. Equilíbrio no serviço: rodízio justo e visível entre os membros.

## Accessibility & Inclusion
Público inclui crianças (coroinhas a partir de ~9 anos) e pais/responsáveis de várias idades, no celular; exige texto legível, alvos de toque grandes e contraste AA.
