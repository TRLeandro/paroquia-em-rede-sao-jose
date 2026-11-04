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

Dois contextos com o mesmo peso. No desktop admin, sidebar marinho de altura total (com pastoral e conta no rodapé), sem barra superior, título de página com a ação primária à direita e conteúdo em painel ou linhas de tabela densas (64px). No celular público, vindo do WhatsApp sem login, cabeçalho marinho compacto, faixa dourada de prazo, linhas de toque de 60px agrupadas por semana e uma ação fixa no rodapé.

O sistema recusa explicitamente o visual antigo: papel creme, serifa Lora e rótulos dourados espaçados em caixa alta espalhados pela tela. As telas já entregues (Dashboard, Escalas, Missas) migram para este sistema. Relatórios saiu do escopo do MVP.

**Key Characteristics:**
- Neutro frio + branco + marinho estrutural; dourado raro e com significado.
- Uma família (Inter 400/500/600/700), escala contida de 12,5 a 28px, números tabulares.
- Planos com borda 1px; sombra só como sinal mínimo de superfície, forte apenas em diálogo.
- Raios 8px (controles) e 12px (painéis); pílula para badges e chips.
- Ícones de linha 1.5px em grade de 24px, renderizados como máscara CSS em `currentColor`.
- Estados semânticos fixos: sucesso verde, erro vermelho, pendente dourado, informação marinho.
- Sem logotipo: identidade é o wordmark "Paróquia em Rede" + "Santuário N. Sra. de Fátima".

**Mapeamento para Angular + Tailwind.** Os tokens do frontmatter mapeiam 1:1 para `theme.extend`: `colors` (mesmas chaves: `navy`, `navy-50`, `gold-ink`, `line-2`...), `borderRadius` (`rounded`), `spacing` (passos em px), `fontSize` (papéis de `typography` como `[size, { lineHeight, letterSpacing, fontWeight }]`), `boxShadow` (`sh-1`, `sh-2`, `sh-3` no sidecar `.impeccable/design.json`) e `fontFamily.sans = Inter + system stack`, `fontFamily.mono`. Recomenda-se expor as cores também como CSS custom properties em `:root` (como o protótipo faz) e apontar o Tailwind para `var(--navy)` etc.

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

**The Two Brand Colors Rule.** Marinho (navy) e dourado são compromissos do Santuário; não troque os valores nem introduza um terceiro acento de marca.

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

**The Sentence Case Rule.** Rótulos, grupos de navegação ("Já entregues") e cabeçalhos de tabela em caixa de frase, 12–13px peso 500. Sem caixa alta espaçada.

## Layout

**Admin desktop.** Sidebar fixa de 240px (sticky, altura 100vh) + coluna principal, sem barra superior: pastoral (texto), conta e notificações ficam no rodapé da sidebar. Conteúdo com padding 28px 32px 48px e largura máxima de 1240px. Cabeçalho de página: breadcrumb opcional (13px) → título 24px + subtítulo, ação primária alinhada à direita na base, 24px abaixo. Formulários longos usam seções em duas colunas (aside de 220px + campos) que colapsam para uma coluna abaixo de 1100px; campos em grade de 2 colunas (gap 16px 20px).

**Tabelas.** Listas de dados são linhas em CSS grid (`.tr` com `grid-template-columns` por tabela), linha mínima de 64px, cabeçalho de 40px em surface-2, ações de ícone alinhadas à direita. No protótipo x-dc, `<table>` HTML não pode ser usada dentro dos templates (daí as linhas em grid); no Angular, use `<table>` real com semântica completa, preservando as mesmas medidas.

**Mobile público.** Largura de referência 360–390px. Cabeçalho marinho compacto (wordmark, título 22px, lead), faixa de prazo dourada logo abaixo, calendário de 7 colunas (dias de 38px), depois a lista de missas: **um painel por semana** (título da semana 13px/600 + intervalo à direita), linhas de toque de **60px** mínimo. Ação principal em **rodapé sticky** (fundo branco 96% com blur de 8px, borda superior), botão de largura total com 52px de altura.

