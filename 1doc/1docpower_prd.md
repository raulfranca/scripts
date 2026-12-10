# Product Requirements Document (PRD)

**Nome (`@name`):** 1Doc - Power
**Versão atual:** 0.3.0
**Autor (`@author`):** Raul Cabral
**Domínio (`@match`):** `https://*.1doc.com.br/*`
**Permissões (`@grant`):** `none` (com `@noframes`)
**Update/Download URL:** `https://raw.githubusercontent.com/raulfranca/scripts/main/1doc/1docpower.user.js`

## 1. Objetivo

Suíte de ferramentas gerais para o 1Doc, construída função por função. Ao contrário dos demais scripts da pasta, não atende a um fluxo específico: deve funcionar em qualquer área do 1Doc.

## 2. Menu Power

- Item na barra superior, depois de "Estrutura", no padrão visual nativo: ícone de raio, rótulo "Power" e seta.
- O clique abre um dropdown com uma opção liga/desliga por ferramenta. O menu permanece aberto ao alternar opções, e o efeito é imediato.
- Preferências em `localStorage['1docpower_config']`: `{ [id]: boolean }`. Ferramenta sem preferência salva usa o próprio padrão.

## 3. Ferramentas

### 3.1. Selecionar e arquivar sem abrir (`selecionar_nao_lidos`, ligada por padrão)

- **Problema:** o 1Doc não exibe checkbox nas linhas não lidas, obrigando a abrir o documento só para arquivá-lo.
- **Solução:** exibir o checkbox em **todos** os documentos não lidos (circulares, protocolos etc.) da aba "Em aberto". O arquivamento usa o botão e o diálogo nativos.
- Decisão do usuário (2026-12-10): a extensão é para usuários avançados; a trava vale ser removida para todos os tipos.
- O documento é arquivado **como não lido**; o "selecionar todos" nativo passa a incluir os não lidos.

### 3.2. Manter ações visíveis ao rolar (`acoes_flutuantes`, ligada por padrão)

- Nas listagens, quando a barra de ações sai da tela, os controles nativos de selecionar todos, arquivar e marcar passam a flutuar em uma caixinha logo abaixo da barra superior, alinhada à coluna de checkboxes.
- Ao voltar ao topo, retornam ao lugar original. São os próprios elementos do 1Doc, não cópias.

### 3.3. Botão de marcar como lido (`marcar_lido`, ligada por padrão)

- Botão com ícone de olho entre arquivar e marcar; também aparece na caixinha flutuante.
- Marca como lidos os selecionados, um por vez (~2 s cada), mostrando o progresso (`2/5`). Já lidos são pulados.
- Cada documento marcado fica branco e é desmarcado, sem recarregar a lista. Em caso de falha, continua selecionado e um aviso informa quantos falharam.
- A leitura fica registrada no 1Doc em nome do usuário, como se ele tivesse aberto o documento.

## 4. Como adicionar uma ferramenta

Incluir em `FERRAMENTAS` um objeto `{ id, rotulo, dica, padrao, aplicar(), desfazer() }`. `aplicar()` roda a cada mudança do DOM e precisa ser idempotente; a opção no menu aparece sozinha.
