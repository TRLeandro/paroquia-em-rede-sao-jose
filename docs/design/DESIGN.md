---
name: Paróquia em Rede
description: Gestão de escalas litúrgicas do Santuário Nossa Senhora de Fátima, admin no desktop e público no celular via WhatsApp.
colors:
  bg: "#F4F5F7"
  surface: "#FFFFFF"
  surface-2: "#F8F9FB"
  line: "#E3E6EB"
  line-2: "#D0D5DD"
  ink: "#0E1A2E"
  ink-2: "#344054"
  muted: "#5B6576"
  placeholder: "#6B7483"
  navy: "#16305A"
  navy-h: "#0F2446"
  navy-side: "#12284C"
  navy-50: "#EEF2F8"
  navy-100: "#DCE3EF"
  gold: "#C99A3F"
  gold-ink: "#855E12"
  gold-50: "#FBF5E8"
  gold-200: "#EDDDB6"
  green: "#16794A"
  green-50: "#EBF6F0"
  green-200: "#C3E4D2"
  red: "#B42318"
  red-h: "#9A1D14"
  red-50: "#FEF1EF"
  red-200: "#F6CEC8"
typography:
  display:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: "36px"
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: "32px"
    letterSpacing: "-0.018em"
  headline-mobile:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: "28px"
    letterSpacing: "-0.018em"
  title:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: "24px"
    letterSpacing: "-0.006em"
  title-sm:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: "20px"
  body:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "'cv11', 'ss01'"
  body-lg:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: "20px"
  label:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
  caption:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.5
  stat:
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: "32px"
    letterSpacing: "-0.02em"
    fontFeature: "'tnum'"
  mono:
    fontFamily: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace"
    fontSize: "12.5px"
    fontWeight: 400
rounded:
  sm: "6px"
  nav: "7px"
  md: "8px"
  seg: "10px"
  lg: "12px"
  xl: "14px"
  full: "999px"
spacing:
  "1": "4px"
  "1.5": "6px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "7": "28px"
  "8": "32px"
  "12": "48px"
components:
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.navy-h}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-secondary-hover:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.ink}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.md}"
    height: "36px"
  button-gold:
    backgroundColor: "{colors.gold-50}"
    textColor: "{colors.gold-ink}"
    rounded: "{rounded.md}"
    height: "36px"
  button-danger:
    backgroundColor: "{colors.red}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    height: "36px"
  button-danger-hover:
    backgroundColor: "{colors.red-h}"
  button-danger-soft:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.red}"
    rounded: "{rounded.md}"
    height: "36px"
  button-danger-soft-hover:
    backgroundColor: "{colors.red-50}"
  button-sm:
    height: "30px"
    padding: "0 10px"
  button-lg:
    height: "44px"
    padding: "0 18px"
  icon-button:
    textColor: "{colors.muted}"
    rounded: "{rounded.md}"
    size: "32px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "40px"
  input-search:
    height: "36px"
    padding: "0 12px 0 34px"
  badge-neutral:
    backgroundColor: "#F2F4F7"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.full}"
    padding: "0 8px"
    height: "22px"
  badge-gold:
    backgroundColor: "{colors.gold-50}"
    textColor: "{colors.gold-ink}"
    rounded: "{rounded.full}"
    height: "22px"
  badge-green:
    backgroundColor: "{colors.green-50}"
    textColor: "{colors.green}"
    rounded: "{rounded.full}"
    height: "22px"
  badge-red:
    backgroundColor: "{colors.red-50}"
    textColor: "{colors.red}"
    rounded: "{rounded.full}"
    height: "22px"
  badge-navy:
    backgroundColor: "{colors.navy-50}"
    textColor: "{colors.navy}"
    rounded: "{rounded.full}"
    height: "22px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "20px"
  note-gold:
    backgroundColor: "{colors.gold-50}"
    textColor: "#5E430E"
    rounded: "{rounded.md}"
    padding: "12px 14px"
  note-navy:
    backgroundColor: "{colors.navy-50}"
    textColor: "#233B63"
    rounded: "{rounded.md}"
    padding: "12px 14px"
  note-green:
    backgroundColor: "{colors.green-50}"
    textColor: "#12512F"
    rounded: "{rounded.md}"
    padding: "12px 14px"
  note-red:
    backgroundColor: "{colors.red-50}"
    textColor: "#7A1A12"
    rounded: "{rounded.md}"
    padding: "12px 14px"
  sidebar:
    backgroundColor: "{colors.navy-side}"
    textColor: "#C9D3E4"
    width: "240px"
  nav-item:
    textColor: "#C9D3E4"
    rounded: "{rounded.nav}"
    padding: "0 10px"
    height: "34px"
  sidebar-footer:
    backgroundColor: "{colors.navy-side}"
    padding: "12px 10px 14px"
  table-row:
    textColor: "{colors.ink-2}"
    padding: "10px 20px"
    height: "64px"
  table-header:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.muted}"
    typography: "{typography.caption}"
    height: "40px"
  tab:
    textColor: "{colors.muted}"
    height: "52px"
  mobile-header:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    padding: "14px 20px 22px"
  deadline-strip:
    backgroundColor: "{colors.gold-50}"
    padding: "14px 20px"
  mobile-row:
    backgroundColor: "{colors.surface}"
    padding: "10px 14px"
    height: "60px"
  mobile-row-selected:
    backgroundColor: "{colors.navy-50}"
  dialog:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    width: "520px"
  avatar:
    backgroundColor: "{colors.navy-50}"
    textColor: "{colors.navy}"
    rounded: "{rounded.full}"
    size: "32px"
---

# Design System: Paróquia em Rede

## Overview

**Creative North Star: "A Sacristia Organizada"**

A ferramenta some e a tarefa fica. É o cânone de SaaS administrativo (acabamento de Linear/Notion/Vercel) vestido com as duas cores do Santuário: o azul-marinho estrutura, o dourado marca o que é pastoral e pendente. Fundo neutro frio, superfícies brancas com borda de 1px e sombra quase imperceptível, uma única família sans (Inter) com números tabulares, ícones de traço único. Nada decorativo: a hierarquia vem de peso tipográfico, cor semântica e alinhamento.

Dois contextos com o mesmo peso. No desktop admin, sidebar marinho de altura total (com identidade da conta e notificações no rodapé), sem barra superior, título de página com a ação primária à direita e conteúdo em painel ou linhas de tabela densas (64px). No celular público, vindo do WhatsApp sem login, cabeçalho marinho compacto, faixa dourada de prazo, linhas de toque de 60px agrupadas por semana e uma ação fixa no rodapé.

O sistema recusa explicitamente o visual antigo: papel creme, serifa Lora e rótulos dourados espaçados em caixa alta espalhados pela tela. As telas administrativas usam este sistema. Relatórios saiu do escopo do MVP.

**Key Characteristics:**
- Neutro frio + branco + marinho estrutural; dourado raro e com significado.
- Uma família (Inter 400/500/600/700), escala contida de 12,5 a 28px, números tabulares.
- Planos com borda 1px; sombra só como sinal mínimo de superfície, forte apenas em diálogo.
- Raios 8px (controles) e 12px (painéis); pílula para badges e chips.
- Ícones de linha 1.5px em grade de 24px, renderizados como máscara CSS em `currentColor`.
- Estados semânticos fixos: sucesso verde, erro vermelho, pendente dourado, informação marinho.
- Identidade padrão é o wordmark em texto ("Paróquia em Rede" + "Santuário N. Sra. de Fátima"), com suporte opcional a logotipo enviado em Configurações e textos/cor primária parametrizáveis por instância.

**Mapeamento para Angular + Tailwind 4.** Os tokens são definidos no bloco `@theme` de `frontend/src/styles.css`: cores em `--color-*`, raios em `--radius-*`, espaçamento base em `--spacing`, tipografia em `--text-*`, sombras em `--shadow-sh-*` e fontes em `--font-sans`/`--font-mono`. Não há configuração `theme.extend` como fonte desses tokens. Os estilos de componentes e do protótipo usam as variáveis correspondentes; o tema Material fica em `frontend/src/material-theme.scss`.

## Colors

Paleta neutra fria com um azul-marinho estrutural e um dourado reservado; verde e vermelho existem só como estados.

### Primary
- **Marinho do Santuário** (navy): compromisso de marca. Botão primário, aba ativa, linha/dia selecionado, checkbox marcado, links, anel de foco, cabeçalho mobile. Hover escurece para **Marinho Profundo** (navy-h).
- **Marinho da Sidebar** (navy-side): fundo da sidebar admin de altura total e do painel esquerdo do login. Levemente mais escuro que o marinho para separar a moldura do conteúdo.
- **Névoa Marinha** (navy-50) e **Borda Marinha** (navy-100): fundo e borda de seleção (linhas marcadas, pick selecionado, badge/nota informativa, avatar padrão, `::selection`).

