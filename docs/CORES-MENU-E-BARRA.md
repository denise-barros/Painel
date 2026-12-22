# Cores do menu lateral, do Kanban e da barra de cima

Registro para poder voltar a uma versão anterior se a Denise mudar de ideia.
**Versão em uso (desde 12/12/2026): tom B `#F4F7F2` nos menus laterais, no Financeiro e no filtro e botões redondos da barra de cima; tom A `#EFF4ED` nas colunas do Kanban.** No Kanban o tom B ficava branco demais e cansava a leitura, porque os cartões também são brancos. Tudo vale só para o tema claro; o tema escuro não mudou.

## As três versões

| Onde | Original (até 11/12/2026) | Tom A (11 e 12/12/2026) | Tom B (12/12/2026) |
|---|---|---|---|
| Fundo dos menus laterais (todos os módulos e Financeiro) | Branco `#FFFFFF` | Verdinho `#EFF4ED` | Verdinho mais claro `#F4F7F2` |
| Borda dos menus laterais | `#D3E0D8` | `#E3EBE0` | `#E6EDE3` |
| Quadradinhos dos ícones do menu | Cinza `#EDF2EE` | Branco `#FFFFFF` | Branco `#FFFFFF` |
| Item do menu ao passar o mouse | `#F1F5EF` | Branco translúcido `rgba(255,255,255,.6)` | Branco translúcido `rgba(255,255,255,.6)` |
| Colunas do Kanban (Operação) | `#F1F5EF`, borda `#D3E0D8` | `#EFF4ED`, borda `#E3EBE0` | `#F4F7F2`, borda `#E6EDE3` |
| Filtro Todos/Fernando/Leticia | Branco `#FFFFFF`, borda `#CBDAC6` | `#EFF4ED`, borda `#D6E0D2` | `#F4F7F2`, borda `#D6E0D2` |
| Botões redondos de busca e pasta do Drive | Branco `#FFFFFF`, borda `#C3D3C9` | `#EFF4ED`, borda `#D6E0D2` | `#F4F7F2`, borda `#D6E0D2` (a busca fica branca enquanto se digita) |

O que não mudou: o verde do fundo da página (`#E1E9DF`), a seleção dos menus em rosa-claro (`#FBE1EA` com texto `#B0305E`), o rosa do "Todos" e do "+" (`#DB4479`) e o tema escuro.

## Tom B ajustado (testado em 12/12/2026 e desfeito)

