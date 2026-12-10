# Documentação de Desenvolvimento: Scripts de Usuário (TamperMonkey) para 1Doc

## 1\. Visão Geral e Boas Práticas
Este documento serve como base de conhecimento (Knowledge) para a criação de userscripts focados em otimizar fluxos de trabalho na plataforma 1Doc da Secretaria de Educação (SME).

O objetivo principal é criar scripts leves, com alta performance e que se integrem de forma orgânica à interface nativa do 1Doc.

**Diretrizes de IA:** Ao atuar como assistente de codificação, sempre consulte este documento para utilizar seletores, snippets e padrões de layout já homologados, evitando reescrever lógicas ou criar interfaces que fujam do padrão visual do sistema.

## 2\. Estrutura Padrão de Metadados (Cabeçalho)
Todos os scripts devem obrigatoriamente conter o cabeçalho abaixo. É fundamental para o sistema de atualização automática via GitHub:

```javascript
// ==UserScript==
// @name         1Doc - [Nome da Ferramenta]
// @namespace    http://tampermonkey.net/
// @version      1.0.0 // ATENÇÃO: Aumentar este número a cada atualização, usando SemVer.
// @description  [Descrição clara do que o script faz]
// @author       Raul
// @match        https://*.1doc.com.br/*
// @updateURL    https://raw.githubusercontent.com/SEU_USUARIO/scripts/main/1Doc/[nome-do-script].user.js
// @downloadURL  https://raw.githubusercontent.com/SEU_USUARIO/scripts/main/1Doc/[nome-do-script].user.js
// @grant        none
// ==/UserScript==
```

## 3\. Fluxo de Versionamento e Distribuição

1. **Desenvolvimento:** O código deve ser alterado na branch `dev` localmente (VSCode).

2. **Atualização:** Ao finalizar uma melhoria, a tag `@version` do script deve ser incrementada, usando a lógica do SemVer (MAJOR.minor.patch).