### Secondary
- **Dourado do Santuário** (gold): compromisso de marca, usado como preenchimento: barra de prazo (meter), ícone do item ativo na sidebar, ponto de dia marcado no calendário, anel externo de foco sobre marinho. Nunca como cor de texto.
- **Tinta Dourada** (gold-ink): texto e ícone dourado legível (badge "Homologar", botão gold, passo atual do stepper, avatar de pendente).
- **Pergaminho** (gold-50) e **Borda Dourada** (gold-200): fundo e borda de nota pendente, faixa de prazo mobile, badge/botão gold.

### Tertiary (estados)
- **Verde Serviço** (green, green-50, green-200): sucesso e situação "Ativo", confirmação de ciência, percentuais positivos.
- **Vermelho Erro** (red, red-h, red-50, red-200): erro de validação, campo obrigatório (`*`), ações destrutivas (Desativar, Recusar, Sair). Nada mais.

### Neutral
- **Neutro Frio** (bg): fundo da aplicação.
- **Branco** (surface) / **Branco Gelo** (surface-2): painéis e controles; cabeçalho de tabela, rodapé de painel, hover de linha.
- **Linha** (line) / **Linha Forte** (line-2): divisórias e bordas de painel; borda de input, botão secundário, chip.
- **Tinta** (ink), **Tinta 2** (ink-2), **Apagado** (muted), **Placeholder**: texto principal, texto de célula/controle, texto secundário e placeholder. Todos passam AA sobre branco.

A cor do tempo litúrgico é **dado**, não paleta: muda com o calendário e não deve ser reutilizada como cor de interface. O protótipo não exibe mais o tempo litúrgico na sidebar.

### Named Rules
**The Gold Means Pending Rule.** Dourado só marca o que é pastoral e aguarda alguém: homologação, prazo, pendentes, passo atual. Se não há pendência nem prazo, não há dourado.

**The Red Is Only Error Rule.** Vermelho só para erro e ação destrutiva. Alertas de atenção que não são erro usam dourado (pendente) ou marinho (informação).

**The Two Brand Colors Rule.** Marinho (`#16305A`) e dourado são os padrões do Santuário; não introduza um terceiro acento de marca. Em instâncias White-Label, `cor_primaria` pode substituir a cor estrutural por meio da configuração institucional, desde que mantenha razão de contraste WCAG AA `>= 4,5:1` contra `#FFFFFF`.

## Typography

**Display Font:** Inter (com system-ui, -apple-system, Segoe UI, sans-serif)
**Body Font:** Inter (mesma família, pesos 400/500/600/700, carregada do Google Fonts CDN)
**Label/Mono Font:** ui-monospace, SF Mono, Menlo, Consolas, apenas para IDs e nomes de arquivo

**Character:** Uma voz única, neutra e precisa. O contraste vem de peso (400 para corpo, 500 para rótulos e controles, 600 para títulos) e de tracking levemente negativo nos tamanhos grandes. `font-feature-settings: 'cv11', 'ss01'` no corpo.

Inter vem do CDN do Google Fonts. Em ambientes offline ou com o CDN bloqueado, o texto cai no sans do sistema e corre mais largo: teste botões e colunas de tabela com o fallback, e em produção prefira servir Inter localmente (self-host) no bundle Angular.

### Hierarchy
- **Display** (600, 28px/36px, -0.02em): frase de abertura do painel marinho do login. Uso raro.
- **Headline** (600, 24px/32px, -0.018em): título de página admin, ao lado da ação primária. No mobile, **Headline Mobile** (600, 22px/28px) no cabeçalho marinho.
- **Title** (600, 16px/24px): cabeçalho de painel e diálogo. **Title SM** (600, 14px/20px): subtítulos de seção.
- **Body** (400, 14px/1.5): texto padrão, células de tabela, controles. Linhas longas limitadas a ~70ch.
- **Body LG** (600, 15px/20px): nome da missa na linha mobile; botões grandes usam 15px.
- **Label** (500, 13px): rótulos de campo, tabs pequenas, chips, texto de apoio (`small`, 13px/400).
- **Caption** (400, 12,5px): dicas, erros de campo, cabeçalho de tabela (500), metadados. 12px para badges e contadores.
- **Stat** (600, 24px/32px, -0.02em, tabular): números-resumo acima de tabelas.
- **Mono** (12,5px): `#CR-014`, `termo-consentimento-...pdf`.

### Named Rules
**The Tabular Numbers Rule.** Datas, horários, telefones, idades, contagens e estatísticas usam `font-variant-numeric: tabular-nums` para alinhar em coluna.

**The Mono Is For Identifiers Rule.** Monoespaçada só para IDs e nomes de arquivo. Nunca para números, rótulos ou decoração.

**The Sentence Case Rule.** Rótulos, grupos de navegação ("Já entregues") e cabeçalhos de tabela em caixa de frase, 12-13px peso 500. Sem caixa alta espaçada.

## Layout

**Admin desktop.** Sidebar fixa de 240px (sticky, altura 100vh) + coluna principal, sem barra superior: identidade da conta e notificações ficam no rodapé da sidebar, sem pastoral única de coordenação. Conteúdo com padding 28px 32px 48px e largura máxima de 1240px. Cabeçalho de página: breadcrumb opcional (13px) → título 24px + subtítulo, ação primária alinhada à direita na base, 24px abaixo. Formulários longos usam seções em duas colunas (aside de 220px + campos) que colapsam para uma coluna abaixo de 1100px; campos em grade de 2 colunas (gap 16px 20px).

**Tabelas.** Listas de dados são linhas em CSS grid (`.tr` com `grid-template-columns` por tabela), linha mínima de 64px, cabeçalho de 40px em surface-2, ações de ícone alinhadas à direita. No protótipo x-dc, `<table>` HTML não pode ser usada dentro dos templates (daí as linhas em grid); no Angular, use `<table>` real com semântica completa, preservando as mesmas medidas.

**Mobile público.** Largura de referência 360-390px. Cabeçalho marinho compacto (wordmark, título 22px, lead), faixa de prazo dourada logo abaixo, calendário de 7 colunas (dias de 38px), depois a lista de missas: **um painel por semana** (título da semana 13px/600 + intervalo à direita), linhas de toque de **60px** mínimo. Ação principal em **rodapé sticky** (fundo branco 96% com blur de 8px, borda superior), botão de largura total com 52px de altura.

**Página pública responsiva (Disponibilidade, `#disponibilidade`).** A mesma página atende celular, tablet e computador, sem moldura de aparelho e sem barra de status simulada (sem horário nem "link seguro · WhatsApp"). Fundo `bg`, cabeçalho marinho em largura total com wordmark, título e saudação; conteúdo com largura máxima de 1120px e margem lateral de 16/24/32px.

| Largura | Organização |
|---|---|
| < 720px | Uma coluna: prazo, calendário-resumo, missas por semana (lista com linhas de 60px). Ação em rodapé sticky de largura total, com `env(safe-area-inset-bottom)`. |
| 720 a 1023px | Duas colunas: missas à esquerda; coluna de 280px à direita com prazo e calendário, sticky no topo quando a altura da tela permite (≥ 640px). Ação continua no rodapé sticky, com conteúdo limitado a 560px e centralizado. |
| ≥ 1024px | Missas à esquerda; coluna de 340px com prazo e calendário. A ação vira uma **barra flutuante** sticky na largura do conteúdo (raio 12px, sh-2): resumo da resposta e aviso à esquerda, botão de 300px à direita, mensagens de sucesso/erro logo abaixo, junto do botão. |

Quando a área das missas tem 540px ou mais (container query), as linhas viram cartões em grade (`minmax(240px, 1fr)`, gap 8px, borda própria e raio 12px); abaixo disso, mantêm o painel único por semana. Os dias com missa no calendário mensal também são clicáveis e acessíveis por teclado: quando o dia tem 1 missa, o botão (`aria-pressed`) alterna a disponibilidade diretamente; quando tem 2 ou mais missas, o botão (`aria-expanded`) abre um seletor rápido inline logo abaixo da grade com cada horário do dia e o atalho "Marcar todas" / "Desmarcar todas" (exibindo estado visual parcial quando apenas parte das missas está marcada). A lista semanal permanece sincronizada com linhas `<button role="checkbox">` (Tab, Espaço e Enter funcionam).