**Página pública responsiva (Disponibilidade, `#disponibilidade`).** A mesma página atende celular, tablet e computador, sem moldura de aparelho e sem barra de status simulada (sem horário nem "link seguro · WhatsApp"). Fundo `bg`, cabeçalho marinho em largura total com wordmark, título e saudação; conteúdo com largura máxima de 1120px e margem lateral de 16/24/32px.

| Largura | Organização |
|---|---|
| < 720px | Uma coluna: prazo, calendário-resumo, missas por semana (lista com linhas de 60px). Ação em rodapé sticky de largura total, com `env(safe-area-inset-bottom)`. |
| 720 a 1023px | Duas colunas: missas à esquerda; coluna de 280px à direita com prazo e calendário, sticky no topo quando a altura da tela permite (≥ 640px). Ação continua no rodapé sticky, com conteúdo limitado a 560px e centralizado. |
| ≥ 1024px | Missas à esquerda; coluna de 340px com prazo e calendário. A ação vira uma **barra flutuante** sticky na largura do conteúdo (raio 12px, sh-2): resumo da resposta e aviso à esquerda, botão de 300px à direita, mensagens de sucesso/erro logo abaixo, junto do botão. |

Quando a área das missas tem 540px ou mais (container query), as linhas viram cartões em grade (`minmax(240px, 1fr)`, gap 8px, borda própria e raio 12px); abaixo disso, mantêm o painel único por semana. O calendário continua sendo só um resumo; a seleção é sempre feita nas linhas das missas, que são `<button role="checkbox">` (Tab, Espaço e Enter funcionam).

**Estados sem formulário** (link inválido, link indisponível, prazo encerrado): cabeçalho marinho reduzido só com o wordmark e um cartão de até 480px (ícone de 56px, título 20px/600, texto 14,5px) centralizado na área visível abaixo do cabeçalho, levemente acima do centro óptico. A centralização usa `margin:auto` dentro de um contêiner flex com `min-height` da área visível, nunca posicionamento absoluto: em tela baixa, deitada ou com texto ampliado, a página rola e nada é cortado. Tons: inválido em marinho (cadeado), indisponível em vermelho (alerta, com "Tentar novamente"), prazo encerrado em dourado (relógio, com orientação para procurar a coordenação).

A Confirmação de ciência segue o mesmo padrão: sem moldura de celular nem barra simulada, cabeçalho marinho em largura total, cartão da convocação e, ao lado (a partir de 720px) ou abaixo (celular, no rodapé fixo), o cartão "Sua confirmação" com o botão Confirmar ciência.

**Ritmo.** Passos de 4/6/8/12/16/20/24/28/32/48px. Gaps internos de 8–12px, padding de painel 20px, entre blocos 20–24px.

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
- **Rodapé da sidebar:** rótulo "Pastoral" (12px/500 `#8093B3`) e o nome da pastoral do Coordenador em texto fixo (Pároco e Admin filtram a pastoral dentro de cada tela). Abaixo, separado por fio branco 8%: bloco da conta (avatar 32px em véu branco 12%, nome 13,5px/500 branco, perfil 12px `#8093B3`, com reticências) que abre o menu **para cima** (sh-2, raio 10px, itens 6px; "Trocar perfil" e "Sair" em vermelho), e o sino de 34px com ponto dourado, onde ficam todas as notificações e avisos pendentes.
- **Tabs:** 52px, 14px/500 muted; ativa em ink com sublinhado marinho de 2px; contador em pílula (ativo navy-50/navy).
- **Mobile:** sem navegação global; cabeçalho marinho com wordmark e voltar.

### Member rows (tabela)
Colunas: Membro, Idade, **Pastoral** (não "Função") e Situação, sem coluna de ações: clicar na linha abre o perfil, onde ficam editar, aviso e desativar. O coordenador só vê os membros da própria pastoral e, na barra lateral, a pastoral aparece como texto fixo. Pároco e administrador filtram a pastoral na própria tela; em Todas, a lista traz todas as pastorais juntas. Contadores das abas e o aviso de pendentes acompanham a pastoral.
Linha em grid de 64px: avatar 32px (iniciais, navy-50; gold quando pendente) + nome 500 ink + ID em mono; colunas em ink-2 tabular; badge de situação; ações de ícone à direita. Hover `#FAFBFC`. Linha inativa em texto `#667085`.

