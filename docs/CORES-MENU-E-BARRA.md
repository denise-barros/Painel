# Cores do menu lateral, do Kanban e da barra de cima

Registro feito em 12/12/2026, para poder voltar à versão anterior se a Denise mudar de ideia.
**Versão em uso: a atual (verdinho).** Tudo vale só para o tema claro; o tema escuro não mudou.

## Comparação

| Onde | Versão anterior (até 11/12/2026) | Versão atual (desde 12/12/2026) |
|---|---|---|
| Fundo dos menus laterais (todos os módulos e Financeiro) | Branco `#FFFFFF` | Verdinho `#EFF4ED` |
| Borda dos menus laterais | `#D3E0D8` | `#E3EBE0` |
| Quadradinhos dos ícones do menu | Cinza `#EDF2EE` | Branco `#FFFFFF` |
| Item do menu ao passar o mouse | `#F1F5EF` | Branco translúcido `rgba(255,255,255,.6)` |
| Colunas do Kanban (Operação) | `#F1F5EF`, borda `#D3E0D8` | `#EFF4ED`, borda `#E3EBE0` |
| Filtro Todos/Fernando/Leticia | Branco `#FFFFFF`, borda `#CBDAC6` | `#EFF4ED`, borda `#D6E0D2` |
| Botões redondos de busca e pasta do Drive | Branco `#FFFFFF`, borda `#C3D3C9` | `#EFF4ED`, borda `#D6E0D2` (a busca fica branca enquanto se digita) |

O que não mudou: o verde do fundo da página (`#E1E9DF`), a seleção dos menus em rosa-claro (`#FBE1EA` com texto `#B0305E`), o rosa do "Todos" e do "+" (`#DB4479`) e o tema escuro.

## Onde está no código

- `app.css`: variáveis `--gexec-bg` e `--gexec-line` no `:root` (linha 16) e o bloco no fim do arquivo com `--menu-bg`, `--menu-line`, `--menu-chip`, `--menu-hover` e as regras da busca e da pasta do Drive.
- `modulos/financeiro.html`: `--menu-bg`, `--menu-line`, `--menu-hover` e o `--tint` dos quadradinhos dos ícones (`.chip` e `.t-indigo`, `.t-green` etc.) no tema claro.
- `modulos/secretariado.html`: regra `.col:not(.drag-over)` das colunas do Kanban.

## Pull requests

| PR | O que fez |
|---|---|
| #361 | Menus laterais no verdinho |
| #362 | Financeiro: quadradinhos dos ícones em branco |
| #363 | Colunas do Kanban no verdinho |
| #364 | Filtro e botões redondos da barra de cima no verdinho |

## Como voltar à versão anterior

Pedir ao Claude: "volte as cores do menu, do Kanban e da barra de cima para a versão anterior (docs/CORES-MENU-E-BARRA.md)". Dá para voltar tudo ou só uma parte (por exemplo, só a barra de cima, desfazendo o #364). Lembrar de aumentar o `?v=` de `app.css` no `index.html` e dos módulos em `js/00-nucleo.js`, para o navegador buscar os arquivos novos.