**Estados sem formulário** (link inválido, link indisponível, prazo encerrado): cabeçalho marinho reduzido só com o wordmark e um cartão de até 480px (ícone de 56px, título 20px/600, texto 14,5px) centralizado na área visível abaixo do cabeçalho, levemente acima do centro óptico. A centralização usa `margin:auto` dentro de um contêiner flex com `min-height` da área visível, nunca posicionamento absoluto: em tela baixa, deitada ou com texto ampliado, a página rola e nada é cortado. Tons: inválido em marinho (cadeado), indisponível em vermelho (alerta, com "Tentar novamente"), prazo encerrado em dourado (relógio, com orientação para procurar a coordenação).

A Confirmação de ciência segue o mesmo padrão: sem moldura de celular nem barra simulada, cabeçalho marinho em largura total, cartão da convocação e, ao lado (a partir de 720px) ou abaixo (celular, no rodapé fixo), o cartão "Sua confirmação" com o botão Confirmar ciência.

**Ritmo.** Passos de 4/6/8/12/16/20/24/28/32/48px. Gaps internos de 8-12px, padding de painel 20px, entre blocos 20-24px.

**Breakpoints observados.** 640px (índice/launcher empilha), 760px (barra lateral do admin vira faixa superior com navegação rolável) e 1100px (seções de formulário colapsam; em Missas, o formulário desce para baixo da grade). Na página pública de disponibilidade, 720px (passa a ter coluna lateral) e 1024px (ação vira barra flutuante), além da container query de 540px na lista de missas. Mobile-first no Tailwind: `sm` 640px, e pontos customizados de 720px, 760px, 1024px e 1100px.

## Elevation & Depth

Híbrido quase plano. Profundidade vem de borda 1px + contraste bg/surface; a sombra é só um fio de assentamento. Sombra real aparece apenas no que flutua: menu dropdown (sh-2) e diálogo (sh-3) sobre scrim marinho a 48%.

### Shadow Vocabulary
- **Assentamento** (`box-shadow: 0 1px 2px rgba(16,24,40,.05)`, sh-1): painéis, inputs, botões primário/secundário, segmento ativo.
- **Flutuante** (`box-shadow: 0 4px 12px -2px rgba(16,24,40,.08), 0 2px 4px -2px rgba(16,24,40,.05)`, sh-2): menus suspensos.
- **Modal** (`box-shadow: 0 20px 40px -8px rgba(14,26,46,.25), 0 8px 16px -8px rgba(14,26,46,.15)`, sh-3): diálogos.

### Named Rules
**The Border First Rule.** Superfícies se separam por borda 1px (line). Sombra maior que sh-1 só em elementos sobrepostos (menu, diálogo).

**The Focus Ring Rule.** Foco visível sempre por `box-shadow`, nunca removido: anel marinho de 3px (`0 0 0 3px rgba(22,48,90,.28)`) em superfícies claras; anel duplo branco + dourado (`0 0 0 2px #fff, 0 0 0 4px gold`) sobre marinho (sidebar, cabeçalho mobile, botão primário, chip ativo); item de navegação usa anel dourado interno de 2px. Inputs em foco: borda marinho + halo `0 0 0 3px rgba(22,48,90,.14)` (vermelho a .14 quando em erro).

## Shapes

Cantos suavemente arredondados e consistentes: 8px para controles (botões, inputs, notas, picks, dias do calendário), 12px para painéis e listas mobile, 14px para diálogos e o ticket de escala, 7px para itens de navegação e segmentos, 6px para itens de menu, pílula (999px) para badges, chips, contadores e a barra de prazo. Avatares são círculos. Checkboxes customizados: 18px com raio 5px (desktop) e 24px com raio 7px (linha mobile), borda 1,5px. Bordas sempre 1px sólidas; a única borda tracejada é o picote do ticket de escala publicada.

**Ícones.** Traço único de 1,5px, grade de 24px, cantos arredondados, desenhados como máscara CSS preenchida com `currentColor` (herdam a cor do texto). Tamanhos 14/16/20/24px (16px padrão). No Angular, um componente de ícone com SVG inline `stroke-width="1.5"` e `stroke="currentColor"` preserva o mesmo comportamento.

## Components

### Buttons
Firmes e discretos; o marinho carrega a decisão.
- **Shape:** raio 8px, altura 36px (sm 30px, lg 44px), padding 0 14px, 14px/500, ícone 16px com gap 8px.
- **Primary:** marinho com texto branco e sh-1; hover marinho profundo. Uma ação primária por cabeçalho de página ou rodapé de diálogo.
- **Secondary:** branco, borda line-2, texto ink-2; hover surface-2.
- **Ghost:** transparente, hover com véu de 5% de tinta.
- **Gold:** pergaminho + tinta dourada, só para ações de pendência (ex.: ver pendentes, homologar).
- **Danger / Danger soft:** vermelho cheio para confirmação destrutiva em diálogo; versão soft (branco, texto vermelho, borda red-200) para ações destrutivas no cabeçalho (Desativar).
- **Disabled:** opacidade .45, sem sombra, cursor bloqueado.
- **Transição:** 150ms em cor/borda/sombra com `cubic-bezier(.22,1,.36,1)`.
- **Icon button:** 32px quadrado, raio 8px, cor muted; hover véu 6% e texto ink.

### Chips
- **Style:** pílula de 30px, borda line-2, fundo branco, 13px/500 ink-2.
- **State:** hover em marinho (borda, texto e fundo navy-50). Usados como atalhos de texto (modelos de aviso).

### Badges
- Pílula de 22px, 12px/500, borda da mesma família de cor; ponto de 6px opcional. Variantes: neutral, muted, navy (info), gold (pendente/homologar), green (ativo), red (erro).

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** branco sobre bg neutro frio.
- **Shadow Strategy:** sh-1 (ver Elevation).
- **Border:** 1px line.
- **Internal Padding:** cabeçalho 16px 20px com divisória; corpo 20px; rodapé 12px 20px em surface-2.

### Notes (avisos em linha)
- Caixa 8px, padding 12px 14px, 13,5px, ícone à esquerda na cor forte da família. Quatro tons: gold (pendente/prazo), navy (informação), green (sucesso), red (erro). O título em negrito abre a frase.

### Inputs / Fields
- **Style:** 40px, borda line-2, raio 8px, fundo branco, sh-1; hover borda `#AEB5C1`. Rótulo 13px/500 ink-2 com 6px abaixo; `*` obrigatório em vermelho. Busca 36px com ícone de lupa à esquerda. Select com chevron desenhado. Textarea mínimo 112px.
- **Focus:** borda marinho + halo marinho 3px a 14%.
- **Error / Disabled:** borda vermelha, mensagem 12,5px vermelha com ícone de alerta abaixo; dica em muted 12,5px.

### Navigation
- **Sidebar:** marinho da sidebar, 240px, wordmark no topo (nome 14px/600 branco + instituição 12px `#93A3BF`), grupos com título 12px/500 em caixa de frase, itens de 34px com ícone 16px. Hover véu branco 6%; ativo véu branco 10%, texto branco 500 e **ícone dourado**; itens indisponíveis apagados (`#7F90AE`).
- **Rodapé da sidebar:** identidade da conta e notificações autorizadas; sem seletor Trocar perfil e sem pastoral única de coordenação. Menu de conta abre para cima e preserva Sair, avatar, cores e dimensões existentes. A raiz é identificada para si sem aparecer na gestão de contas.
- **Tabs:** 52px, 14px/500 muted; ativa em ink com sublinhado marinho de 2px; contador em pílula (ativo navy-50/navy).
- **Mobile:** sem navegação global; cabeçalho marinho com wordmark e voltar.

### Filtros da lista de membros
Pastoral e Situação usam menus de seleção com o mesmo estilo, dentro do painel da lista e na mesma linha da busca por nome no desktop. A faixa usa 8px de espaçamento vertical e 20px nas laterais, acompanhando a altura compacta do cabeçalho de Usuários e grupos. Situação oferece Todos, Ativos, Pendentes e Inativos com os contadores existentes. O filtro de pastoral continua visível apenas quando há mais de uma pastoral consultável. No celular, os campos empilham sem rolagem horizontal.