### Mobile mass list (assinatura)
Um painel por semana (borda line, raio 12px). Cada linha: 60px mínimo, data em coluna de 40px (dia 18px/600 tabular + dia da semana 12px), horário 15px/600 + tipo de missa 13px muted, checkbox de 24px à direita; a linha inteira é o alvo (`role=checkbox`). Selecionada: fundo navy-50, dia em marinho, checkbox marinho preenchido. Acima, a **faixa de prazo** dourada (contagem, data-limite tabular e barra de 6px em gold) e o calendário mensal onde dias marcados são marinho com ponto dourado.

### Stepper (homologação)
Passos com círculo de 24px ligados por linha de 2px: concluído marinho cheio com check branco; atual em pergaminho com borda dourada e número em tinta dourada; futuro vazio com borda line-2.

### Dialog
Branco, raio 14px, até 520px, sh-3, sobre scrim `rgba(14,26,46,.48)`. Entrada: scrim fade 180ms, caixa sobe 8px e escala de .98 em 220ms com `cubic-bezier(.22,1,.36,1)`.

### Textos de apoio (ícone de informação)
Explicações, legendas e dicas não ficam fixas na tela nem nos diálogos: ficam atrás de um ícone de informação (i) no canto superior direito, ao lado do fechar. Ao clicar, aparece uma nota marinho-clara logo abaixo do título; clicar de novo esconde. Erros de validação continuam junto do campo.

### Padrão em todas as telas administrativas
Cabeçalho com título (e badges, quando houver), as ações e o botão de ajuda (i) no canto direito, que abre "Como funciona" com os passos daquela tela. Sem subtítulos explicativos, dicas fixas abaixo de campos ou notas de instrução: esse conteúdo vai para a ajuda. Notas fixas só para pendências que pedem ação (ex.: cadastros aguardando homologação, com o botão para resolver). Resultados de ações aparecem em aviso flutuante; ações que não se desfazem (homologar, aprovar cadastro, publicar escala, convocar, promover, rebaixar, desativar) pedem confirmação num diálogo Não / Sim. Pop-ups são usados para detalhes e formulários curtos abertos a partir de uma lista ou grade (missa, horário, escala da missa, aviso); formulários longos (cadastro de membro) continuam como página. As telas públicas do celular (disponibilidade, ciência, minha escala) mantêm seus textos de orientação, porque o membro não tem treinamento no sistema.

### Filtro por pastoral
Pároco e administrador veem todas as pastorais e filtram por tela, (Todas e cada pastoral cadastrada, hoje Coroinhas e Acólitos; novas pastorais aparecem do mesmo jeito): Membros e Escalas (seletor em pop-up) e a convocação de última hora (Todos/Coroinhas/Acólitos ao lado da busca). Missas e a missa de última hora mostram sempre todas as pastorais; Perfis de acesso não tem filtro. A barra lateral não tem mais seletor de pastoral. O coordenador vê só a própria pastoral, sem filtro, e a barra lateral mostra o nome dela.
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
- **Escalas no mesmo padrão de Missas:** cabeçalho com título, badges de situação, ações (Baixar PDF e Enviar ao pároco / Aprovar e publicar) e botão de ajuda (i); sem subtítulo, notas fixas ou legenda. A grade ocupa a largura toda; clicar numa missa abre um diálogo de até 480px com escalados, barra de ocupação e listas para escalar (quem marcou disponibilidade e outros membros), com (i) para a explicação. Enviar ou publicar pede confirmação e o resultado aparece em aviso flutuante.