3. **Publicação:** Fazer o merge da branch `dev` para a `main` e realizar o push para o GitHub (https://github.com/raulfranca/scripts/1doc). Os colegas receberão a atualização automaticamente via TamperMonkey com base na `@updateURL`.

### 3.1. Cada script é um produto independente (monorepo)

Uma pasta pode conter vários `*.user.js` (é o caso de `1doc/credenciamento/`, com cinco). **A pasta não é a unidade de versionamento — o script é.** Cada `.user.js` tem sua própria `@updateURL` e é instalado/atualizado isoladamente no TamperMonkey de cada colega; quem usa o `credenciamento.user.js` não recebe nem enxerga mudanças do `folha.user.js`.

Daí a convenção vigente (definida pelo usuário em 2026-08-12):

* **Um changelog por script:** `<nome-do-script>_changelog.md`, ao lado do script — mesmo padrão de `<nome-do-script>_prd.md`.
* **Uma linha SemVer por script:** o número no changelog é o `@version` daquele script. Mudança em um script **não** bumpa os outros.
* **O bump é feito ao fim de cada tarefa que muda comportamento** (regra definida pelo usuário em 2026-08-12), nos três lugares de uma vez: `@version`, PRD e changelog. MINOR para funcionalidade ou comportamento perceptível, PATCH para correção; MAJOR só por instrução explícita. Refatoração invisível e mudança apenas em `.md` não bumpam. Ver a tabela completa na regra 7 do `CLAUDE.md`.
* **`@version`, "Versão atual" no PRD e cabeçalho do changelog devem sempre concordar.** Quando divergirem, o `@version` publicado em `main` é a referência.
* Uma tarefa que toca dois scripts gera **duas** entradas, uma em cada changelog.

> **Armadilha que motivou a regra:** com um changelog único da pasta, o número da seção virava um "release da pasta" que não correspondia ao `@version` de nenhum script. Na prática as seções `[0.6.2]` e `[0.7.0]` foram publicadas sem bumpar os cabeçalhos dos scripts que elas descreviam, e ficou impossível dizer qual versão de cada script continha o quê.

Aqui está o conteúdo bruto em um bloco de código Markdown padrão. Você pode usar o botão "Copiar" (Copy) no canto superior direito deste bloco para transferir todo o texto com as marcações perfeitamente preservadas.


## 4. Estrutura do DOM e Seletores Frequentes

O 1Doc possui uma estrutura DOM complexa e, por vezes, poluída. Abaixo estão os seletores confiáveis mapeados e testados para uso nos scripts:

### Navegação e Injeção de UI

* **`.btn-group-tags`**: Container excelente para injetar novos botões no cabeçalho de um documento. Deve ser usado com `.parentNode.insertBefore(novoElemento, tagsBtnGroup)` para garantir o alinhamento correto.
* **`#painel_setor`** ou verificação de URL `pg=doc/ver`: Indica que o usuário está visualizando a página de um documento/protocolo específico.
* **Menu superior:** `#topo ul.nav > li.dropdown` (`#li_inbox`, `#li_novo`, `#li_listar`, `#li_estrutura`). Item novo: `a.lif.dropdown-toggle[data-toggle=dropdown]` + `ul.dropdown-menu`; o Bootstrap da página cuida da abertura. O dropdown é **escuro** (texto branco, 12px). Para manter aberto ao clicar numa opção, `stopPropagation` no `ul`.
* **Botão Voltar:** `.icon-chevron-left` (Geralmente contido em um `<a>` ou `<button>`).

### Página do Inbox (`pg=painel/listar`)

* **Linhas da tabela:** `tr[id^="linha_"]` — cada linha corresponde a um protocolo no inbox. O ID segue o padrão `linha_XXXXXXX`.
* **Célula clicável (protocolo):** `td[data-href]` — contém a URL relativa do protocolo no atributo `data-href` (ex: `./?pg=doc/ver&hash=...`). Células sem esse atributo (checkbox, link ZIP) devem ser ignoradas.
* **Resolução de URL relativa:** `new URL(td.dataset.href, location.origin).href` — converte o `data-href` relativo para URL absoluta de forma segura.
* **Interceptação de cliques:** Use `e.target.closest('td[data-href]')` no listener da `<tr>` para identificar se o clique ocorreu em uma célula de protocolo; caso retorne `null`, ignore o evento. Combine com `e.preventDefault()` e `e.stopPropagation()` para suprimir a navegação padrão.
* **MutationObserver para carregamento incremental:** O inbox pode carregar mais linhas via scroll (paginação). Use `MutationObserver` em `document.body` com `{ childList: true, subtree: true }` e marque cada linha processada (ex: `dataset.credInboxOk = '1'`) para evitar listeners duplicados. Neste contexto, o `MutationObserver` é preferível ao `setInterval` porque as linhas chegam em lote via DOM insertion, não por alteração de conteúdo de elementos existentes.
* **Janela controlada (divisão de tela):** Protocolos devem ser abertos via `window.open('cred-protocolo', ...)` em vez de deixar o browser navegar diretamente. Isso permite posicionar e redimensionar a janela programaticamente (o browser não permite controlar janelas abertas diretamente pelo usuário). Reutilize uma referência `let protocoloWin` no escopo da IIFE — se a janela ainda está aberta, redirecione com `protocoloWin.location.href`; caso contrário, recrie com `window.open`.

* **Linhas não lidas não têm checkbox:** `tr.nao_lido` traz só `&nbsp;` em `td.primeira_coluna`; nas lidas há `label.checkbox > input.emissao_acao[name="emissao_selecionada[]"]`, cujo `value` é o número do `id` da linha. A restrição é **só visual**: o servidor aceita arquivar ids não lidos (testado em 2026-12-10). O documento vai para Arquivados ainda como não lido.
* **Arquivar em lote (nativo):** `#emissao_arquivar` abre `#modal_arquivar_desinscrever`; `.opcao_arquivar` coleta os `value` de `#tab_{caixa} .table input[type=checkbox]:checked` e faz GET em `link.php` (`chamada=emissoesArquivar`, `desinscrever=0|1`); retorno `"0"` = sucesso. Os handlers são delegados no `document`, então um checkbox injetado com a mesma marcação funciona sem código extra. **Cuidado:** não injetar outros `input[type=checkbox]` nessa tabela — o `value` seria enviado como id.
* **Barra de ações da lista:** `.barra > .barra_p1` contém `.checkbox_barra` (selecionar todos), `.grupo_acoes` (arquivar/marcar) **e o próprio `#modal_arquivar_desinscrever`**. Não aplicar `position: fixed/sticky`, `transform` ou `z-index` na `.barra`/`.barra_p1`: criam stacking context e o modal fica atrás do backdrop. Para flutuar, envolver só os dois controles (os handlers sobrevivem a mover os nós).
* **Estados de leitura da linha:** `nao_lido` (ninguém do setor leu; cinza escuro, sem checkbox) e `eu_nao_li` (o setor leu, o usuário não; cinza claro, com checkbox). Sem essas classes, a linha fica branca — a cor vem só delas.
* **Marcar como lido sem abrir:** não há ação nativa. A leitura é registrada pelo servidor ao gerar `pg=doc/ver`; `fetch(dataHref, { method: 'HEAD' })` registra sem baixar a página (~2 MB). Um GET abortado no meio deixa a linha em `eu_nao_li`. Tratar `resposta.redirected` como falha (sessão expirada). Testado em 2026-12-10 com circulares e protocolos.
* **Tipo do documento:** parâmetro `itd` no `data-href` da linha (2 = Circular, 5 = Protocolo, 1 = Memorando). Preferir ao texto: em `pg=doc/listar` a linha mostra só o número.

### Extração de Dados do Documento

* **Número do Protocolo:** `.nd_num` (Geralmente contém texto como "15.932/2026"). Use `.innerText.trim()`.
* **Nomes/Contatos (Remetentes e Candidatos):** `span.pp` (*Atenção:* Existem múltiplos na página. O nome real geralmente está no atributo `data-content`).
* **Data e Hora de Envio do Protocolo:** `document.querySelector('.well.well-header .row-fluid.horario > .span12 > span')`. O container `.row-fluid.horario` é único na página e está dentro do card `.well.well-header` que representa o bloco de informações do protocolo. O seletor de filho direto (`>`) evita falsos positivos. Não requer regex — o elemento já contém exclusivamente o texto da data/hora (`DD/MM/AAAA HH:MM`).

### Timeline, Histórico e Despachos
O 1Doc renderiza o histórico de ações em blocos específicos. O monitoramento destes blocos é a forma mais segura de saber se a página terminou de carregar.

* **Caixa de Despacho/Ação:** `.timeline_conteudo.desp_notificacao`
* **Data e Hora:** `.despacho_data` (Texto interno).
* **Nome de quem executou a ação:** `.marcou_nome`
* **Departamento/Setor:** `.badge_env`
* **Texto da Ação (ex: "solicitou a assinatura de..."):** `.marcou_quem`
* **Badge de Status Interno (ex: Assinado):** `.btn-group.pull-right .badge-success`

#### Status de uma solicitação de assinatura: ler o texto do selo, não a classe

Uma solicitação de assinatura tem **três** desfechos visíveis no despacho, não dois:

| Desfecho | Selo à direita do despacho |
|---|---|
| Assinada | `.badge-success` verde com "Assinado" |
| **Cancelada** | selo cinza "Cancelada" — **não** usa `.badge-success` |
| Pendente | nenhum selo de status |

Filtrar por `.badge-success` classifica a cancelada como *pendente* — foi o bug que motivou esta nota (encontrado em 2026-09-02 no `sme_ass.user.js`). Como a classe do selo de cancelamento não é estável entre versões do 1Doc, o padrão adotado é classificar pelo **texto** dos selos do despacho:

```javascript
function classificarStatusAssinatura(caixa) {
    // Só selos — varrer caixa.innerText daria falso positivo com nome de anexo
    // ("contrato assinado.pdf", "oficio_cancelamento.pdf").
    const candidatos = caixa.querySelectorAll('.btn-group.pull-right, .badge, .label');
    let alvo = '';
    candidatos.forEach(el => { alvo += ' ' + (el.innerText || el.textContent || ''); });
    alvo = alvo.toLowerCase();

    if (alvo.includes('cancelad')) return 'cancelado'; // antes de 'assinado'
    if (alvo.includes('assinado')) return 'assinado';
    return 'pendente';
}
```

Detalhes que evitam retrabalho:

* **Testar `cancelad` antes de `assinado`** — o texto do cancelamento cita assinatura.
* **Usar o radical `cancelad`**, que casa "Cancelada"/"Cancelado" mas **não** um botão de ação "Cancelar" (que casaria com `cancela`).
* **O cancelamento também gera um despacho próprio** na timeline ("*Fulano realizou o cancelamento da solicitação de assinatura de…*"). Ele não contém "solicitou a assinatura de", então filtros por essa frase já o ignoram — não contabilize esse despacho como uma solicitação, ou o total dobra.
* Para efeito de triagem, **cancelada equivale a concluída**: não bloqueia arquivamento nem justifica marcador de pendência.

### Ações de Barra Flutuante e Modais
* **Botão "Arquivar + Parar de acompanhar":** `.botao_flutuante_4.bf_v_7` ou o fallback seguro `button[title*="Arquivar"][title*="Parar de acompanhar"]`.
* **Botão "Responder":** `button.bf_v_1` — abre o formulário de resposta com Select2 de destinatário e TinyMCE.
* **Botão "Reabrir conclusão":** `button.bf_v_19` — disponível apenas em protocolos concluídos/arquivados; sua ausência confirma que a ação foi executada.
* **Presença de qualquer botão flutuante:** `[class*="botao_flutuante_"]` — útil para detectar que a barra de ações carregou antes de buscar um botão específico.
* **Botão de Confirmação em Modais (ex: Sim, arquivar):** `#sim` (ID nativo e global para botões de confirmação positiva nos modais do 1Doc).

### Formulário de Resposta (aberto por `bf_v_1`)
* **Select2 de destinatário:** `#id_setor_responde` (select oculto); `#s2id_id_setor_responde .select2-choice` (trigger visual).
* **Editor de mensagem:** TinyMCE — acessar via `window.tinymce.activeEditor` (ver seção 5.8).
* **Botão Enviar:** `#enviar_documento` — clique após preencher destinatário e mensagem.
* **Checkbox "Arquivar" junto da resposta:** `input.marcar_resolvido` (`label.marcar1`). O de "Arquivar + Parar de acompanhar" é `input.nao_acompanhar` (`label.marcar2`, oculto por padrão). Usar `.click()` para disparar os handlers nativos.
* **Confirmação pós-envio:** modal com `#sim` (mesma mecânica do arquivamento).

### Modal de Revisão de Anexos (Tabela)

Usado pelo script de credenciamento como container principal de UI.

* **Botão "Tabela":** `a.link_tabela_revisao_anexos` — Existe um por mensagem/despacho que tem anexos. Possui `data-hash` com o hash do documento e `href="javascript:void(0);"`. O click handler está em JS externo (`functions_utils.js`), abre o modal e carrega o conteúdo via AJAX.
* **Modal:** `#modal_aprovacao_anexos` — Bootstrap 2 padrão (`.modal.hide.fade`). Fica visível com classe `.in` e `display:block`.
* **Container da tabela:** `.div_lista_aprovacao_anexos` — Dentro do `.modal-body`. O conteúdo (tabela com documentos e botões "Revisar") é carregado via AJAX após o click no botão "Tabela".
* **Header nativo:** `#modal_aprovacao_anexos .modal-header` — Contém título `<h3>` e botão fechar `data-dismiss="modal"`.
* **Footer nativo:** `#modal_aprovacao_anexos .modal-footer` — Contém botão "Fechar" com classe `.cancelar` e `data-dismiss="modal"`.
* **Responsividade vertical (telas pequenas):** O Bootstrap 2 não limita a altura do modal, então em monitores de baixa resolução o footer fica cortado. O padrão correto é transformar o modal em flex-coluna com `max-height: 94vh` e `top: 3vh` (ativado apenas com a classe `.in`), deixando o `.modal-body` crescer/encolher com `overflow-y: auto`. Todos os valores de posição precisam de `!important` porque o JS do Bootstrap 2 define `top` e `margin-top` via estilo inline, que tem precedência maior que CSS por classe.

```css
/* Aplicar via GM_addStyle */
#modal_aprovacao_anexos.in {
    display: flex !important;
    flex-direction: column;
    max-height: 94vh !important;
    top: 3vh !important;
    margin-top: 0 !important;
}
#modal_aprovacao_anexos .modal-body {
    flex: 1 1 auto;
    overflow-y: auto;
    min-height: 0;
}
```

Em telas grandes, o conteúdo raramente atinge 94vh e o modal se comporta como antes (sem scroll). Em telas pequenas, apenas o body rola; header e footer permanecem visíveis. O modal ocupa de `3vh` a `97vh` no máximo. **Não usar `transform: translateY(-50%)`** — o Bootstrap 2 pode não sobrescrever o `top` via `!important` uniformemente e o transform empurraria o modal para cima do viewport.

### Anexos em Despachos (Avulsos)

Anexos enviados em despachos posteriores ficam fora do modal de revisão. Cada anexo é uma `<tr>` dentro de uma `<table class="table_anexos">` adjacente ao bloco `anexos_area_despacho`.

* **Célula do anexo:** `td.index[data-id_anexo]` — Contém `data-id_anexo` (ID único do arquivo) e `data-id_emissao` (ID do despacho). Dentro dela: `<a class="underline">` com o link de download e `<small>nome_do_arquivo.pdf</small>`, e `<small class="tamanho">(281,94 KB)</small>`.
* **Tabela principal (primeiro despacho):** `table#table_anexos` (com classe `sombr`). **Atenção:** Contém os mesmos anexos que aparecem no modal — NÃO usar como fonte de "outros anexos".
* **Tabela de despachos filhos:** `table#table_anexos_filhos` (com classe `sm`, `width="90%"`). **Esta é a fonte correta** para identificar anexos avulsos de despachos posteriores.
* **Área de despacho:** `.anexos_area_despacho.anexos_area_{ID_EMISSAO}` — Container de cada despacho com seus links "Baixar" e "Tabela".
* **Relação com o modal:** Os links no modal contêm o parâmetro `iea` (base64 do `id_anexo`). Para comparar: `atob(iea)` retorna o ID em texto. Anexos da página cujo `data-id_anexo` não está no modal são "avulsos" (não categorizados).

> **Nota:** O modal é reutilizado na página (não destruído ao fechar). Scripts que injetam conteúdo devem usar um guard (`data-cred-injetado`) e remover/restaurar os elementos na navegação SPA.

> **Nota (AJAX reload):** Cada clique no botão "Tabela" recarrega o conteúdo de `.div_lista_aprovacao_anexos` via AJAX, **destruindo** quaisquer elementos injetados dentro do `.modal-body` (formulários, linhas de tabela, etc.). Elementos injetados **fora** do `.modal-body` (como headers customizados no topo do modal) sobrevivem ao reload. O guard `data-cred-injetado` deve verificar se os elementos internos ainda existem e re-injetá-los quando necessário.

### Componentes Nativos do 1Doc (Select2 / Marcadores)

O 1Doc usa a biblioteca Select2 para campos de seleção múltipla, como **Marcadores**. A manipulação visual é diferente da manipulação sistêmica.

* **Botão de Abrir Marcadores:** `a[title="Marcadores"]`
* **Input Invisível de Busca:** `.select2-search-field input, .select2-input` (Usado para focar e abrir o dropdown).
* **Dropdown:** `#select2-drop`
* **Select Oculto Original (Alvo principal para jQuery):** `#marcadores_ids`
* **Marcadores Ativos na Tela (Badges):** `.badge_marcador`

> **⚠️ ATENÇÃO — Simulação visual de cliques no Select2 (multi-select, marcadores) NÃO funciona de forma confiável.**
> Simular `.select2-input.focus()` + `.click()` + `setTimeout` + `MouseEvent('mouseup')` foi testado e falha consistentemente (o marcador não é persistido). A **única abordagem confiável** para o multi-select de marcadores é a injeção de `<script>` com jQuery descrita na seção 5.3 abaixo.

### Select2 v3 — Automação de Dropdown Único (Formulários de Ação)

Formulários de ação do 1Doc (ex: Responder, Encaminhar) usam Select2 v3 em campos de seleção única, como o destinatário da resposta. A abordagem de injeção de `<script>` da seção 5.3 **não se aplica** aqui — a automação via teclado é a solução confiável.

**Seletores-chave:**
* **Trigger do Select2:** `#s2id_NOME_DO_CAMPO .select2-choice` — ex: `#s2id_id_setor_responde .select2-choice`
* **Select oculto original:** `#NOME_DO_CAMPO` — ex: `#id_setor_responde`
* **Input de busca (após abrir):** `#select2-drop input.select2-input`
* **Resultados filtrados:** `#select2-drop li.select2-result-selectable`

**Problema: visibilidade vs. existência no DOM**

O elemento `.select2-choice` pode existir no DOM antes do formulário estar renderizado (visível). Usar `offsetParent` como guard é obrigatório:

```javascript
// NÃO: if (!s2) return;            // existe mas pode estar oculto
// SIM:
if (!s2 || !s2.offsetParent) return; // offsetParent === null = elemento ou ancestral hidden
```

**Fluxo completo de automação:**

```javascript
// 1. Abrir o dropdown via jQuery API (mais confiável que .click())
const selEl = document.getElementById('id_setor_responde');
if (window.$ && selEl && typeof $(selEl).select2 === 'function') {
    $(selEl).select2('open');
} else {
    // Fallback sem jQuery:
    s2.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    s2.click();
}

// 2. Aguardar o input de busca aparecer
const input = document.querySelector('#select2-drop input.select2-input');

// 3. Digitar o termo de busca (nome COMPLETO para evitar homônimos)
const termo = nomeCompleto;
if (window.$) {
    $(input).val(termo).trigger('input').trigger('keyup');
} else {
    input.value = termo;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
}

// 4. Aguardar resultados e confirmar com Enter (Select2 seleciona o item em foco)
// NÃO usar: $(li).trigger('mouseup') — testado e não confiável
['keydown', 'keypress', 'keyup'].forEach(tipo => {
    input.dispatchEvent(new KeyboardEvent(tipo, {
        key: 'Enter', code: 'Enter', keyCode: 13, which: 13,
        bubbles: true, cancelable: true,
    }));
});
```

> **Dica:** Usar o nome **completo** do destinatário como termo de busca (em vez do primeiro nome) elimina o risco de homônimos — o 1Doc pode ter vários setores/pessoas com o mesmo primeiro nome.

## 5. Snippets e Funções Padronizadas

### 5.1. Monitoramento Dinâmico de Carregamento (SPA)

Em vez de usar `setTimeout` cegos, a melhor forma de detectar se o 1Doc carregou os dados dinâmicos da página de um documento é contar os elementos da timeline:

```javascript
let ultimaUrl = location.href;
let ultimaQuantidadeTimeline = -1;

setInterval(() => {
    // Detecta mudança de rota na SPA
    if (location.href !== ultimaUrl) {
        ultimaUrl = location.href;
        ultimaQuantidadeTimeline = -1;
        // Fechar drawers ou resetar variáveis aqui
    }

    // Conta os elementos renderizados. Se mudar de 0 para X, a página carregou.
    // Se mudar de X para Y, o usuário rolou a página e carregou mais despachos antigos.
    const countAtual = document.querySelectorAll('.timeline_conteudo.desp_notificacao').length;
    
    if (countAtual > 0 && countAtual !== ultimaQuantidadeTimeline) {
        ultimaQuantidadeTimeline = countAtual;
        // Disparar lógica principal de varredura aqui
    }
}, 400); // 400ms é leve o suficiente para não afetar a performance
```

### 5.2. Extração Resiliente de Nomes (`span.pp`)

Função para extrair nomes de forma segura, ignorando ícones do Gov.br ou setores genéricos:

```javascript
function extrairNome() {
    const spans = document.querySelectorAll('span.pp');
    for (let span of spans) {
        // 1. Tenta atributo nativo (mais confiável)
        const dataContent = span.getAttribute('data-content');
        if (dataContent && dataContent.trim() !== '') return dataContent.trim();
        
        // 2. Fallback: Se contiver selo Gov.br, é pessoa física
        const imgGov = span.querySelector('img[src*="icon_verify"]');
        if (imgGov) {
            let clone = span.cloneNode(true);
            clone.querySelectorAll('img').forEach(img => img.remove());
            return clone.textContent.replace(/[\n\r]+/g, '').replace(/\s+/g, ' ').trim();
        }
    }
    return "Nome não encontrado";
}

```

### 5.3. Interação Automatizada com Marcadores (Select2)

Simular cliques no Select2 do 1Doc pode falhar dependendo da latência da rede. A forma infalível de adicionar/remover marcadores é injetar um script que usa o jQuery nativo da página:

```javascript
// Exemplo: Adicionando ou removendo a tag "FALTA ASSINAR"
const script = document.createElement('script');
script.textContent = `
    (function() {
        if (typeof $ !== 'undefined' && $('#marcadores_ids').length) {
            var selectObj = $('#marcadores_ids');
            var targetOption = selectObj.find('option').filter(function() {
                return $(this).text().toUpperCase().indexOf('FALTA ASSINAR') > -1;
            });
            
            if (targetOption.length > 0) {
                var tagValue = targetOption.attr('value');
                var currentValues = selectObj.val() || [];
                var index = currentValues.indexOf(tagValue);
                
                // Para ADICIONAR: se index === -1, push(tagValue)
                // Para REMOVER: se index > -1, splice(index, 1)
                
                // Exemplo de Inclusão:
                if (index === -1) {
                    currentValues.push(tagValue);
                    selectObj.val(currentValues).trigger('change'); // Força o 1Doc a salvar
                }
            }
        }
    })();
`;
document.body.appendChild(script);
script.remove(); // Limpa o DOM imediatamente após a execução
```

### 5.4. Cópia Rich Text para Google Sheets

Para que o Sheets reconheça links clicáveis automaticamente, copie usando HTML. Esta é a etapa final do fluxo do `credenciamento.user.js` — após a cópia, o dialog fecha e o usuário cola manualmente na planilha (Ctrl+V).

A função `copiarParaPlanilha()` não recebe parâmetros — lê diretamente das variáveis de estado do módulo. Monta um array de **25 colunas (A–Y)** correspondentes à planilha de controle:

| Col | Conteúdo | Fonte |
|-----|----------|-------|
| A | Data e hora | `dadosExtraidos.dataEnvio` |
| B | Protocolo (hyperlink no HTML, texto no plain) | `dadosExtraidos.protocolo` + `.url` |
| C | Credenciadora | `credenciadoraSalva` |
| D | Nome do professor | `#cred-nome-input` |
| E | CPF (11 dígitos) | `cpfDigitos` |
| F–H | Funções (Educação Básica/Física, Artes) | `funcoesSelecionadas` com mapeamento de rótulos |
| I–M | Regiões 1–5 (número ou vazio) | `regioesSelecionadas` |
| N–X | Documentos I–XI (`sim`/`não`/vazio) | `avaliacoesDocs` |
| Y | Resultado (`habilitado`/`inabilitado`) | calculado de `avaliacoesDocs` |

Formato do clipboard:
* **`text/html`:** `<table><tr>` com 25 `<td>`, coluna B como `<a href="...">`.
* **`text/plain`:** TSV (valores separados por `\t`), protocolo sem URL.

```javascript
// Exemplo simplificado — ver código completo em credenciamento.user.js
const cells = [dataEnvio, protocolo, credenciadoraSalva, candidato, cpfDigitos,
    colF, colG, colH, ...colRegioes, ...colDocs, resultado];
const textData = cells.join('\t');
const htmlCells = cells.map((val, i) =>
    i === 1 && url ? `<td><a href="${url}">${val}</a></td>` : `<td>${val}</td>`
).join('');
const htmlData = `<table><tr>${htmlCells}</tr></table>`;
```

> **Hyperlink: escapar a URL e injetar HTML no fallback.** Dois cuidados garantem que o link clicável sobreviva à colagem no Sheets:
> 1. **Escapar a URL no `href`.** A URL do protocolo é `window.location.href` e contém `&` (ex: `?pg=doc/ver&hash=...`). Sem `escapeHtml(url)` no atributo `href`, o `&hash` quebra o HTML e o Sheets ignora o link. Aplicar `escapeHtml` tanto no `href` quanto no texto: `<a href="${escapeHtml(url)}">${escapeHtml(val)}</a>`.
> 2. **O fallback síncrono também precisa do `text/html`.** Quando `navigator.clipboard.write` falha (sem foco/permissão) e cai para `execCommand('copy')`, copiar via `<textarea>` grava **apenas `text/plain`** — o rich text some. A solução é registrar um listener `copy` que injeta os dois formatos antes do `execCommand`:
>
> ```javascript
> function escreverClipboardSync(dados) {
>     const onCopy = (e) => {
>         e.clipboardData.setData('text/html', dados.htmlData);
>         e.clipboardData.setData('text/plain', dados.textData);
>         e.preventDefault();
>     };
>     document.addEventListener('copy', onCopy);
>     try {
>         // execCommand('copy') exige uma seleção não-vazia para disparar o evento.
>         const ta = document.createElement('textarea');
>         ta.value = dados.textData;
>         ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
>         document.body.appendChild(ta);
>         ta.focus(); ta.select();
>         document.execCommand('copy');
>         ta.remove();
>     } finally {
>         document.removeEventListener('copy', onCopy);
>     }
> }
> ```
>
> O `<textarea>` selecionado serve apenas para fazer o `execCommand('copy')` disparar o evento `copy`; o conteúdo real (html + plain) vem do listener via `clipboardData`.

> **Preservar zeros à esquerda / hífen no Google Sheets (`data-sheets-value`).** Valores numéricos como texto (agência `0056`, conta `00123456-7`) são convertidos em número pelo Sheets ao colar, perdendo os zeros à esquerda. **`mso-number-format:'@'` sozinho NÃO resolve** — o Sheets ignora esse estilo (é convenção do Excel); foi a primeira tentativa no `credenciamento.user.js` e falhou em produção (2026-09-11). O que o Sheets respeita é o atributo que ele mesmo grava no clipboard ao copiar: `data-sheets-value`, um JSON onde `"1"` é o tipo (`2` = string, `3` = número) e `"2"` é o valor string:
> ```javascript
> // escapeHtml precisa escapar aspas duplas — o JSON vai dentro do atributo
> const sheetsVal = escapeHtml(JSON.stringify({ 1: 2, 2: String(val) }));
> `<td data-sheets-value="${sheetsVal}" style="mso-number-format:'\\@'">${escapeHtml(val)}</td>`
> ```
> Manter o `mso-number-format` junto custa nada e cobre a colagem em Excel. Aplique apenas nas colunas onde o zero à esquerda é significativo (agência, conta) — não em todas, para não desabilitar cálculos legítimos na planilha. O `text/plain` (TSV) não carrega formatação; a preservação depende do `text/html`, então o Sheets precisa colar o rich text (ver ponto 2 acima).

### 5.5 Automação de Modais (Interceptação Rápida)
Quando o script clica em um botão nativo (como Arquivar ou Enviar resposta), o 1Doc abre um modal com animação. Use este snippet para interceptar e confirmar o modal invisivelmente:

```javascript
botaoAcaoNativo.click();

const monitorarDialog = setInterval(() => {
    const btnConfirmar = document.getElementById('sim');
    // offsetParent === null significa que o elemento existe mas ainda está oculto
    if (btnConfirmar && btnConfirmar.offsetParent) {
        clearInterval(monitorarDialog);
        btnConfirmar.click();
    }
}, 200);

// Fallback de segurança para não vazar memória
setTimeout(() => clearInterval(monitorarDialog), 5000);
```

> **`offsetParent` vs `offsetWidth`:** Prefira `offsetParent !== null` como guard de visibilidade. Um elemento com `offsetParent === null` está oculto por um ancestral (display:none, visibility:hidden). `offsetWidth > 0` pode ser enganado por elementos invisíveis que ainda ocupam espaço.

### 5.6 Scroll Suave e Destaque Visual (Highlight)
Para guiar o olhar do usuário até um elemento específico após uma ação:

```CSS
/* Adicionar via GM_addStyle */
.highlight-target { animation: piscarAmarelo 2s ease-out; }
@keyframes piscarAmarelo {
    0% { background-color: transparent; }
    20% { background-color: #fff3cd; }
    80% { background-color: #fff3cd; }
    100% { background-color: transparent; }
}
```
```javascript
// Função de Scroll (considerando o tamanho de painéis fixos no topo)
const offsetMenuSuperior = 160; // Altura do drawer/menu + respiro
const rect = elementoAlvo.getBoundingClientRect();
const offsetTop = rect.top + window.scrollY - offsetMenuSuperior;

window.scrollTo({ top: offsetTop, behavior: 'smooth' });

// Aplica a classe reiniciando a animação caso seja clicada 2x
elementoAlvo.classList.remove('highlight-target');
setTimeout(() => elementoAlvo.classList.add('highlight-target'), 10);
```

### 5.7 Automação Sequencial Multi-etapa (setInterval Encadeado)

Fluxos com múltiplas etapas assíncronas (ex: abrir form → aguardar Select2 → aguardar TinyMCE → enviar → aguardar confirmação) exigem que cada passo só comece após o anterior ser concluído. A solução é aninhar os `setInterval` em cadeia — **não em paralelo**:

```javascript
const MAX = 12000; // timeout por etapa (ms)

// Etapa 1: aguardar elemento A
const ivEtapa1 = setInterval(() => {
    const elementoA = document.querySelector('...');
    if (!elementoA || !elementoA.offsetParent) return; // não pronto ainda
    clearInterval(ivEtapa1); // ✓ pronto — iniciar próxima etapa

    elementoA.click();
    const t1 = Date.now();

    // Etapa 2: aguardar elemento B (aninhado dentro do callback)
    const ivEtapa2 = setInterval(() => {
        if (Date.now() - t1 > MAX) { clearInterval(ivEtapa2); return; }
        const elementoB = document.querySelector('...');
        if (!elementoB) return;
        clearInterval(ivEtapa2);

        const t2 = Date.now();
        // Etapa 3: aguardar elemento C (aninhado dentro do callback)
        const ivEtapa3 = setInterval(() => {
            if (Date.now() - t2 > MAX) { clearInterval(ivEtapa3); return; }
            // ... e assim por diante
        }, 200);
    }, 200);
}, 300);
```

> **Armadilha:** declarar todos os `setInterval` no mesmo escopo (em paralelo) faz todos dispararem simultaneamente, ignorando a sequência. Sempre **aninhe** o próximo `setInterval` dentro do `clearInterval` do anterior.

### 5.8 TinyMCE — Espera e Edição Programática

O TinyMCE leva alguns instantes para inicializar após o formulário ser renderizado. Tentar `setContent` antes do editor estar pronto causa erro silencioso. Padrão correto:

```javascript
const ivEditor = setInterval(() => {
    // Aguarda o objeto global existir E o body interno estar pronto
    if (!window.tinymce || !tinymce.activeEditor) return;
    const editor = tinymce.activeEditor;
    if (!editor.getBody()) return; // editor existe mas o iframe ainda não inicializou
    clearInterval(ivEditor);

    editor.setContent('<p>Conteúdo da mensagem aqui.</p>');

    // Aguardar um frame antes de clicar em Enviar
    setTimeout(() => {
        const btnEnviar = document.getElementById('enviar_documento');
        if (btnEnviar) btnEnviar.click();
    }, 400);
}, 300);
```

> `window.tinymce` pode existir mas `tinymce.activeEditor` ser `null` enquanto o editor carrega. O duplo guard (`activeEditor` + `getBody()`) é necessário.

> **⚠️ Não automatizar a escolha de "Inserir modelos" do TinyMCE.** O dropdown de modelos do 1Doc é conteúdo editorial: modelos são criados, renomeados e reordenados pelos administradores sem aviso. Dois motivos tornam a automação frágil:
> * **O botão só tem ID posicional.** `#mceu_11-open` é gerado pelo TinyMCE a partir da **ordem** dos itens na toolbar — inserir qualquer botão antes dele desloca a numeração e o seletor passa a apontar para outro controle.
> * **Selecionar por texto não protege contra o pior caso.** Mesmo casando `.mce-text` com um código como `[CRED-CHP014]`, se o modelo for renomeado o `if` cai no `else` silencioso e a resposta é enviada **sem** a mensagem — ou, pior, com a mensagem errada se dois modelos compartilharem prefixo.
>
> O custo do erro é alto (a mensagem errada vai para o protocolo do cidadão) e o ganho é um clique. O padrão adotado é **preparar o terreno e parar**: o script abre o formulário de resposta e exibe um dialog pedindo que o usuário escolha o modelo e o destinatário. Vale para qualquer lista cujo conteúdo seja mantido fora do script (modelos, marcadores editoriais, setores).

### 5.9 Override de Estilos Inline com `!important`

O 1Doc define `background-color` e outros estilos diretamente via `element.style` (inline), que tem precedência maior que qualquer CSS de stylesheet. Para sobrepor isso em linhas do inbox ou outros elementos:

```javascript
// NÃO funciona quando o 1Doc já definiu element.style.backgroundColor:
tr.style.backgroundColor = '#e6f9ee';

// SIM — setProperty com 'important' cria um inline !important:
tr.style.setProperty('background-color', '#e6f9ee', 'important');
tr.style.setProperty('box-shadow', 'inset 3px 0 0 #27ae60', 'important');
// Para cada <td> dentro da linha também:
tr.querySelectorAll('td').forEach(td =>
    td.style.setProperty('background-color', '#e6f9ee', 'important')
);
```

### 5.10 Preservação da URL do Inbox para Navegação Confiável

`history.back()` é instável em fluxos que navegam por múltiplos protocolos em sequência — o histórico pode não apontar para o inbox ou pode ter sido contaminado por redirects internos do 1Doc. Padrão correto:

```javascript
const LS_INBOX_URL = 'meu_script_inbox_url';

// Salvar ao entrar no inbox:
function iniciarInbox() {
    localStorage.setItem(LS_INBOX_URL, location.href);
    // ...
}

// Usar no lugar de history.back():
function navegarInbox() {
    location.href = localStorage.getItem(LS_INBOX_URL) || location.origin;
}
```

> Use `location.origin` como fallback caso a chave não exista (ex: primeiro acesso após limpar localStorage).

> **Quando a janela foi aberta por script, feche-a em vez de navegar.** Se o protocolo foi aberto a partir do inbox via `window.open('cred-protocolo', ...)`, o inbox continua vivo na janela de origem — ao terminar o fluxo, `window.close()` devolve o usuário exatamente onde ele estava, sem recarregar a listagem nem perder scroll/filtros. Navegar para a URL do inbox nessa situação cria uma segunda cópia do inbox e deixa a janela do protocolo aberta. Dois cuidados:
> * **Feche só depois que a última requisição terminar** (ex: confirmação do arquivamento). Fechar antes aborta o request em voo.
> * **`window.close()` só é permitido em janelas abertas por script.** Se o usuário desativou a divisão de tela e o protocolo abriu no próprio tab, o navegador ignora a chamada. Não use `location.href` como fallback — apenas registre o aviso:
>
> ```javascript
> window.close();
> setTimeout(() => {
>     if (!window.closed) console.warn('[script] Fechamento bloqueado — janela não foi aberta por script.');
> }, 300);
> ```

### 5.11 Leitura de `.xlsx` em Userscript sem Dependências Externas

Scripts com `@match` amplo (ex: `https://*.1doc.com.br/*`) rodam em **toda** página do domínio — carregar uma biblioteca de planilha (SheetJS etc.) via `@require`/CDN penaliza todas elas por causa de uma única tela de import. Como `.xlsx` é apenas um ZIP contendo XML, dá para ler com APIs nativas do navegador (Chrome/Edge 103+):

**1. ZIP: caminhar o diretório central, não escanear o arquivo inteiro.** O índice de arquivos de um ZIP fica no fim (EOCD → diretório central), não espalhado pelo arquivo. Varra de trás pra frente à procura da assinatura EOCD (`0x06054b50`) — o campo de comentário (0–65535 bytes) impede assumir uma posição fixa a partir do fim:

```javascript
const EOCD_SIG = 0x06054b50;
let eocdPos = -1;
const minPos = Math.max(0, bytes.length - 22 - 65535);
for (let i = bytes.length - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) { eocdPos = i; break; }
}
```

A partir do EOCD: `totalEntradas` (offset +10, uint16) e `offsetCD` (offset +16, uint32) apontam para o diretório central, uma sequência de registros `0x02014b50` (nome, método de compressão, tamanho comprimido, **offset do cabeçalho local**). O cabeçalho local (`0x04034b50`) tem campos de nome/extra que podem ter tamanho **diferente** do central — sempre releia `nomeLen`/`extraLen` do cabeçalho local antes de calcular onde os dados do arquivo começam (`offsetLocal + 30 + nomeLenLocal + extraLenLocal`).

**2. Inflar via `DecompressionStream` nativo — sem CRC, sem zlib manual.** Método de compressão `8` = deflate; o navegador já sabe descomprimir:

```javascript
async function inflar(bytesComprimidos) {
    const stream = new Blob([bytesComprimidos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
}
```

`'deflate-raw'` (sem cabeçalho zlib) é o que o formato ZIP usa — `'deflate'` (com cabeçalho zlib) falha silenciosamente ou lança erro. Método `0` = "stored" (sem compressão), copiar os bytes direto.

**3. Estrutura interna do `.xlsx` relevante para leitura de dados:**
* `xl/sharedStrings.xml` — strings reaproveitadas entre células (`<si><t>texto</t></si>`); células tipo `t="s"` guardam o **índice** nesse array, não o texto.
* `xl/worksheets/sheetN.xml` — uma aba; cada `<row r="4">` contém `<c r="B4" t="s"><v>12</v></c>` (índice em sharedStrings) ou sem `t` (numérico puro, inclusive datas/horas) ou `t="inlineStr"` (`<is><t>texto</t></is>`, texto embutido sem sharedStrings).
* **Datas são número serial**, não string — dias desde `30/12/1899` (Excel preserva o "bug" do ano bissexto de 1900 do Lotus 1-2-3 de propósito, por compatibilidade):
  ```javascript
  function serialParaData(serial) {
      const n = Math.floor(Number(serial)); // descarta a fração (hora do dia)
      const d = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
      return `${String(d.getUTCDate()).padStart(2,'0')}/${String(d.getUTCMonth()+1).padStart(2,'0')}/${d.getUTCFullYear()}`;
  }
  ```
* **Hyperlinks não ficam na célula** — a sheet tem `<hyperlinks><hyperlink ref="B4" r:id="rId1"/></hyperlinks>` e o `.rels` irmão (`xl/worksheets/_rels/sheetN.xml.rels`) resolve `rId1` → URL real via `<Relationship Id="rId1" Target="https://..."/>`. Sem juntar os dois arquivos, o link se perde.
* **Coluna "numérica" pode conter texto** — na planilha de horas trabalhadas, algumas linhas trazem `Bloco de aulas` (célula `inlineStr`) em vez de um número. `parseFloat(...) || 0` transforma isso em `0` e descarta a linha silenciosamente. Para filtros do tipo "diferente de zero", teste o texto: descarte só célula vazia ou `Number(txt) === 0`, e preserve o texto original quando não for numérico.
* **Não assumir número de linha fixo para o cabeçalho** — arquivos exportados de sistemas costumam ter linhas de título mescladas (`<mergeCell ref="A1:O1"/>`) antes do cabeçalho real. Localize a linha de cabeçalho pelo **conteúdo** (ex: primeira linha cujas células contêm os nomes de coluna esperados), não por posição.

**4. `DOMParser('application/xml')` para o XML interno** — mesmo tratamento de qualquer XML no navegador; tags sem prefixo (`row`, `c`, `v`, `t`, `si`, `is`) são acessíveis via `getElementsByTagName` direto; atributos prefixados (`r:id` em `<hyperlink r:id="rId1"/>`) via `getAttribute('r:id')` (a forma não-namespace-aware casa a string qualificada como está na origem, sem precisar de `getAttributeNS`).

> **Verificação fora do navegador:** Node (`v18+`) tem `DecompressionStream` nativo mas **não** tem `DOMParser`. Para validar a camada binária (ZIP + inflate) sem depender do navegador, rode o código de leitura do ZIP verbatim em Node e compare tamanhos/conteúdo com o que `zipfile`/`xml.etree` do Python (biblioteca padrão) extraem do mesmo arquivo — cobre o código mais arriscado (parsing binário manual) com uma referência independente. A camada de regras de negócio (mapeamento de colunas, filtros) pode ser replicada 1:1 em Python para conferir os totais, já que ambos os ambientes andam a mesma árvore XML padrão.

### 5.12 APIs Externas: Timeout, Fallback e Memória da Falha

* Todo `fetch` a serviço externo deve ter timeout (`{ signal: AbortSignal.timeout(ms) }`). Sem ele, um servidor que não responde trava a interface por dezenas de segundos (caso real: ViaCEP fora do ar em 2026-12-10).
* Havendo fallback, registre a falha para não repetir a espera. Use `localStorage` com a data do dia, **não** `sessionStorage`: a janela `cred-protocolo` é fechada a cada conclusão e o registro se perderia.
* **BrasilAPI (CEP):** o 404 também aparece quando as fontes dela estão fora do ar. Confira as mensagens em `errors[]` antes de concluir que o CEP não existe.
* Ao iniciar uma nova busca, limpe também as variáveis de estado, não só os campos da tela.

### 5.13 Janela Única e Posicionada para Anexos

* **Popup do Chrome não tem abas:** `popup.open(url, '_blank')` abre na janela principal, não no popup.
* **Posição e tamanho só valem na criação:** reusar uma janela pelo nome ignora `left/width`, e `moveTo` lança `SecurityError` se ela exibir outro domínio. Para garantir a posição, feche e recrie.
* **Recuperar janela sem ter a referência:** `window.open('', 'nome', opcoes)` devolve a existente sem navegar, ou cria uma em branco.
* **Links dentro do modal:** use delegação no `#modal_aprovacao_anexos`. Handlers em cada link se perdem no reload AJAX.

## 6. Diretrizes de Layout e Estilo (UI/UX)

Para manter a consistência visual, os elementos injetados devem parecer nativos do 1Doc ou usar padrões neutros e modernos. Utilize `GM_addStyle` para injetar CSS.

### Botões e Ícones Nativos
Mimetize as classes Bootstrap antigas utilizadas pela plataforma:
* **Classes:** `btn-inverse` (Preto/Cinza), `btn-success` (Verde para sucesso/arquivar), `btn-primary` (Azul para ações padrão), `btn-warning` ou cor customizada `#ffc107` (Amarelo para alertas/marcações).
* **Ícones Frequentes:** `icon-certificate` (Assinatura/Despacho), `icon-tags` (Marcadores), `icon-time` (Pendente), `icon-download-alt` (Arquivar). Sempre precedidos de `icon-white` se o fundo do botão for escuro.

### Padrão Arquitetural de Painéis (Drawers)
Para ferramentas de triagem ou fluxos complexos, evite modais no meio da tela que bloqueiem a leitura do documento. Use o padrão **Drawer Superior (Painel Deslizante)**:
* Deve ter posição fixa (`position: fixed`), começar oculto fora da tela (`top: -600px`) e deslizar para baixo ao receber uma classe `.open` (`top: 0px`).
* Deve conter uma borda inferior colorida (ex: `border-bottom: 4px solid #005fcc;`) para separar visualmente o painel do documento do 1Doc.

### Componentes de Interface Avançados

#### Toggle Switch (Estilo iOS)
Para opções de "Ligar/Desligar" (ex: "Auto-abrir painel"), substitua checkboxes convencionais por *switches* amigáveis:

```html
```html
<label class="toggle-container">
    <div class="switch">
        <input type="checkbox" id="meu-toggle">
        <span class="slider"></span>
    </div>
    Minha Opção
</label>
```
(Requer o CSS específico de switch definido nos nossos scripts base).

#### Chips / Etiquetas para Múltiplas Entidades
Para gestão de listas dinâmicas (ex: múltiplos nomes na busca), utilize Chips:
```html
<div class="name-chip">
    Luciana De Oliveira
    <button class="name-chip-close">&times;</button>
</div>
```
(CSS: Fundo #e6f2ff, texto e borda #005fcc, border-radius: 16px, display: inline-flex).


#### Botões Sim/Não com Toggle (Avaliação de Documentos)

Para avaliações binárias por categoria (ex: documentos ok/não ok), use pares de botões Bootstrap com comportamento de toggle:

* **Seleção:** clicar em um botão adiciona `.inativo` ao outro (cinza via `filter: grayscale(100%)` + `opacity: 0.5`).
* **Deselecionar:** clicar no botão já selecionado remove `.inativo` de ambos, restaurando o estado virgem.
* O estado é registrado em `avaliacoesDocs[categoria]` (`true`=Sim, `false`=Não, ausente=não avaliado).

```css
.cred-simnao-btn { opacity: 1; transition: opacity 0.15s, filter 0.15s; }
.cred-simnao-btn.inativo { opacity: 0.5; filter: grayscale(100%); }
```

```javascript
function selecionarBotao(clicado, outro, valor) {
    if (estado[cat] === valor) {        // toggle: deseleciona
        delete estado[cat];
        clicado.classList.remove('inativo');
        outro.classList.remove('inativo');
    } else {
        estado[cat] = valor;
        clicado.classList.remove('inativo');
        outro.classList.add('inativo');
    }
}
btnSim.addEventListener('click', () => selecionarBotao(btnSim, btnNao, true));
btnNao.addEventListener('click', () => selecionarBotao(btnNao, btnSim, false));
```

#### Máscaras de documentos: nem todo campo "numérico" é só dígito

Antes de escrever `replace(/\D/g, '')` em um campo de documento, verifique se o formato admite letras. O caso concreto que quebrou o formulário de credenciamento: **o RG usa `X` como dígito verificador** em vários estados (SP entre eles) — a máscara digit-only descartava o caractere e o candidato não conseguia informar o próprio documento.

O padrão adotado é separar **normalização** de **formatação**, em duas funções puras reusadas pelo listener de digitação e pela restauração de progresso (evita máscara duplicada e divergente):

```javascript
// Normaliza: dígitos + um 'X' final, maiúsculo. 'X' fora da última posição é descartado.
function sanitizarRG(bruto) {
    let v = String(bruto || '').toUpperCase().replace(/[^0-9X]/g, '');
    v = v.replace(/X(?=.)/g, '');
    if (v.endsWith('X')) return v.slice(0, -1).slice(0, 8) + 'X';
    return v.slice(0, 11);
}

// Formata progressivamente, tratando o verificador como sufixo do corpo.
function formatarRG(valor) {
    const temX  = valor.endsWith('X');
    const corpo = temX ? valor.slice(0, -1) : valor;
    let fmt = corpo; /* ... agrupamento por pontos ... */
    return temX ? fmt + '-X' : fmt;
}
```

Dois detalhes que passam despercebidos:

* **`inputmode="numeric"` precisa sair do input.** Em teclado móvel ele impede digitar a letra — o campo fica intransponível justamente para quem tem RG com `X`.
* **Nomeie a variável pelo que ela guarda.** `rgDigitos` virou `rgValor` quando deixou de ser só dígito; um nome mentiroso propaga a suposição errada para quem for validar ou serializar o campo depois.

#### Validação de Formulário com Erro Visual + Scroll

Ao clicar no botão de ação final (ex: "Copiar"), validar os campos obrigatórios antes de prosseguir. O padrão adotado:

* Limpar todos os `.cred-alert-erro` existentes antes de revalidar.
* Exibir o erro **dentro da própria seção** do campo problemático (`.cred-form-section`), após os outros elementos.
* Rolar suavemente até o erro com `scrollIntoView`.
* A função retorna `false` no primeiro erro encontrado (fail-fast).

```css
.cred-alert-erro {
    background-color: #f2dede; border: 1px solid #ebccd1;
    color: #a94442; border-radius: 4px;
    padding: 6px 10px; font-size: 12px; margin-top: 6px;
}
```

```javascript
function mostrarErroValidacao(campoId, mensagem) {
    const campo = document.getElementById(campoId);
    if (!campo) return;
    const secao = campo.closest('.cred-form-section') || campo.parentElement;
    const erro = document.createElement('div');
    erro.className = 'cred-alert-erro';
    erro.textContent = mensagem;
    secao.appendChild(erro);
    erro.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function validarFormulario() {
    if (cpfDigitos.length !== 11) {
        mostrarErroValidacao('cred-cpf', 'Preencha o CPF completo antes de continuar.');
        return false;
    }
    // Botões Sim/Não — todos os grupos precisam ter seleção
    const grupos = Array.from(modal.querySelectorAll('.cred-simnao-group'));
    const pendentes = grupos.filter(g => !(g.dataset.categoria in avaliacoesDocs));
    if (pendentes.length > 0) {
        const nomes = pendentes.map(getCategoriaLabel);
        const msg = pendentes.length === 1
            ? `Informe se o documento está válido ou não: ${nomes[0]}.`
            : `Informe se cada documento está válido ou não. Pendentes: ${nomes.join('; ')}.`;
        mostrarErroBotoes(pendentes[0], msg); // scroll até o 1º pendente
        return false;
    }
    // adicionar futuras verificações aqui (fail-fast: retorna false no primeiro erro)
    return true;
}

// Em copiarEFechar():
document.querySelectorAll('.cred-alert-erro').forEach(el => el.remove());
if (!validarFormulario()) return;
```

### Campos de Seleção em Dialogs (Evitar `<select>` nativo)

O elemento `<select>` nativo tem renderização controlada pelo SO/browser e **não deve ser usado em dialogs injetados no 1Doc**. Tentativas de corrigir o texto cortado via CSS (`flex-grow`, `flex: 1 1 0 !important`, `min-width: 0 !important`) falharam consistentemente porque o Bootstrap do 1Doc sobrescreve as regras e o rendering interno do browser não é controlável via CSS da página.

**Padrão correto: seletor de botões com classe `.active`**

```javascript
// Geração dos botões (substitui <select> + <option>)
const optionsHtml = OPCOES.map(nome =>
    `<button class="cred-opt-btn${nome === salvo ? ' active' : ''}" data-nome="${nome}">${nome}</button>`
).join('');

// HTML: usa <div> em vez de <select>
// <div class="cred-opts-group">${optionsHtml}</div>

// Event listener: clique alterna a classe .active
document.querySelectorAll('.cred-opt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.cred-opt-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        valorSalvo = btn.dataset.nome;
        localStorage.setItem('chave', valorSalvo);
    });
});
```

```css
.cred-opts-group { display: flex; gap: 5px; flex-wrap: wrap; justify-content: flex-end; }
.cred-opt-btn {
    padding: 5px 14px; border: 1px solid #ccc; border-radius: 4px;
    background: #f0f0f0; cursor: pointer; font-size: 13px; color: #333;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.cred-opt-btn:hover { background: #e0e0e0; border-color: #bbb; }
.cred-opt-btn.active { background: #2980b9; color: #fff; border-color: #2471a3; font-weight: bold; }
```

> A seção anterior "Campos `<select>` dentro de containers flex" está obsoleta. Este é o padrão vigente.

## 7. Arquitetura e Preferências de Código

Para facilitar a manutenção, todo script deve seguir as seguintes premissas arquiteturais:

1. **Isolamento Escopo:** Todo o código deve rodar dentro de uma IIFE (`(function() { 'use strict'; ... })();`) para não poluir o escopo global do 1Doc.
2. **Organização Modular:** Divida o script em blocos lógicos usando comentários de sessão:
    * `// 1. CONFIGURAÇÕES E ESTADOS`
    * `// 2. ESTILOS CSS (GM_addStyle)`
    * `// 3. CONSTRUÇÃO DA INTERFACE (DOM Injection)`
    * `// 4. LÓGICA CORE (Extração, Manipulação)`
    * `// 5. OBSERVAÇÃO E INICIALIZAÇÃO (MutationObserver, setInterval)`

3. **Gerenciamento de Estado (Local Storage com JSON):** Use `localStorage` para persistir preferências e listas do usuário. 
    * **Regra 1:** Sempre prefixe as chaves (ex: `1doc_assinatura_nomes`). 
    * **Regra 2:** Para listas ou objetos complexos, envolva a leitura num bloco `try/catch` utilizando `JSON.parse()`, garantindo que um dado corrompido no navegador não quebre o script.

4. **Tratamento de SPA (MutationObserver vs SetInterval):**
    * Use `MutationObserver` no `document.body` **apenas** para identificar a aparição de containers principais (ex: a injeção do seu próprio botão inicial).
    * Para verificar o **conteúdo dinâmico da página** (como o carregamento das caixas de despachos ou mudanças de URL), prefira um `setInterval` muito leve (ex: 400ms) avaliando o `length` dos elementos ou `location.href`. É muito mais seguro e consome menos memória do que observar mutações em árvores de DOM complexas como a do 1Doc.

5. **A abordagem Híbrida (UI + Framework):**
    * Sempre que o script precisar executar uma ação sistêmica nativa (ex: aplicar um marcador), tente simular o "caminho visual" (abrir dropdowns, mudar cores) para dar feedback ao usuário, mas **efetue a alteração de dados** via injeção de `<script>` usando as funções nativas e variáveis globais da página (ex: `$`, `jQuery`). Isso garante máxima resiliência, independentemente do tempo de renderização da UI.

6. **Foco e UX Orientada a Teclado:** 
    * Interfaces de triagem devem ser ágeis. Manipule ativamente o atributo `.disabled` dos botões de ação e use a função `.focus()` com pequenos atrasos (`setTimeout(..., 250)`) quando painéis deslizantes ou modais abrirem. O objetivo é permitir que o usuário conclua a ação final pressionando apenas a tecla `Enter`.