### Member rows (tabela)
Colunas: Membro, Idade, **Pastoral** e Situação. Clicar na linha abre o detalhe e as ações autorizadas. Listagem, contadores, filtros e pendências respeitam membros.consultar; editar, homologar, aviso e desativar têm permissões e alcances próprios. Não presumir acesso pelo nome da conta ou modelo.
Linha em grid de 64px: avatar 32px (iniciais, navy-50; gold quando pendente) + nome 500 ink; colunas em ink-2 tabular e badge de situação. Em Membros e Usuários, a linha abre o detalhe; ações ficam no perfil e códigos derivados do ID não são exibidos. Hover `#FAFBFC`. Linha inativa em texto `#667085`.

### Mobile mass list (assinatura)
Um painel por semana (borda line, raio 12px). Cada linha: 60px mínimo, data em coluna de 40px (dia 18px/600 tabular + dia da semana 12px), horário 15px/600 + tipo de missa 13px muted, checkbox de 24px à direita; a linha inteira é o alvo (`role=checkbox`). Selecionada: fundo navy-50, dia em marinho, checkbox marinho preenchido. Acima, a **faixa de prazo** dourada (contagem, data-limite tabular e barra de 6px em gold) e o calendário mensal onde dias marcados são marinho com ponto dourado.

### Stepper (homologação)
Passos com círculo de 24px ligados por linha de 2px: concluído marinho cheio com check branco; atual em pergaminho com borda dourada e número em tinta dourada; futuro vazio com borda line-2.

### Dialog
Branco, raio 14px, até 520px, sh-3, sobre scrim `rgba(14,26,46,.48)`. Entrada: scrim fade 180ms, caixa sobe 8px e escala de .98 em 220ms com `cubic-bezier(.22,1,.36,1)`.

### Textos de apoio (ícone de informação)
Explicações, legendas e dicas não ficam fixas na tela nem nos diálogos: ficam atrás de um ícone de informação (i) no canto superior direito, ao lado do fechar. Ao clicar, aparece uma nota marinho-clara logo abaixo do título; clicar de novo esconde. Erros de validação continuam junto do campo.

### Padrão em todas as telas administrativas
Cabeçalho com título (e badges, quando houver), as ações e o botão de ajuda (i) no canto direito, que abre "Como funciona" com os passos daquela tela. Sem subtítulos explicativos, dicas fixas abaixo de campos ou notas de instrução: esse conteúdo vai para a ajuda. Notas fixas só para pendências que pedem ação (ex.: cadastros aguardando homologação, com o botão para resolver). Resultados de ações aparecem em aviso flutuante; ações que não se desfazem (homologar, aprovar cadastro, publicar escala, convocar, aplicar modelo, excluir conta, desativar) pedem confirmação num diálogo Não / Sim. Pop-ups são usados para detalhes e formulários curtos abertos a partir de uma lista ou grade (missa, horário, escala da missa, aviso); formulários longos (cadastro de membro) continuam como página. As telas públicas do celular (disponibilidade, ciência, minha escala) mantêm seus textos de orientação, porque o membro não tem treinamento no sistema.

### Filtro por pastoral
Filtros de pastoral exibem somente o alcance da consulta naquela tela. Cada ação tem seu próprio alcance; consulta ampla não implica edição ampla. Operações globais mostram seu efeito sobre o mês inteiro, sem filtro que sugira restrição. Não existe pastoral fixa de coordenação na barra lateral.
Cores litúrgicas na grade de Missas: verde #E8F4EC, branco #FFFFFF, vermelho #F7CFC9 (borda #D9796C), rosa #FFE8F3 (borda #F5A3C9) e roxo #D9CFF5 (borda #8E78D6), escolhidas para se diferenciarem bem entre si.

### Responsividade
O botão de ajuda (i) fica sempre no canto superior direito do cabeçalho, em qualquer largura. No celular, a barra lateral vira uma barra superior com o nome do sistema e um botão de menu (três tracinhos) que abre a navegação, a pastoral e a conta; escolher uma tela fecha o menu. Tabelas viram linhas compactas (nome e situação em cima; pastoral e ações menores embaixo), sem rolagem lateral. Rodapés de diálogos quebram linha e, abaixo de 520px, os botões ocupam a largura toda.
Em Missas, cada horário na grade aparece com o fundo na cor litúrgica da missa (verde, branco, vermelho, roxo ou rosa); a solenidade continua com o filete dourado.
A tela pública "Minhas escalas" saiu: a escala vai individualmente em PDF para cada membro.
Todas as telas funcionam de 360px ao desktop, sem rolagem horizontal da página. Até 1000px, layouts em duas colunas empilham, seções de formulário perdem a coluna lateral e as grades do mês usam slots compactos (horário em cima, número embaixo). Até 760px, a barra lateral vira faixa superior, campos em grade viram uma coluna, o ciclo da escala usa duas colunas e tabelas largas (membros, acessos) rolam dentro do próprio painel. Na disponibilidade, a partir de 720px a ação de salvar fica na coluna lateral, logo abaixo do calendário; no celular continua no rodapé fixo.

### Diálogos sobre diálogos
O pop-up de horário semanal segue o mesmo formato do pop-up da missa: mesmos campos, mesma ordem e mesmos rótulos (Dia, Horário em hora e minutos, Título litúrgico, Cor litúrgica, Categoria, Vagas para coroinhas e para acólitos), com asterisco de obrigatório em todos menos nas vagas, que aceitam 0 (Solenidade marca a missa como solene). As missas geradas herdam essas informações.
Um formulário secundário aberto a partir de um diálogo (ex.: Novo horário e Editar horário dentro de Gerar missas do mês) abre como outro diálogo por cima, com scrim mais leve (32%) e Cancelar/Salvar no rodapé; ao fechar, o diálogo de baixo continua aberto.

### Avisos flutuantes (toast)
Resultado de ações (salvo, criado, gerado, homologado, erro) aparece num aviso flutuante no canto inferior direito (largura total no celular), até 420px, raio 10px, sh-2, nas cores de nota (verde, marinho ou vermelho), com ícone e botão de fechar; some sozinho em 6 segundos. Não usar notas fixas na página para isso. Erros de validação continuam junto do campo.

### Telas de gestão mensal (Painel, Escalas, Missas)
- **Escalas no mesmo padrão de Missas:** cabeçalho com título, badges de situação, ações (Baixar PDF e Enviar para aprovação / Aprovar e publicar) e botão de ajuda (i); sem subtítulo, notas fixas ou legenda. A grade ocupa a largura toda; clicar numa missa abre um diálogo de até 480px com escalados, barra de ocupação e listas para escalar (quem marcou disponibilidade e outros membros), com (i) para a explicação. Enviar ou publicar pede confirmação e o resultado aparece em aviso flutuante.