O tom B com um pouquinho mais de verde, entre o B e o A. Ficou no ar pouco tempo (#367) e foi desfeito no #368: os menus e a barra de cima voltaram ao tom B, e o Kanban passou para o tom A.

| Onde | Tom B | Tom B ajustado (desfeito) |
|---|---|---|
| Fundo dos menus laterais, colunas do Kanban, filtro e botões redondos da barra de cima | `#F4F7F2` | `#F2F6F0` |
| Borda dos menus laterais e das colunas do Kanban | `#E6EDE3` | `#E4ECE1` |

## Posição dos títulos das páginas (12/12/2026)

Os títulos das páginas com menu lateral (DP, Facilities, Saúde, Rotina e Família, Viagens, Agenda, Negócios, Conselhos e Programas, Cadastros), do Financeiro e da Operação desceram 12px, e o espaço entre o título e os indicadores diminuiu 12px. O título ficou no meio do espaço entre a barra de cima e os indicadores; o resto da tela não se mexeu. A Capa e os Relatórios ficaram como estavam. Vale só em telas de computador (a partir de 881px; na Operação, 761px).

- Antes: título 20px abaixo da barra de cima e a 44px dos indicadores.
- Agora: cerca de 32px acima e 32px abaixo.

## Onde está no código

- `app.css`: variáveis `--gexec-bg` e `--gexec-line` no `:root` (linha 16) e, no fim do arquivo, o bloco com `--menu-bg`, `--menu-line`, `--menu-chip`, `--menu-hover`, as regras da busca e da pasta do Drive e a regra do título (`.plan-hero`).
- `modulos/financeiro.html`: `--menu-bg`, `--menu-line`, `--menu-hover`, o `--tint` dos quadradinhos dos ícones (`.chip` e `.t-indigo`, `.t-green` etc.) e a regra do título (`#fin-top`).
- `modulos/secretariado.html`: regra `.col:not(.drag-over)` das colunas do Kanban e a regra do título (`.hero-row`).

## Pull requests

| PR | O que fez |
|---|---|
| #361 | Menus laterais no verdinho (tom A) |
| #362 | Financeiro: quadradinhos dos ícones em branco |
| #363 | Colunas do Kanban no verdinho (tom A) |
| #364 | Filtro e botões redondos da barra de cima no verdinho (tom A) |
| #365 | Este registro |
| #366 | Troca para o tom B e títulos das páginas 12px mais baixos |
| #367 | Tom B ajustado, com um pouquinho mais de verde |
| #368 | Volta ao tom B nos menus e na barra de cima; Kanban no tom A |

## Como voltar atrás

Pedir ao Claude, por exemplo: "volte para o tom A", "volte o Kanban para o tom B", "volte para o tom B ajustado", "volte as cores para a versão original" ou "volte os títulos para a posição anterior" (docs/CORES-MENU-E-BARRA.md). Dá para voltar tudo ou só uma parte. Lembrar de aumentar o `?v=` de `app.css` no `index.html` e dos módulos em `js/00-nucleo.js`, para o navegador buscar os arquivos novos.

## Botões, filtros e abas no verdinho (12/12/2026)

O fundo branco dos controles que ficam sobre o fundo verde da página passou para o verdinho do menu lateral (tom B `#F4F7F2`, borda `#D6E0D2`): barra de abas (ex.: Gastos/Contratos, Em aberto/Concluídos), filtros, seletor de mês, busca e os botões redondos (busca, "…"). Vale no Painel inteiro (módulos, Financeiro e Operação), só no tema claro.

O que não mudou: a aba selecionada continua cinza escuro (`#6B7A72`), o botão + continua verde, e os botões e campos de dentro das caixas brancas (fichas, cartões, menus que abrem) continuam brancos.

Onde está no código: bloco "botões, filtros e abas sobre o fundo da página" no fim de `app.css`, no começo do `<style>` de `modulos/financeiro.html` e no fim do `<style>` de `modulos/secretariado.html`. Para voltar atrás, basta apagar esses blocos.

## Cor de apoio: azul (12/12/2026)

Quando o Painel precisar de mais uma cor de apoio (além do verde, do cinza e do rosa), usar o azul que já existe: texto `#2E6A9A` sobre fundo `#DCE9F5` (no tema escuro, `#8DB9E0` sobre `#1C2E40`). É o azul das etiquetas "Receita" nos fluxos de caixa (variáveis `--info` e `--info-soft` em `modulos/financeiro.html`). O rosa continua reservado para atenção (atrasado, vencido, com problema) e o verde para ação e "ok".

## Cores da tabela de Contas a pagar (22/12/2026)

- **Um só tom de texto** em todas as contas, pagas ou não, sem negrito nem cinza (a Denise achou confusos os vários tons de preto e cinza). Cinza só no "–" de campo vazio.
- **Rosa**: conta atrasada. **Verde**: data e ✓ do pagamento. **Azul**: etiquetas (Cartão, Parcelada, Sob demanda, Solicitação e "previsto", quando o valor é a média do cadastro).
- Conta que não houve no mês: escrito "Não houve neste mês", no mesmo tom.
- Nos Reembolsos médicos, a etapa "Devolvido" é rosa. Nas Solicitações, "Fora da Operação" é rosa.
- O menu das demandas e o filtro de subcategorias da Visão geral e as abas de cartão das Parcelas passaram para o verdinho `#F4F7F2`.

Onde está no código: `modulos/financeiro.html`, classes `cp-late`, `cp-ok`, `cp-fattag`, `cp-prev`, `sol-dot.dev`, `sol-op`.

## Fonte dos títulos (12/12/2026)

- **Em uso:** Sora (peso 600), carregada do Google Fonts. Fica em `--f-display` (`app.css`, `modulos/secretariado.html`), `--font-display` (`modulos/financeiro.html`), nos links do Google Fonts desses três arquivos e no cartão de entrada (`js/claude-shim.js`). Os PDFs dos Relatórios usam o arquivo `fonts/Sora_600SemiBold.ttf`.
- **Testadas e desfeitas no mesmo dia:** Urbanist (PR #369), Outfit (PR #370), Bricolage Grotesque (PR #371) e Manrope (PR #372). A Sora voltou no PR #373 e ficou como preferida.
- **Espaço entre as letras (PR #374):** os títulos das páginas e os números grandes dos indicadores ficaram um pouco mais soltos, de −0,04em (−0,045em nos números do Financeiro e −0,05em nos da Operação) para −0,025em. Lugares: `.hello h2` e `.plan-hero h2` em `app.css`; `.top .page-title` e `.tile b` em `modulos/financeiro.html`; `.hero-row .page-title` e `.tile b` em `modulos/secretariado.html`. Para voltar, pedir "volte o espaçamento dos títulos para o anterior".
- **Para testar outra:** trocar `Sora` pelo nome da fonte nesses lugares e subir as versões (`?v=`) em `index.html` e `js/00-nucleo.js`.