- **Grade do mês:** 7 colunas iguais, cabeçalho de dias 12.5px/500 em `surface-2`, células com altura mínima de 108px separadas por borda 1px `line`. Dias sem celebração ficam com número apagado; dias fora do mês ficam em `surface-2`. O dia de hoje tem o número em quadrado marinho.
- **Slot de celebração:** botão de 24px de altura, raio 6px, horário à esquerda e ocupação à direita (`4/4` na escala; em Missas, as vagas da pastoral selecionada na barra lateral, ou a soma de coroinhas e acólitos em Todas as Pastorais), em números tabulares. Com vaga: fundo `gold-50`, borda `gold-200`, ocupação em `gold-ink`. Solene: filete dourado de 3px à esquerda por sombra interna. Selecionado: fundo marinho, texto branco. Fora do filtro: opacidade 30%.
- **Missas (`/calendario`):** o nome visível da área é "Missas". O formulário da missa tem uma linha de vagas por pastoral cadastrada (inteiros, 0 ou mais; 0 = a pastoral não participa). A cor litúrgica fica na própria missa (ou vem da celebração escolhida). Cabeçalho limpo: título, badge de situação do calendário, as ações e, no canto direito, o botão de ajuda (i) com "Como funciona". A grade ocupa a largura toda; o formulário da missa é um diálogo de até 480px que abre ao clicar numa missa (editar), num dia da grade (nova missa já com o dia e a celebração padrão preenchidos) ou em Nova missa. Mês e ano vêm do calendário aberto: Dia em lista ("01 · Qui") e Horário em duas listas, hora (00 a 23) e minutos (00 a 59), também nos horários semanais; Cancelar e Salvar (e Excluir na edição). "Nova missa" abre um diálogo de escolha com três cartões: Missa avulsa, Gerar missas do mês (diálogo de até 760px com os horários semanais e a ação de gerar no rodapé) e Missa de última hora (pop-up maior, com botão "Criar missa", que já convoca). "Homologar calendário" fica desabilitado até existir ao menos uma missa e pede confirmação ("Tem certeza que deseja homologar este calendário?", Não / Sim, homologar). Homologado, o calendário vale para a disponibilidade e as escalas e fica travado: só a missa de última hora continua disponível em Nova missa. A área de Missas é exclusiva de pároco e administrador e não aparece para o coordenador. O resultado da geração diz quantas missas foram criadas e quais horários já existentes foram mantidos.
- **Detalhe em pop-up:** clicar numa missa abre o pop-up de detalhe (não há painel lateral fixo). Rodapé com "Excluir" à esquerda e "Fechar" à direita; botões de excluir do cabeçalho (Excluir missas, Excluir escala) ficam sempre na ponta direita.
- **Calendário litúrgico em Missas:** cada dia da grade mostra, abaixo do número, uma linha de 11px com a bolinha da cor litúrgica e o nome da celebração padrão (reticências), mais "+N" em marinho quando há outras opções; no celular, a celebração aparece acima das missas do dia. No pop-up da missa, "Celebração do dia" lista as opções como botões de rádio (bolinha da cor, nome e grau à direita) e, por último, "Personalizada" (ícone de lápis, "Título e cor livres"). Com uma celebração escolhida, título litúrgico e cor ficam travados em `surface-2`; "Personalizada" libera os dois e põe o foco no título.
- **Configurações (só Administrador):** painéis "Calendário litúrgico" (anos importados e botão "Importar calendário", que abre pop-up com área de arquivo `.ics` tracejada e prévia com dias, celebrações, dias com opções e contagem por cor), "Funções nas missas" e "Mensagens do WhatsApp".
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
- **Don't** mostrar tela ou ação que o perfil não pode usar (desabilitada ou com aviso de bloqueio): ela simplesmente não aparece.
- **Don't** inventar logotipo, selo, monograma ou quadrado dourado como marca: não existe logo oficial.
- **Don't** simular barra de status do aparelho (horário, "link seguro") nem moldura de celular em página pública que também abre no computador.
- **Don't** usar dourado como texto sobre branco (use gold-ink) nem como enfeite sem pendência.
- **Don't** usar vermelho para nada além de erro e ação destrutiva.
- **Don't** usar monoespaçada fora de IDs e nomes de arquivo.
- **Don't** voltar ao visual antigo: papel creme, serifa Lora, rótulos dourados espaçados em caixa alta.
- **Don't** usar `<table>` dentro dos templates x-dc do protótipo (use linhas em grid); no Angular, tabelas reais são o correto.
- **Don't** introduzir uma segunda família tipográfica ou pesos fora de 400/500/600/700.