- **Grade do mês:** 7 colunas iguais, cabeçalho de dias 12.5px/500 em `surface-2`, células com altura mínima de 108px separadas por borda 1px `line`. Dias sem celebração ficam com número apagado; dias fora do mês ficam em `surface-2`. O dia de hoje tem o número em quadrado marinho.
- **Slot de celebração:** botão de 24px de altura, raio 6px, horário à esquerda e ocupação à direita (`4/4` na escala; em Missas, as vagas da pastoral selecionada na barra lateral, ou a soma de coroinhas e acólitos em Todas as Pastorais), em números tabulares. Com vaga: fundo `gold-50`, borda `gold-200`, ocupação em `gold-ink`. Solene: filete dourado de 3px à esquerda por sombra interna. Selecionado: fundo marinho, texto branco. Fora do filtro: opacidade 30%.
- **Missas (`/calendario`):** o nome visível da área é "Missas". O formulário da missa tem uma linha de vagas por pastoral cadastrada (inteiros, 0 ou mais; 0 = a pastoral não participa). A cor litúrgica fica na própria missa (ou vem da celebração escolhida). Cabeçalho limpo: título, badge de situação do calendário, as ações e, no canto direito, o botão de ajuda (i) com "Como funciona". A grade ocupa a largura toda; o formulário da missa é um diálogo de até 480px que abre ao clicar numa missa (editar), num dia da grade (nova missa já com o dia e a celebração padrão preenchidos) ou em Nova missa. Mês e ano vêm do calendário aberto: Dia em lista ("01 · Qui") e Horário em duas listas, hora (00 a 23) e minutos (00 a 59), também nos horários semanais; Cancelar e Salvar (e Excluir na edição). "Nova missa" abre um diálogo de escolha com três cartões: Missa avulsa, Gerar missas do mês (diálogo de até 760px com os horários semanais e a ação de gerar no rodapé) e Missa de última hora (pop-up maior, com botão "Criar missa", que já convoca). "Homologar calendário" fica desabilitado até existir ao menos uma missa e pede confirmação ("Tem certeza que deseja homologar este calendário?", Não / Sim, homologar). Homologado, o calendário vale para a disponibilidade e as escalas e fica travado: só a missa de última hora continua disponível em Nova missa. A área de Missas exige consulta própria e cada ação global exige sua permissão. O resultado da geração diz quantas missas foram criadas e quais horários já existentes foram mantidos.
- **Detalhe em pop-up:** clicar numa missa abre o pop-up de detalhe (não há painel lateral fixo). Rodapé com "Excluir" à esquerda e "Fechar" à direita; botões de excluir do cabeçalho (Excluir missas, Excluir escala) ficam sempre na ponta direita.
- **Calendário litúrgico em Missas:** cada dia da grade mostra, abaixo do número, uma linha de 11px com a bolinha da cor litúrgica e o nome da celebração padrão (reticências), mais "+N" em marinho quando há outras opções; no celular, a celebração aparece acima das missas do dia. No pop-up da missa, "Celebração do dia" lista as opções como botões de rádio (bolinha da cor, nome e grau à direita) e, por último, "Personalizada" (ícone de lápis, "Título e cor livres"). Com uma celebração escolhida, título litúrgico e cor ficam travados em `surface-2`; "Personalizada" libera os dois e põe o foco no título.
- **Configurações (por capacidade):** exibir somente painéis e ações permitidos: "Identidade da paróquia e escala" (`instituicao.consultar`/`instituicao.editar`), "Comunidades e capelas" (`comunidades.consultar`/`cadastrar`/`editar`/`excluir`), "Calendário litúrgico" (anos importados e botão "Importar calendário", que abre pop-up com área de arquivo `.ics` tracejada e prévia com dias, celebrações, dias com opções e contagem por cor), "Pastorais", "Funções nas missas" e "Mensagens do WhatsApp". A área de edição de mensagens mantém altura estável ao trocar a opção selecionada: 432px no desktop e 552px até 760px de largura, incluindo o seletor móvel de 72px. A lista e o conteúdo do editor têm rolagem interna para conteúdo excedente, preservando a responsividade sem variar a altura do painel entre mensagens. O rodapé com Salvar e Restaurar padrão permanece fixo na base do editor, fora da área rolável, sem mudar de posição ao alternar mensagens.
- **Barra horizontal (`hbar`):** 8px, trilho `#EDEFF3`, preenchimento marinho; dourado quando o dado pede atenção (sobrecarga, cobertura abaixo de 100%); azul suave `#8FA3C4` para a faixa secundária.
- **Ciclo da escala (painel geral):** 5 etapas em colunas iguais, cada uma com barra de 4px (marinho = concluída, dourado = em andamento com progresso, cinza = pendente), título 14px e legenda 12px.

## Do's and Don'ts

### Do:
- **Do** usar marinho (navy) para toda ação primária, seleção e foco, e dourado só para pendência, prazo e homologação.
- **Do** manter o wordmark em texto ("Paróquia em Rede" + "Santuário N. Sra. de Fátima") como toda a identidade.
- **Do** aplicar `tabular-nums` em datas, horários, telefones, idades e contagens.
- **Do** usar anel marinho de 3px em superfícies claras e anel duplo branco + dourado sobre marinho; nunca remover o foco.
- **Do** envolver toda animação e transição em um guard de `prefers-reduced-motion: reduce` (durações a .01ms).
- **Do** usar linhas de toque de 60px, um painel por semana e ação fixa no rodapé nas telas públicas mobile; no desktop, aproveitar a largura (coluna lateral e grade de cartões) em vez de repetir a coluna estreita do celular.
- **Do** separar superfícies com borda 1px e sh-1; reservar sh-2/sh-3 para menu e diálogo.
- **Do** usar ícones de linha 1,5px em `currentColor`, 16px por padrão.

### Don't:
- **Don't** mostrar tela ou ação que a conta não pode usar (desabilitada ou com aviso de bloqueio): ela simplesmente não aparece.
- **Don't** inventar logotipo, selo, monograma ou quadrado dourado como marca: não existe logo oficial.
- **Don't** simular barra de status do aparelho (horário, "link seguro") nem moldura de celular em página pública que também abre no computador.
- **Don't** usar dourado como texto sobre branco (use gold-ink) nem como enfeite sem pendência.
- **Don't** usar vermelho para nada além de erro e ação destrutiva.
- **Don't** usar monoespaçada fora de IDs e nomes de arquivo.
- **Don't** voltar ao visual antigo: papel creme, serifa Lora, rótulos dourados espaçados em caixa alta.
- **Don't** usar `<table>` dentro dos templates x-dc do protótipo (use linhas em grid); no Angular, tabelas reais são o correto.
- **Don't** introduzir uma segunda família tipográfica ou pesos fora de 400/500/600/700.

## Usuários e grupos: implementação

O cabeçalho segue o padrão de Missas: título `h1`, ação Novo usuário/Novo grupo conforme a aba ativa, com ícone de adição à direita, e ajuda (i) no canto superior direito. As abas ficam logo abaixo, seguidas pelo painel de registros, sem uma linha separada para a ação de criação. No celular, a ação ocupa a linha seguinte e a ajuda permanece no topo; durante a edição, a ação de criação fica oculta.

Em Usuários e grupos, o aviso de espera usa Carregando… abaixo do título da página, com texto small, role=status e margem inferior de 20px, seguindo o Painel geral; não inserir Processando dentro da tabela.

A listagem segue o painel de Membros: abas Usuários/Grupos com contadores dentro do painel, busca local por nome à direita (ignorando caixa e acentos), cabeçalho de colunas em fundo suave, avatar de iniciais e situação da conta em etiqueta. O rodapé informa a quantidade exibida e o total da aba; a lista apresenta todos os resultados, sem paginação. No celular, busca e ações quebram linha, e os registros empilham sem rolagem horizontal. Não há filtro por pastoral nesta gestão, pois os alcances pertencem a cada permissão.

