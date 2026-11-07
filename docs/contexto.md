# Levantamento de requisitos — Paróquia em Rede

> **Transição de acesso aprovada em 05/11/2026.** Menções abaixo a perfis fixos, promoção/rebaixamento, pastoral única ou aprovação pelo Pároco registram o sistema/planejamento anterior; não são requisitos do novo modelo. A referência atual é [usuários, permissões e modelos de grupo](REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Implementação local concluída em 06/11/2026; comandos/resultados históricos abaixo não substituem as validações desta entrega.

**Instituição:** Santuário Nossa Senhora de Fátima
**Documento:** consolidação das respostas ao roteiro de levantamento de requisitos.

> **Registro histórico do levantamento.** Desde então o projeto mudou em alguns pontos, por decisão do mantenedor: existem **funções na escala** (cadastradas por pastoral), a hospedagem é **Azure + Cloudflare** (não Oracle), o calendário litúrgico é importado, e o mínimo de escalações por membro e as mensagens de boas-vindas e aniversário **não foram implementados**. O comportamento vigente está no código e em `docs/contracts/`.
>
> Este documento contém apenas o que foi informado nas respostas ao roteiro. Junto com o mapa de processos, é a fonte de verdade para a elaboração dos requisitos funcionais e não funcionais.

---

## 1. Visão geral da instituição e das pastorais

**1. Pastorais existentes e participantes das escalas**
As pastorais do Santuário são: Ministros da Sagrada Eucaristia, Acólitos, Coroinhas, Pastoral dos Leitores e Pastoral da Música. Por enquanto, apenas **Coroinhas e Acólitos** participarão do sistema de escalas.

**2. Tamanho das pastorais**
Coroinhas: cerca de 30 pessoas. Acólitos: cerca de 20 pessoas.

**3. Frequência das escalas**
Mensais.

**4. Eventos especiais**
Sim. Missas solenes (ex.: Assunção de Nossa Senhora) já entram na escala marcadas como solenes. Missas esporádicas também entram — por exemplo, a missa de domingo à noite, que geralmente é solene.

**5. Coordenação**
Cada pastoral tem sua própria coordenação e se organiza de forma independente. O padre tem visão geral sobre todas as pastorais.

---

## 2. Como as escalas são feitas atualmente

**6. Passo a passo atual**
1. Os coordenadores enviam um formulário aos membros para coletar disponibilidade (ex.: "tenho disponibilidade para servir domingo à noite").
2. Os coordenadores analisam as respostas.
3. Entre os disponíveis para cada celebração, selecionam a quantidade necessária (ex.: seis pessoas para a missa de domingo à noite).
4. Os selecionados são convocados e aparecem na escala.
5. O padre verifica a escala montada.
6. Após a verificação, a escala é enviada aos grupos em PDF.

**7. Ferramentas utilizadas hoje**
Google Forms (coleta de disponibilidade) e WhatsApp (divulgação). A escala final é distribuída como PDF, sem aplicativo específico.

**8. Antecedência da montagem**
Cerca de uma semana antes do fim do mês — ou seja, aproximadamente uma semana antes do início do mês seguinte.

**9. Definição de datas e horários das celebrações**
Existe uma grade de horários fixos ao longo da semana. Os horários mudam eventualmente, mas raramente: a grade atual está em vigor há cerca de um ano e a anterior durou cerca de três anos. Precisam ser alteráveis, mas não mudam com frequência.

**10. Validação e aprovação**
Os coordenadores de cada pastoral montam e validam a escala. Em seguida o padre faz a validação final. Só então a escala é divulgada.

---

## 3. Pessoas envolvidas e papéis

**11. Papéis no processo**
- **Envia o formulário:** coordenadores de cada pastoral.
- **Monta a escala:** coordenadores, a partir das disponibilidades.
- **Aprova:** coordenadores validam; o padre faz a validação final.
- **Consulta:** os membros.
- **Participa (escalados):** membros das pastorais de Coroinhas e Acólitos.

**12. Visão geral das escalas**
Apenas o padre tem acesso a todas as escalas. Cada coordenador acessa somente a escala da sua própria pastoral.

**13. Entrada de novo membro**
O padre faz a formação com o candidato. Concluída a formação, o membro é encaminhado ao coordenador, que faz o cadastro. Os coordenadores são responsáveis por todo o cadastro e atualização dos membros; o padre tem acesso, mas não é seu papel.

**14. Saída ou afastamento**
Primeiro há uma conversa com o padre e o coordenador. Se, após essa conversa, for verificado que o afastamento ou a saída se justifica, a pessoa é efetivamente afastada.

---

## 4. Problemas e dificuldades atuais

**15. Maiores dificuldades**
- Coleta de disponibilidade: cada membro precisa enviar a sua ao coordenador, o que torna o processo trabalhoso.
- A montagem manual da escala leva cerca de um fim de semana inteiro.
- Depois de montada, é preciso verificar a combinação de pessoas em cada celebração.
- Os avisos aos escalados são manuais e precisam ser repetidos ao longo de todo o mês.

**16. Erros nas escalas**
- **Do lado do membro (frequente):** esquecer a escala, não consultá-la ou se confundir sobre ela.
- **Nunca ocorreu:** escalar a mesma pessoa em dois lugares ao mesmo tempo; publicar horário errado.
- **Já ocorreu:** escalar a pessoa em período diferente do que ela havia informado; datas erradas na escala.

**17. Trocas e faltas de última hora**
Resolvidas informalmente entre os próprios membros escalados. O coordenador não é avisado. É frequente.

**18. Conflito entre pastorais**
Atualmente não ocorre.

**19. Atividade que mais consome tempo**
O aviso aos escalados e a criação da escala.

**20. O que deveria ser automático**
Automatizar o aviso aos escalados e a criação das escalas. Isso já seria suficiente.

---

## 5. Regras e restrições das escalas

**21. Regras de distribuição**
- **Quantidade por celebração:** varia conforme o tipo — comum/semanal (~2), dominical (~4), solene/especial (~6). Valores aproximados e **configuráveis** no sistema.
- **Rodízio:** existe. Quem já serviu só volta a ser escalado depois que os demais também tiverem servido. Deve ser implementado no sistema.
- **Intervalo mínimo entre escalações:** não existe.
- **Máximo de escalações:** não existe — a pessoa pode servir quantas vezes quiser na semana ou no mês.
- **Mínimo de escalações:** existe, e o valor deve ser **editável** no sistema; quem define são os coordenadores e o valor pode mudar.
- **Objetivo do rodízio:** evitar sobrecarga de qualquer membro.

**22. Restrições de dias/horários por pessoa**
Não existe restrição que impeça alguém de ser escalado em determinado dia ou horário. A escalação parte da disponibilidade informada pelo próprio membro. Nada impede que a pessoa sirva em outras missas para as quais não foi escalada.

**23. Funções na escala**
**Não existem funções na escala.** As funções são definidas no momento da celebração, fora do sistema.

**24. Participação em mais de uma pastoral**
É possível, mas não é comum. Uma pessoa em duas pastorais não pode ser convocada para a mesma celebração em ambas — a mesma celebração não pode ter a mesma pessoa duas vezes. Exigirá um algoritmo para impedir a duplicidade. Ressalva: cenário relevante para fase posterior (leitores, ministros); na primeira fase, com apenas coroinhas e acólitos, não se aplica.

**25. Prioridade em conflito**
Depende da quantidade de pessoas disponíveis em cada pastoral para aquela celebração. Um membro de duas pastorais é alocado na que estiver com maior necessidade naquela celebração.

---

## 6. Comunicação e divulgação

**26. Comunicação da escala**
PDF enviado nos grupos de WhatsApp de cada pastoral.

**27. Lembrete**
Feito majoritariamente no próprio dia da celebração.

**28. Confirmação de presença**
Em geral não há confirmação; os membros simplesmente comparecem. Em celebrações mais importantes e nas missas dominicais, os coordenadores perguntam no grupo quem vai e cobram individualmente. Muitas vezes as pessoas não respondem, o que prejudica a comunicação.

**29. Consequência da ausência**
Atualmente não há nenhuma consequência para quem não confirma ou não comparece.

**30. Visibilidade das escalas**
Públicas dentro da comunidade: o PDF fica disponível no grupo geral de WhatsApp.

---

## 7. Dados e informações necessários

**31. Informações da escala**
Data, horário e nome da pessoa escalada. O local é sempre o mesmo, portanto não precisa constar. O tipo de celebração normalmente não aparece — apenas quando é solene ou dominical/especial. **Não há função na escala.** O contato do membro será armazenado no sistema (necessário para os avisos por WhatsApp), mas não precisa aparecer na escala geral divulgada.

**32. Dados de cada pessoa no sistema**
Nome; telefone; telefone do responsável; pastoral; data de nascimento; disponibilidade; situação (ativo/inativo). E-mail apenas para os usuários do sistema (coordenadores e padre), não para os membros, por enquanto.

**33. Histórico**
É importante guardar a quantidade de vezes que cada membro foi convocado. Quanto às escalas, basta manter a do último mês — não há necessidade de armazenar escalas antigas.

**34. Normas eclesiásticas**
Não existe norma formal da igreja ou diocese a respeitar. O processo é informal e varia de paróquia para paróquia.

---

## 8. Expectativas para o sistema

**35. Lista de desejos**
Por enquanto, o escopo já definido é suficiente. Desejo futuro: um algoritmo mais elaborado, com sugestões de escalação.

**36. Usuários do sistema**
- **Padre:** acesso a todas as escalas e ao conjunto do sistema.
- **Coordenadores:** gerenciam os membros e a escala da própria pastoral.
- **Membros:** não fazem login — acessam pelo WhatsApp, por link, e informam disponibilidade por formulário dentro do próprio sistema.

**37. Geração da escala**
O sistema gera uma escala prévia automaticamente, considerando apenas os membros que informaram disponibilidade para cada celebração e priorizando quem serviu menos vezes (contagem de convocações no membro). A escala prévia passa primeiro pelo coordenador, que revisa e edita se necessário; em seguida vai para o padre, que faz a verificação final e também pode editar. Só após essa aprovação a escala é publicada.

**38. Notificações**
WhatsApp é o único canal para os membros: avisos de escala, boas-vindas e mensagens de aniversário. E-mail apenas para recuperação de senha dos usuários do sistema (padre e coordenadores). SMS não será utilizado.

**39. Formas de acesso**
Sistema web, acessível por computador e por celular pelo navegador. Sem aplicativo nativo nesta fase. Membros acessam por link enviado via WhatsApp.

**40. Relatórios e informações de gestão**
Quantidade de vezes que cada membro foi convocado, possivelmente com um gráfico dos que mais serviram. A quantidade de celebrações não entra no relatório. Frequência/presença não é necessária neste primeiro momento — o foco do sistema é avisar.

**41. Orçamento e restrições de infraestrutura**
Hospedagem prevista em VM gratuita da Oracle Cloud — recurso incerto. A API oficial do WhatsApp (Meta) é paga e cara, inviável para o orçamento. Será usada API não oficial, com risco de bloqueio, cancelamento ou instabilidade. Essa é a principal limitação técnica do projeto.

**42. Responsáveis pelos dados**
Os coordenadores cadastram e mantêm atualizados os dados dos membros. O padre pode consultar, mas não é seu papel.

---

## 9. Prioridades e critérios de sucesso

**43. Funcionalidade prioritária**
O envio da escala aos membros.

**44. Critério de sucesso**
O problema será considerado resolvido quando o sistema conseguir armazenar os membros e enviar a escala a cada um deles por WhatsApp.

**45. Prazo**
Não há prazo definido pela paróquia. O projeto seguirá o cronograma acadêmico definido com a professora no template do Termo de Abertura.

---

## Pontos a validar com a paróquia

1. **Valores da quantidade de membros por tipo de celebração** (~2 semanal, ~4 dominical, ~6 solene) são estimativas — confirmar os números reais com os coordenadores.
2. **Valor do mínimo de escalações por membro** — não informado; será definido pelos coordenadores na configuração do sistema.
3. **Momento do lembrete:** hoje o aviso é dado no dia da celebração; o mapa de processos prevê aviso automático 24h antes. Mudança de processo a validar.
4. **Boas-vindas e mensagem de aniversário:** mencionadas como desejadas, mas não constam do mapa de processos. Decidir se entram no escopo desta entrega.
