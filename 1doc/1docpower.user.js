// ==UserScript==
// @name         1Doc - Power
// @namespace    http://tampermonkey.net/
// @version      0.3.0
// @description  Suíte de ferramentas gerais para o 1Doc, configuráveis pelo menu Power na barra superior.
// @author       Raul Cabral
// @match        https://*.1doc.com.br/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=1doc.com.br
// @updateURL    https://raw.githubusercontent.com/raulfranca/scripts/main/1doc/1docpower.user.js
// @downloadURL  https://raw.githubusercontent.com/raulfranca/scripts/main/1doc/1docpower.user.js
// @grant        none
// @noframes
// ==/UserScript==

(function () {
    'use strict';

    // 1. CONFIGURAÇÃO
    const LS_CONFIG = '1docpower_config'; // { [id da ferramenta]: boolean }

    function lerConfig() {
        try {
            return JSON.parse(localStorage.getItem(LS_CONFIG)) || {};
        } catch (e) {
            return {};
        }
    }

    function estaAtiva(ferramenta) {
        return lerConfig()[ferramenta.id] ?? ferramenta.padrao;
    }

    function definirAtiva(ferramenta, ativa) {
        localStorage.setItem(LS_CONFIG, JSON.stringify({ ...lerConfig(), [ferramenta.id]: ativa }));
        if (ativa) ferramenta.aplicar();
        else ferramenta.desfazer();
    }

    // 2. FERRAMENTAS
    // Cada ferramenta: { id, rotulo, dica, padrao, aplicar(), desfazer() }.
    // aplicar() roda a cada mudança relevante do DOM, então precisa ser idempotente.

    // O 1Doc omite o checkbox das linhas não lidas, mas o arquivamento em lote nativo
    // só coleta os value dos checkboxes marcados e o servidor aceita ids não lidos.
    // Basta, portanto, recriar o checkbox nativo: o botão Arquivar faz o resto.
    const selecionarNaoLidos = {
        id: 'selecionar_nao_lidos',
        rotulo: 'Selecionar e arquivar sem abrir',
        dica: 'Exibe a caixa de seleção também nos documentos não lidos',
        padrao: true,

        aplicar() {
            document.querySelectorAll('#tab_entrada tr.nao_lido[id^="linha_"]').forEach(tr => {
                const celula = tr.querySelector('td.primeira_coluna');
                if (!celula || celula.querySelector('input')) return;

                const label = document.createElement('label');
                label.className = 'checkbox power-checkbox';
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.className = 'emissao_acao'; // classe que o 1Doc escuta para acender o botão Arquivar
                input.name = 'emissao_selecionada[]';
                input.value = tr.id.replace('linha_', '');
                input.dataset.caixa = 'entrada';
                label.appendChild(input);
                celula.replaceChildren(label);
            });
        },

        desfazer() {
            document.querySelectorAll('.power-checkbox').forEach(label => {
                const input = label.querySelector('input');
                // click() em vez de checked=false: o 1Doc recalcula o estado do botão Arquivar
                if (input.checked) input.click();
                label.replaceWith(' ');
            });
        },
    };

    // O 1Doc não tem ação de marcar como lido; a leitura é registrada pelo servidor ao gerar a
    // página do documento. HEAD dispara esse registro sem baixar os ~2 MB da página. Não trocar
    // por GET abortado: interrompe o servidor no meio e o documento fica como eu_nao_li.
    const marcarLido = {
        id: 'marcar_lido',
        rotulo: 'Botão de marcar como lido',
        dica: 'Marca como lidos os documentos selecionados, sem abrir',
        padrao: true,

        aplicar() {
            document.querySelectorAll('#tab_entrada #emissao_arquivar').forEach(arquivar => {
                if (arquivar.parentElement.querySelector('.power-marcar-lido')) return;
                const botao = document.createElement('a');
                botao.className = 'btn btn-small btn-primary power-marcar-lido';
                botao.title = 'Marcar selecionados como lidos';
                botao.innerHTML = ICONE_LIDO;
                botao.addEventListener('click', () => marcarSelecionadosComoLidos(botao));
                arquivar.after(botao);
            });
        },

        desfazer() {
            document.querySelectorAll('.power-marcar-lido').forEach(botao => botao.remove());
        },
    };

    const ICONE_LIDO = '<i class="icon icon-eye-open"></i>';

    async function marcarSelecionadosComoLidos(botao) {
        if (botao.classList.contains('disabled')) return;
        const selecionados = [...document.querySelectorAll('#tab_entrada .table input[type="checkbox"]:checked')];
        if (!selecionados.length) {
            window.bootbox.alert('Selecione algo para marcar como lido.');
            return;
        }

        botao.classList.add('disabled');
        let falhas = 0;
        // Um por vez: cada pedido custa ~2 s ao servidor
        for (const [i, input] of selecionados.entries()) {
            botao.textContent = `${i + 1}/${selecionados.length}`;
            const tr = input.closest('tr');
            if (tr.matches('.nao_lido, .eu_nao_li')) {
                if (!await registrarLeitura(tr)) {
                    falhas++;
                    continue; // segue selecionado, para nova tentativa
                }
                tr.classList.remove('nao_lido', 'eu_nao_li');
                input.closest('label')?.classList.remove('power-checkbox'); // lido tem checkbox nativo
            }
            if (input.checked) input.click(); // click(): o 1Doc recalcula o estado dos botões
        }
        botao.innerHTML = ICONE_LIDO;
        botao.classList.remove('disabled');
        if (falhas) {
            window.bootbox.alert(`Não foi possível marcar ${falhas} documento(s) como lido(s). Eles continuam selecionados.`);
        }
    }

    async function registrarLeitura(tr) {
        try {
            const url = tr.querySelector('td[data-href]').dataset.href;
            const resposta = await fetch(url, { method: 'HEAD' });
            return resposta.ok && !resposta.redirected; // sessão expirada redireciona para o login
        } catch (e) {
            return false;
        }
    }

    // Mantém visíveis, ao rolar, os controles nativos de selecionar todos/arquivar/marcar.
    // Flutua só um wrapper deles, e não a .barra: ela contém o modal de arquivar, que ficaria
    // preso no stacking context do elemento fixo, atrás do backdrop.
    const acoesFlutuantes = {
        id: 'acoes_flutuantes',
        rotulo: 'Manter ações visíveis ao rolar',
        dica: 'Selecionar todos, arquivar e marcar acompanham a rolagem da lista',
        padrao: true,

        aplicar() {
            document.querySelectorAll('.barra_p1 > .checkbox_barra + .grupo_acoes').forEach(grupo => {
                const caixa = document.createElement('div');
                caixa.className = 'power-acoes';
                const selecionarTodos = grupo.previousElementSibling;
                selecionarTodos.before(caixa);
                caixa.append(selecionarTodos, grupo);
            });

            // Em janelas estreitas a barra superior deixa de ser fixa e sai da tela
            const topo = document.getElementById('topo');
            const limite = topo ? Math.max(0, topo.getBoundingClientRect().bottom) : 0;
            document.querySelectorAll('.power-acoes').forEach(caixa => {
                const barra = caixa.closest('.barra');
                const flutuar = barra.offsetParent !== null && barra.getBoundingClientRect().top < limite;
                caixa.classList.toggle('power-flutuando', flutuar);
                caixa.style.top = flutuar ? `${limite + 6}px` : '';
            });
        },

        desfazer() {
            // O wrapper fica: sem .power-flutuando ele é display:contents, sem efeito no layout
            document.querySelectorAll('.power-flutuando').forEach(caixa => {
                caixa.classList.remove('power-flutuando');
                caixa.style.top = '';
            });
        },
    };

    ['scroll', 'resize'].forEach(evento => window.addEventListener(evento, () => {
        if (estaAtiva(acoesFlutuantes)) acoesFlutuantes.aplicar();
    }, { passive: true }));

    const FERRAMENTAS = [selecionarNaoLidos, marcarLido, acoesFlutuantes];

    // 3. MENU POWER NA BARRA SUPERIOR
    function injetarMenu() {
        if (document.getElementById('li_power')) return;
        const vizinho = document.getElementById('li_estrutura') || document.getElementById('li_listar');
        if (!vizinho) return;

        const li = document.createElement('li');
        li.id = 'li_power';
        li.className = 'dropdown';
        li.innerHTML =
            '<a href="#" class="lif dropdown-toggle" data-toggle="dropdown">' +
                '<i class="icon-bolt icon-white"></i> Power <b class="caret"></b>' +
            '</a>' +
            '<ul class="dropdown-menu"></ul>';

        const menu = li.querySelector('ul');
        // Sem isso o Bootstrap fecha o menu a cada clique numa opção
        menu.addEventListener('click', e => e.stopPropagation());

        FERRAMENTAS.forEach(ferramenta => {
            const item = document.createElement('li');
            const label = document.createElement('label');
            label.className = 'checkbox power-opcao';
            label.title = ferramenta.dica;
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = estaAtiva(ferramenta);
            input.addEventListener('change', () => definirAtiva(ferramenta, input.checked));
            label.append(input, ferramenta.rotulo);
            item.appendChild(label);
            menu.appendChild(item);
        });

        vizinho.insertAdjacentElement('afterend', li);
    }

    // 4. INICIALIZAÇÃO
    const estilo = document.createElement('style');
    estilo.textContent = `
        #li_power .power-opcao {
            margin: 0;
            padding: 4px 20px 4px 40px;
            white-space: nowrap;
            font-size: 12px;
            color: #fff; /* o dropdown nativo é escuro */
        }
        .power-marcar-lido { opacity: .25; } /* apagado sem seleção, como os botões nativos */
        #tab_entrada:has(.table input:checked) .power-marcar-lido,
        .power-marcar-lido.disabled { opacity: 1; }
        .power-acoes { display: contents; }
        .power-acoes.power-flutuando {
            display: block;
            position: fixed;
            z-index: 1000; /* acima da lista, abaixo da barra superior (1030) e dos modais */
            margin-left: -9px; /* compensa borda + padding: o checkbox segue alinhado à coluna */
            padding: 5px 8px;
            background: #fff;
            border: 1px solid #ccc;
            border-radius: 6px;
            box-shadow: 0 2px 10px rgba(0, 0, 0, .3);
        }
    `;
    document.head.appendChild(estilo);

    function atualizar() {
        injetarMenu();
        FERRAMENTAS.filter(estaAtiva).forEach(f => f.aplicar());
    }

    // As listagens são trocadas via AJAX (paginação, abas, após arquivar)
    let agendado = null;
    new MutationObserver(() => {
        if (agendado) return;
        agendado = setTimeout(() => {
            agendado = null;
            atualizar();
        }, 100);
    }).observe(document.body, { childList: true, subtree: true });

    atualizar();
})();