Página entre Missas e Configurações (última), com contas e modelos. Editor por ação com Permitir/Negar e alcance: fixo sem pastoral/global ou seletor múltiplo com etiquetas removíveis e Todas incluindo futuras. Permitir tudo marca Todas as pastorais nas ações por pastoral; Negar tudo preserva os alcances. Ambos só gravam em Salvar. Aplicar grupo exige prévia e confirmação de substituição integral. Mostrar Último modelo aplicado, sem herança. Criar conta para Pessoa existente/nova; raiz oculta e protegida; confirmação para retirar a própria gestão, sem autoexclusão/autodesativação. Seguir [RF 2](../casos-de-uso/rf-2/) e [regras](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Usar rótulos acessíveis, teclado, foco visível e layout responsivo sem ocultar alcance.

### Pontuação dos textos

Não usar travessão nos textos da interface. Usar frases diretas, dois-pontos ou parênteses conforme o contexto.

### Colunas da lista de usuários

Exibir Usuário (nome e e-mail), Último grupo aplicado e Situação. Quando não houver histórico, mostrar Nenhum grupo aplicado. Toda a linha abre a edição, inclusive avatar, e-mail, grupo, situação e espaços vazios. O botão do nome estende sua área de clique à linha inteira e mantém acesso nativo por teclado (Enter e Espaço), foco visível e indicação de hover. Editar, Desativar e Excluir não aparecem como ações nas linhas de usuários; desativação/reativação e exclusão ficam no editor, com as confirmações e proteções existentes. A coluna de grupo é informação histórica, sem associação permanente. No celular, exibir seu rótulo junto ao valor. A aba Grupos preserva suas ações atuais.

### Identificação e interação na lista de membros

A linha inteira abre o perfil, com destaque de fundo suave ao passar o mouse, como na lista de usuários, preservando o link acessível por teclado e as ações de homologação. Não exibir códigos derivados da pastoral e do ID (como #AC-015) na lista ou no cabeçalho do perfil. Nome, avatar, pastoral e situação identificam o membro; o ID permanece interno.

### Cabeçalho da edição de usuário

Seguir o perfil de Membros: caminho Usuários e grupos > nome, avatar grande, nome como título, situação em etiqueta e e-mail abaixo. O caminho volta à lista. Desativar/Reativar e Excluir ficam à direita no cabeçalho, preservando confirmações e a proteção da própria conta. Os campos e permissões ficam no painel abaixo, sem as abas da listagem. Os nomes na listagem não recebem sublinhado, inclusive no hover e no foco; manter destaque de fundo na linha e foco visível.

### Dados da conta em pop-up

No cabeçalho do usuário, Editar abre um diálogo com nome, nascimento, telefone e e-mail, com Cancelar e Salvar alterações, validação, foco contido e retorno ao botão ao fechar. Salvar envia dados_pessoais, pessoa_version, e-mail e versão da conta, sem transferir a Pessoa e sem substituir permissões. As validações de Membro e responsável permanecem na API. Grupos e permissões são editados separadamente na página.

### Acabamentos e navegação de edição

Usuários usa somente a ajuda global do layout, sem segundo ícone local. O editor respeita o arredondamento externo do painel; a busca mantém margem vertical de 8px e recuo lateral de 20px no desktop. A edição de membro mostra Membros > nome do membro > Editar, com links para lista e perfil. O nome no caminho vem do cadastro carregado, sem acompanhar o rascunho do formulário.

### Ordem das permissões e rodapé

Manter próximas as permissões do mesmo assunto, na sequência: gestão de usuários e grupos, membros (incluindo Gerenciar usuários em Membros e LGPD), pastorais, funções, painel, calendário e coleta, horários, missas, escala e disponibilidades, convocações, calendário litúrgico, mensagens e WhatsApp. É só ordenação: não criar divisões, títulos ou seções por assunto na tabela. Preservar a ordem do catálogo dentro de cada assunto, inclusive ao buscar, sem reordenar pelas seleções do usuário. No desktop, Permitir tudo e Negar tudo ficam à esquerda e Cancelar e Salvar à direita no mesmo rodapé, alinhados verticalmente. Permitir quebra responsiva no celular sem rolagem horizontal.

### Avisos e modelos de grupo

Resultados e falhas de operações de usuários e grupos usam o ToastService padrão, no canto inferior direito, sem faixas fixas de sucesso/erro no topo. Erros de validação permanecem junto ao formulário e falhas de carga oferecem nova tentativa. Grupos seguem a lista de usuários: avatar, nome sem sublinhado e linha inteira clicável, sem coluna de ações. Ao abrir, mostrar caminho, avatar e nome no cabeçalho, com Editar (nome em pop-up) e Excluir (com confirmação). Permissões permanecem na página e são salvas separadamente do nome do grupo.

### Ritmo de espaçamento em Usuários e grupos

Preservar itens, ações e ordem. Usar o ritmo das listas administrativas: linhas com mínimo de 64px, padding 10px 20px no desktop, cabeçalho de colunas com mínimo de 40px e intervalo de 16px entre colunas. No editor, separar título e conteúdo por 20px, configuração de grupo e busca por 24px e busca e tabela por 16px. Busca de permissão com rótulo acima e gap de 8px. Linhas de permissão com padding 12px 20px e etiquetas compactas; rodapé separado por 24px, sem margem inferior acumulada. No celular, padding de 16px nas linhas e espaçamentos de seção de 16-20px. Diálogos usam 20px após o título e 24px antes das ações.

### Diálogos de usuários e grupos

Usar o componente compartilhado app-dialogo, como em Missas, para confirmação, edição de dados e prévia de aplicação de grupo. Manter título h2, botão de fechar, conteúdo com padding do sistema e rodapé action-row com fundo suave e separador. Preservar campos, confirmações e validações. Diálogos curtos usam 480px; a prévia comparativa usa 840px, sempre limitada pela largura da tela. Fechar por X, Esc ou fundo equivale a cancelar e não grava; durante uma operação, aguardar sua conclusão antes de fechar.

Na edição de usuários e grupos, alinhar verticalmente o ícone de ajuda ao centro da barra de ações do cabeçalho, reservando espaço à direita para evitar sobreposição.

No perfil de Membros, a ajuda também acompanha o centro da barra de ações (Desativar, Editar e Enviar aviso), com espaço reservado à direita no celular.

### Editor de permissões aprovado em cartões

Aplicar a proposta visual 3: barra compacta com modelo, aplicar e busca; um cartão por permissão, com Permitir e Negar rotulados à direita. Somente permissões POR_PASTORAL têm expansão pelo nome/seta. Na expansão, manter seletor de pastorais e etiquetas removíveis por X, inclusive a etiqueta Todas as pastorais. Usar somente Todas as pastorais no rótulo; a ajuda explica que inclui futuras pastorais e difere da seleção nominal das atuais. GLOBAL e SEM_PASTORAL não têm expansão nem seletor. Preservar ordem por assunto, dependências, confirmação de aplicação, salvamento e rodapé. No celular, o nome fica acima das duas escolhas, sem rolagem horizontal.

### Escolha segmentada de permissão

Permitir/Negar usam um único controle segmentado à direita, com opções lado a lado e seleção em fundo marinho e texto branco. Manter rádios nativos, rótulos explícitos, navegação por teclado e foco visível. O cartão mantém a mesma superfície e borda nas duas opções. A seleção é indicada apenas pelo segmento marinho; o círculo fica vazado, sem ponto interno. No celular, o controle ocupa a linha abaixo do nome. Seleção de pastorais, dependências e salvamento não mudam.

Os avisos de dependências e das ações Permitir tudo/Negar tudo usam toast informativo no canto inferior direito, sem faixa fixa no editor. O seletor de modelo usa a seta padrão do sistema, com recuo de 14px da borda direita e padding de 40px para não sobrepor o texto.

O botão Aplicar grupo usa esse rótulo curto, mantendo a prévia e confirmação existentes. Permitir tudo marca Todas as pastorais para as ações por pastoral, sem gravar antes de Salvar.

Confirmações de atividade e exclusão em Usuários e grupos usam título específico com ação e nome da conta/grupo. O corpo explica a preservação de dados ou permissões. O botão de confirmação repete Desativar, Reativar ou Excluir; desativar e excluir usam btn-danger-soft (contorno vermelho), reativar mantém a ação primária. Cancelar permanece secundário.

Modelo de grupo usa o select.input padrão de Categoria em Missas, com os mesmos estilos e foco, sem sobrescritas locais de preenchimento. A listagem de grupos tem colunas Grupo e Usuários; a quantidade indica contas cujo último modelo aplicado é aquele grupo, inclusive desativadas. A ajuda esclarece o significado histórico, sem associação permanente.

Na edição de modelos de grupo, o título Grupos e permissões e a busca compartilham a mesma linha no desktop, com título à esquerda e busca à direita; no celular, empilham. Os demais campos e ações permanecem iguais.

A coluna Usuários na lista de grupos fica à direita do painel, com 120px no desktop e contagens centralizadas sob o título. A prévia de aplicação compartilha a ordem do editor (por assunto) e usa Todas as pastorais nos resumos; a explicação sobre futuras pastorais fica apenas na ajuda.

Na coluna Usuários dos grupos, manter a posição do título e centralizar as quantidades abaixo do texto do cabeçalho, sem deslocar a coluna inteira.

Ajuste da lista de grupos: posicionar a coluna Usuários à direita do painel (120px no desktop), mantendo as quantidades centralizadas abaixo do título.

### Gestão simplificada em Membros

Quem possui coordenacoes.gerenciar ou acessos.gerenciar vê Usuários no cabeçalho de Membros. Abrir app-dialogo com abas Com acesso, Permitir acesso e Configurar grupos (somente gestão completa), sem seletor de pastoral. Usar a lista geral de modelos autorizados; modelos com gestão de acessos ou de usuários em Membros não são elegíveis. Candidatos e alcances seguem as regras 2.8 e 2.9. No celular, reorganizar linhas e permitir rolagem das abas dentro da janela.

Nomear abre formulário curto com modelo autorizado e e-mail somente para conta nova; Continuar abre prévia com permissões e alcances explícitos, inclusive globais. Confirmar nomeação salva; Cancelar não grava. Retirar mostra título com nome e explica preservação de conta e outros acessos, com botão vermelho vazado. Resultados em toast. Ajuda explica cópia sem herança, origens independentes e limitações globais. O editor de usuários sinaliza nomeações adicionais e indica onde retirá-las.

### Usuários no contexto de Membros

O cabeçalho de Membros oferece apenas Usuários para a gestão simplificada; remover dali o botão que redirecionava a Usuários e grupos. A janela usa Usuários, Usuários com acesso, Permitir acesso, Alterar modelo e Retirar acesso, sem títulos organizacionais fixos. Busca por pessoa e Nova pessoa abrangem funcionários e outros não membros, preservando a lista geral de modelos autorizados. Nova pessoa pede nome, nascimento, telefone opcional, e-mail e modelo; a prévia confirma a criação antes de gravar. Não alterar a entrada administrativa Usuários e grupos do menu principal.


Em Usuários de Membros, as ações Alterar modelo e Retirar ficam agrupadas com 8px entre si. O cadastro usa o rótulo Novo usuário, campos com 20px de intervalo e indicação visual dos obrigatórios; telefone é identificado como opcional. A criação continua vinculada à confirmação da conta.

O botão Novo usuário da gestão administrativa abre um diálogo de identificação e e-mail, com o mesmo espaçamento do cadastro simplificado. Mantém a opção de vincular Pessoa existente sem conta. A criação não exibe o editor de permissões: permite escolher um modelo de grupo opcional e copia seus acessos após confirmar quando selecionado; o perfil individual concentra ajustes detalhados.


Os diálogos Novo usuário em Membros e em Usuários e grupos apresentam nome, nascimento, telefone opcional, modelo e E-mail para a nova conta, na mesma ordem e com botão Continuar. Na gestão administrativa o modelo é opcional e a lista inclui todos os modelos. Na simplificada o modelo é obrigatório e limitado à lista geral autorizada. A confirmação administrativa cria a conta já com a cópia do modelo; permissões detalhadas permanecem no perfil.

A explicação sobre acessos diretos e concessões da gestão simplificada aparece na ajuda do ícone de informação em Usuários e grupos, sem aviso permanente acima do editor de permissões.

Os perfis individuais de usuário e de grupo não repetem o título Grupos e permissões dentro do cartão. Os campos e a busca de permissões permanecem disponíveis.

No editor de grupos, Buscar permissão ocupa toda a largura disponível do cartão.


Editar dados do usuário apresenta nome, nascimento, telefone e e-mail em coluna, com o mesmo intervalo de 20px do cadastro. Modelo de grupo é opcional em Usuários e grupos, tanto na criação quanto na edição de acessos. Na criação administrativa, Sem modelo de grupo permite continuar e criar conta sem permissões. Em Membros permanece obrigatório.


A janela Usuários em Membros segue a prévia aprovada com Com acesso, Permitir acesso e Configurar modelos em abas. Novo usuário, informação e fechar ficam no cabeçalho. A busca sem lupa e a lista seguem os espaçamentos de Usuários e grupos. No celular, abas rolam horizontalmente dentro da janela e linhas se reorganizam sem rolagem da página. Configurar modelos só existe para gestores completos. Não há filtro de pastoral na listagem; cada concessão identifica sua pastoral, e a escolha ocorre ao conceder acesso ou configurar modelos.


Revisão de 06/11/2026 (substitui o fluxo anterior por pastoral): a janela Usuários em Membros não solicita nem exibe pastoral. Configurar modelos libera uma lista geral; operadores podem aplicar qualquer modelo autorizado, com cópia exata de seus alcances, inclusive fora das pastorais do operador. Configuração exige gestão completa; modelos administrativos continuam bloqueados. Migration 0022 preserva concessões antigas e inicia a lista geral vazia, para liberação explícita pelo administrador. Ver regras 2.8 e contrato frontend-auth para o fluxo atual.

A janela Usuários em Membros mantém altura estável de até 720px, limitada à altura útil da tela. Título, ações, abas, busca, cabeçalhos de coluna e contagem permanecem fora da área rolável. Somente as linhas ou a lista de modelos rolam internamente. O aviso de modelos não autorizados fica visível acima do rodapé, sem margem vazia excessiva. Outros diálogos preservam seu dimensionamento habitual.


### Confirmação de novo usuário e grupos em Membros

A confirmação de novo usuário usa parágrafos sem margens acumuladas, com 4px entre eles e 24px antes das ações. Somente essa confirmação tem rodapé sem divisória e com a mesma superfície do conteúdo. Preservar os demais diálogos.

Em Membros > Usuários, usar Grupo aplicado, Alterar grupo, Configurar grupos, Salvar grupos e Grupo no seletor. A configuração apresenta apenas o título Grupos disponíveis para conceder acesso antes das opções. Grupos inelegíveis continuam desabilitados conforme a seção 2.8 das regras de negócio, com motivo visível e associado ao checkbox: permite gerenciar acessos ou usuários. A ajuda mantém a explicação da cópia independente das permissões e dos alcances.

### Pop-ups de informação

Componente único `app-info-dialogo` (textos em `shared/components/info-dialogo/informativos.ts`). Cabeçalho no estilo dos painéis: título de 18px com linha divisória e X à direita. Abaixo, resumo de uma frase em cinza, de 2 a 4 tópicos com ícone em quadro de 32px (título 14px/600, texto 13px) e, se necessário, um alerta final: azul para informação, dourado para efeito amplo, vermelho para ação irreversível. Só entra o que não é óbvio na tela, sem texto genérico; tela sem informativo próprio não mostra o botão de ajuda. Diálogos internos (escalar missa, gerar missas do mês) abrem o mesmo pop-up em vez de faixa embutida.

### Ajustes de celular (até 760px)

Usuários e grupos: abas com o número ao lado do nome; cartão de usuário com nome, e-mail e situação na mesma linha e "Último grupo" em linha discreta abaixo. Editor de permissões: alcance sempre abaixo do nome; rodapé com Permitir tudo e Negar tudo lado a lado e, após uma linha, Cancelar e Salvar com a mesma largura. Membros > Usuários: abas dividem a largura, sem rolagem lateral. Escalas: mês em linha própria e filtros lado a lado. Painel: etiqueta de escalados abaixo do nome da celebração. Configurações: botão de importar abaixo do título. Perfil do membro e Usuários: ajuda (i) no canto superior, com as ações ocupando a largura toda.


No segundo fator, usar Não pedir código neste navegador por 30 dias (acompanha MFA_DISPOSITIVO_HORAS se reconfigurado). Não exibir ajuda separada abaixo. Checkbox de 18px, min-height de 18px e texto alinhados ao centro, com gap de 8px; permitir quebra do texto em telas estreitas. O menu da conta oferece Sair e Sair e remover acesso; a segunda ação revoga o reconhecimento antes de encerrar a sessão e mostra erro com nova tentativa se a revogação falhar. A página Nenhum acesso disponível permanece centralizada na área útil, com largura máxima de 480px e margem interna de 24px.


Preferências de login: Lembrar meu e-mail aparece abaixo da senha e antes de Entrar. Começa desmarcada, salvo escolha prévia válida. Na etapa do código, a dispensa de sete dias também começa desmarcada e é independente do e-mail salvo. Ambos usam o mesmo alinhamento central, checkbox de 18px e gap de 8px. Não adicionar login Google nesta etapa.


Login compacto e estável: mensagens curtas de validação ficam na mesma linha do rótulo, sem área vazia abaixo dos campos. Linha de rótulo com mínimo de 20px e 6px antes do input; no login por senha, 12px entre a descrição e o primeiro campo e 10px entre os blocos de e-mail e senha. Na senha, mostrar Informe sua senha à direita do rótulo, como no e-mail. Abaixo da senha, Lembrar meu e-mail fica à esquerda e Esqueci a senha à direita, na mesma linha e alinhados verticalmente ao centro; usar intervalo horizontal de 12px. Em largura insuficiente ou zoom alto, permitir quebra sem rolagem horizontal. O aviso geral fica 12px abaixo de Entrar, fora do fluxo que determina a altura do formulário, sem reservar 100px vazios. Centralizar o bloco visível entre o título e o botão na área disponível; o aviso não deve sobrepor o botão ou ser cortado em telas baixas. No código, usar 12px entre a descrição e o campo; a área de ajuda/erro/reenvio tem mínimo de 40px (até duas linhas de 17px e margem superior de 6px, iguais em todos os estados), sem margem adicional antes da opção de lembrar o navegador. Preservar role=alert/status e aria-describedby. Regras locais do login, sem alterar as demais telas de autenticação.

Na etapa do código em desktop (largura mínima de 768px e altura mínima de 650px), centralizar o bloco do título até Confirmar e entrar. Posicionar as ações secundárias abaixo desse bloco, fora do cálculo de centralização: 12px acima, alvos mínimos de 36px e 4px entre ações. Em celular e telas baixas, manter as ações no fluxo para permitir rolagem. Entre ajuda e checkbox, usar 8px; entre checkbox e botão, 16px.

Sair e remover acesso usa o ícone de porta com seta de saída, alinhado ao ícone de Sair. Após revogação confirmada, ocultá-lo e iniciar a saída; em falha, preservar a opção para nova tentativa. A validação do cookie HttpOnly permanece no servidor.

O menu da conta passa a oferecer Sair (preserva a confiança) e Sair e remover acesso (ícone de porta com seta de saída). A segunda ação revoga primeiro o reconhecimento e só então encerra a sessão; falha de revogação mantém a sessão e permite tentar novamente. Substitui o item anterior Esquecer este navegador; aplica-se a mesma indicação visual após revogação confirmada.

Os dois itens de saída permanecem em uma linha, com ícones de 18px. Sair e remover acesso é o rótulo visual da remoção da confiança neste navegador; não altera permissões da conta.

Segurança da conta: rota /seguranca, acessível pelo menu do usuário com ícone de escudo. Usar largura integral e cabeçalho padrão de Usuários e grupos. Exibir somente sessões próprias, com datas e ação individual por linha; a etiqueta Esta sessão identifica o acesso atual, sem travessão. O ícone de informação explica os prazos e ações. Em celular, empilhar dados e botões sem rolagem horizontal.

Confirmação de identidade: diálogo acessível app-dialogo com senha, seguido de código quando habilitado; Cancelar não grava. Campos de senha/código não são persistidos. Inatividade: diálogo aos 28 minutos, contagem restante, Sair e Continuar conectado; fechar não renova o prazo. O botão aguarda o servidor e falha mantém aviso. A lista e os avisos não dependem de permissão de gestão; a API mantém autorização por conta.

Revisão da tela Segurança da conta: seguir a largura e cabeçalho page-hd de Usuários e grupos, sem max-width centralizado. Usar lista de sessões em cartão de largura integral, com etiqueta Esta sessão sem travessão, datas e ação individual. Atualizar fica no cabeçalho, com o ícone de informação padrão no canto direito. Em celular, empilhar os dados e ações de cada sessão. Não exibir cartão de navegadores confiáveis nem ação de encerramento em lote. Links do menu da conta não devem ficar sublinhados, inclusive no hover, preservando foco acessível.

Configurações: o cabeçalho exibe o título e a ajuda padrão, sem atalho para Usuários e grupos. A gestão de usuários permanece acessível pelo menu lateral conforme as permissões.

Cadastro de membro: para gestores autorizados, incluir seletor Pessoa no início do formulário, como na criação de usuário, com Cadastrar nova Pessoa por padrão. Ao selecionar registro existente, preencher nome e nascimento somente para leitura. Preservar telefone existente, permitindo completar quando vazio. Manter pastoral e responsável no formulário normal. Durante busca de detalhe, bloquear envio; falha mostra erro e Recarregar Pessoa. Não mudar automaticamente para cadastro novo quando o registro selecionado falhar ou ficar indisponível.

### Identidade White-Label, tokens configuráveis e comunidades

- **Tokens configuráveis no boot:** `InstituicaoService` carrega `GET /api/publico/instituicao/` na inicialização da aplicação (`provideAppInitializer`) e delega a `tema-instituicao.ts` a aplicação dinâmica das três camadas de variáveis CSS quando `cor_primaria` difere do padrão `#16305A`:
  - Camada do protótipo (`prototipo.css`): `--navy`, `--navy-h`, `--navy-side`, `--navy-50`, `--navy-100`.
  - Camada Tailwind (`styles.css`): `--color-navy`, `--color-navy-h`, `--color-navy-side`, `--color-navy-50`, `--color-navy-100` (incluindo `progress` usando `var(--color-navy)` em vez de `#16305A` fixo).
  - Camada Angular Material (`material-theme.scss`): `--mat-sys-primary`, `--mat-sys-on-primary`, `--mat-sys-primary-container`, `--mat-sys-on-primary-container` e `<meta name="theme-color">`.
  - Derivação de tons: hover (`80%` com `#000000`), sidebar (`86%` com `#000000`), tint 50 (`8%` com `#ffffff`) e tint 100 (`16%` com `#ffffff`) via `color-mix(in srgb, ...)`.
  - Validação WCAG AA: apenas cores `#RRGGBB` com razão de contraste `>= 4,5:1` contra `#FFFFFF` são aceitas e aplicadas.
- **Seção "Identidade da paróquia e escala" em Configurações:** visível com `instituicao.consultar` e editável apenas com `instituicao.editar` (campos `readonly`/`disabled` e rodapé oculto quando só consulta). Agrupa identificação (`sistema_nome`, `nome_curto`, `nome_completo`), atendimento e LGPD (`secretaria_label`, `secretaria_contato`, `lgpd_armazenamento_texto`, mantendo `/termos/termo-lgpd-v2.pdf` fixo), seletor de cor primária com 5 paletas curadas (`#16305A` Marinho padrão, `#1B4332` Verde, `#581C3C` Vinho, `#3B2866` Roxo, `#1E293B` Ardósia), picker/campo hexadecimal e badge de contraste WCAG AA em tempo real, área de logotipo (`PNG`/`JPG`/`WebP` até 256 KB, prévia em fundo claro e escuro da sidebar, e remoção com confirmação `app-dialogo`), seleção de modelo de PDF (`padrao` vs `grade_pastorais`) em cartões acessíveis e ações de rodapé ("Restaurar padrão" com confirmação `app-dialogo` e "Salvar" com tratamento de `409 conflito_versao`).
- **Seção "Comunidades e capelas" em Configurações:** visível com `comunidades.consultar`, com botão "Nova comunidade" (`comunidades.cadastrar`), linhas no padrão `.cfg-row` exibindo nome, sigla em `.badge.b-neutral.mono`, situação ("Ativa"/"Inativa") e ações de editar/excluir (`comunidades.editar`/`comunidades.excluir`), diálogos de cadastro/edição/exclusão e tratamento de `409 comunidade_em_uso`.
- **Exibição condicional de comunidades:** Horários Semanais, Missas, Escalas (filtro opcional no download do PDF) e as páginas públicas (`/d/:token` e `/c/:token`) exibem seletor/identificação de comunidade somente quando `usaComunidades()` é verdadeiro; quando não há comunidade ativa, o visual original permanece inalterado. Todos os textos evitam travessão (`—`), usando dois-pontos, vírgula ou parênteses.

### Central de envio manual pelo WhatsApp

- **Acesso e modo de operação:** quando `whatsapp_modo === 'manual'`, a central `<app-envio-manual-whatsapp>` (sobre `app-dialogo`, largura `1120px`, título "Envio manual pelo WhatsApp" e badge "Modo manual") é acessada pelo botão **Envio manual** em Escalas (para quem possui `disponibilidades.consultar` com coleta aberta, `lgpd.reenviar` ou `escalas.exportar_pdf`) e pelo botão **Links LGPD** em Membros (abrindo na aba de termo LGPD para quem possui `lgpd.reenviar`). No perfil do membro, **Enviar link LGPD** abre o WhatsApp individual ou copia o link quando não há telefone.
- **Três abas conforme permissão e estado do mês:**
  - **Coleta de disponibilidade:** visível com `status_escala === 'EM_COLETA'` e `disponibilidades.consultar`. Exibe faixa de progresso com prazo, busca por nome/responsável/pastoral, filtro de pastoral (quando há mais de uma), chips de situação (`Todos`, `Falta enviar`, `Link enviado`, `Respondeu`), lista com ações **WhatsApp** e **Copiar**, e painel lateral de prévia da mensagem.
  - **Termo LGPD pendente:** visível com `lgpd.reenviar`. Mesma estrutura da coleta, com chips `Todos`, `Falta enviar` e `Link enviado`.
  - **Escala publicada (PDF):** visível com mês carregado e `escalas.exportar_pdf`. Guia de 3 passos para baixar o PDF geral (com seletor de comunidade quando `usaComunidades()` está ativo) e copiar o aviso pronto para o grupo.
- **Estados e acessibilidade:** carregamento exibe `Carregando...` (`role="status"`); erro exibe nota `n-red` (`role="alert"`) com botão **Tentar novamente**; lista vazia exibe `Nenhum membro encontrado.` (ou `Nenhum membro encontrado com os filtros atuais.`). Sem abas permitidas, exibe `Nenhum fluxo de envio manual disponível para o seu perfil.` Ícone de ajuda no cabeçalho expande a nota explicativa sobre `wa.me` e envio ao responsável de menores.
- **Regra `sem_telefone` e menores:** quando `sem_telefone` é verdadeiro, a linha exibe **Sem telefone** e os botões **WhatsApp** e **Abrir no WhatsApp** ficam desabilitados, mantendo **Copiar** e **Copiar mensagem** ativos com nota dourada orientando envio por outro meio ou atualização do cadastro. Para menores (`para_responsavel`), a prévia exibe aviso explícito indicando envio automático ao responsável legal.
- **Notificações e redação:** no modo `manual`, o sino da barra lateral não consulta `whatsapp/status/` nem exibe alerta de WhatsApp desconectado. Todos os textos da interface evitam travessão (`—`).
