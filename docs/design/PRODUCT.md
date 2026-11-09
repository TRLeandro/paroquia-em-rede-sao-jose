# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Usuários internos:** pessoas da paróquia com ações e alcances explícitos, configurados por gestores de acesso; não há papéis fixos de autorização.
- **Membros e responsáveis legais**: coroinhas (muitos menores de idade) e acólitos, ou pais/responsáveis, abrindo um link recebido pelo WhatsApp no celular, sem login, para informar disponibilidade e confirmar ciência de convocação.
Mobile público e admin desktop têm o mesmo peso (confirmado).

## Product Purpose
Informatizar o ciclo mensal de escalas litúrgicas do Santuário Nossa Senhora de Fátima (Palmas, TO), substituindo Google Forms + montagem manual + PDF no WhatsApp, que hoje consomem ~24h de trabalho voluntário por mês. Sucesso: coleta de disponibilidade pelo celular, escala prévia equilibrada por rodízio, montagem e aprovação por capacidades; mesma pessoa pode executar ambas se autorizada, convocações e lembretes automáticos.

## Positioning
Feito para o rito real de uma paróquia: grade fixa de missas, missas solenes e esporádicas, menores de idade com responsável legal e LGPD, aprovação final por permissão global, e WhatsApp como canal principal (Magic Link sem senha).

## Operating Context
- Ciclo mensal: formulário de disponibilidade aberto até o prazo definido por quem pode abrir coleta, escala montada ~1 semana antes do mês, montagem por alcance, aprovação final por ação global, publicação.
- Grade de horários fixa (muda raramente): Missa Semanal 19:30, Vigília Dominical sáb 18:00, Missa Dominical dom 08:00 e 19:00; missas solenes e de última hora (ex.: exequial) fora da grade.
- O calendário litúrgico do ano é importado (.ics) por quem possui a ação de importação e define nome e cor das missas; não há indicador de tempo litúrgico na barra lateral.
- Projeto Integrador de Sistemas de Informação, UNITINS, 2º semestre de 2026, fase piloto.

## Capabilities and Constraints
- Stack de produção: Angular 22 com TailwindCSS (mobile-first), Django REST, PostgreSQL, Celery/Redis, gateway WhatsApp (Evolution API).
- O protótipo é o próprio frontend publicado no modo de demonstração (GitHub Pages), com contas fictícias; o mock usa o mesmo catálogo de permissões.
- Implementado: raiz única e contas comuns com permissões e alcances por ação. Grupos são modelos copiados, sem herança. Membro/Responsável pode usar links públicos sem conta.
- Dados pessoais só no perfil individual. Não há log de auditoria de acessos.
- Todas as telas seguem o redesenho. Relatórios e assiduidade saíram do MVP.
- Sem app nativo nesta fase.

## Brand Commitments
- Cores do Santuário: azul-marinho e dourado devem ser mantidos (confirmado pelo usuário).
- Nome: "Paróquia em Rede"; instituição "Santuário Nossa Senhora de Fátima".
- Idioma: português do Brasil.
- Direção visual: padrão SaaS limpo, no nível de acabamento de Linear/Notion (escolha do usuário na rodada de direção).

## Evidence on Hand
- Requisitos e casos de uso em `docs/` (contexto.md, PRD, casos de uso RF 1-9).
- Nenhum logo oficial fornecido; não inventar um logotipo como se fosse oficial.
- Nomes de membros no protótipo são fictícios.

## Product Principles
1. O rito manda: a interface segue o calendário e as ações autorizadas, sem inferir acesso por título eclesial.
2. Um toque no celular: quem vem do WhatsApp resolve sem senha e sem instrução.
3. Dados de menores são sagrados: LGPD visível e acesso mínimo. Há datas de cadastro e atualização, mas não há log de auditoria de acessos.
4. Equilíbrio no serviço: rodízio justo e visível entre os membros.

## Accessibility & Inclusion
Público inclui crianças (coroinhas a partir de ~9 anos) e pais/responsáveis de várias idades, no celular; exige texto legível, alvos de toque grandes e contraste AA.

## Evolução de acesso aprovada

A nova gestão de usuários e grupos está implementada nesta branch. Mantém o design atual; a página entra entre Missas e Configurações. Detalhes na [seção 2 das regras](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). A estrutura de conta é independente da participação como membro.

Gestão simplificada de usuários: janela em Membros por capacidade, sem seletor de pastoral, com lista geral de modelos autorizados, prévia com os alcances exatos e retirada preservando conta e acessos diretos. Não usa papéis fixos; ver [UC 2.6](../casos-de-uso/rf-2/caso_de_uso_uc2.6.md) e [regras 2.8](../REGRAS_NEGOCIO.md#28-gestão-simplificada-de-coordenadores).
