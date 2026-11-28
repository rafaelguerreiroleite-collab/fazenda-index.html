// AS ABAS CONFEREM UMAS COM AS OUTRAS.
//
// Pedido do dono, depois da varredura das contas: "e também se todas as abas
// estão corretas".
//
// As baterias que já existem conferem cada aba POR DENTRO: o financeiro dos
// Bovinos soma o que tem, a Fazenda soma o que tem, o Rebanho conta o que tem.
// Cada uma pode estar certa sozinha e o conjunto estar errado — e aí o dono vê
// R$ 9.000 numa tela e R$ 8.400 na outra, sem nada que diga qual mente.
//
// Esta bateria confere o CONJUNTO, em cima de fazendas sorteadas, com as telas
// desenhadas de verdade e os números LIDOS DA TELA — não das funções:
//
//   1. PARTIÇÃO     todo animal está em exatamente uma aba: Rebanho, Vendidas
//                   ou Mortalidade. Nenhum em duas, nenhum em nenhuma.
//   2. SOMA         o total da Fazenda é a soma dos livros, nos três regimes e
//                   em todos os períodos, com as atividades criadas pelo dono
//                   entrando junto.
//   3. A PAGAR      a conta a pagar aparece no livro dela E no consolidado,
//                   pelo mesmo valor e pela mesma contagem.
//   4. ESTABILIDADE passar por outra aba não muda número nenhum. Número que
//                   muda porque alguém olhou para o lado é número em que
//                   ninguém pode confiar.
//   5. SEM QUEDA    toda aba desenha sem erro de JavaScript — na fazenda
//                   vazia, na de um registro só e na que tem registro
//                   estragado dentro.
import { servir, abrirApp, placar } from './apoio.mjs';

const QTD = Number(process.env.ABASCRUZADAS || 150);
const SEMENTE = Number(process.env.SEMENTE_ABAS || (Date.now() % 2147483647));

// Todas as telas que o aplicativo sabe desenhar, cada uma com o seu caminho.
const TELAS = [
  ['bovinos', 'rebanho'], ['bovinos', 'compras'], ['bovinos', 'vendidas'],
  ['bovinos', 'mortes'], ['bovinos', 'estoque'], ['bovinos', 'financeiro'],
  ['bovinos', 'custos'], ['aviarios', null], ['fazenda', null]
];

const APOIO = semente => `
  let _s = ${semente} >>> 0;
  const rnd = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = Math.imul(_s ^ (_s >>> 15), 1 | _s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ent = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const num = (lo, hi) => lo + rnd() * (hi - lo);
  const um = a => a[ent(0, a.length - 1)];
  const BASE = Date.UTC(2024, 0, 1);
  const dataDe = n => new Date(BASE + n * 86400000).toISOString().slice(0, 10);
  // Lê o dinheiro de um texto em português: "R$ 1.234,56" vira 1234.56.
  const dinheiro = txt => {
    const m = String(txt).match(/-?R\\$\\s*-?[\\d.]+,\\d{2}/g);
    if (!m) return null;
    return m.map(x => {
      const neg = x.indexOf('-') >= 0;
      const v = parseFloat(x.replace(/[^\\d,]/g, '').replace(',', '.'));
      return neg ? -v : v;
    });
  };
  const ver = (tab_, seg_) => { tab = tab_; if (seg_) seg = seg_; detailAnimal = null; detailItem = null; render(); };
  // Os cartões QUE ESTÃO NA TELA, por rótulo.
  //
  // A primeira versão lia '.view.active .stat-card', e isso pegava os cartões
  // de TODAS as abas de Bovinos: cada painel guarda o próprio HTML mesmo
  // escondido, então depois de passear pelas abas o leitor enxergava os
  // cartões de Vendidas, Mortalidade e Custos junto com os do Rebanho — e dois
  // rótulos "Peso médio" de telas diferentes, um sobrescrevendo o outro.
  //
  // A varredura acusou "Peso médio: 306 kg -> —" e por um instante pareceu
  // defeito do aplicativo. Era do conferidor. offsetParent nulo é o jeito do
  // navegador dizer "isto não está à vista", que é exatamente a pergunta.
  const cartoes = () => {
    const fora = {};
    [].slice.call(document.querySelectorAll('.stat-card'))
      .filter(c => c.offsetParent !== null)
      .forEach(c => {
        const r = c.querySelector('.stat-label'), v = c.querySelector('.stat-value');
        if (r && v) fora[r.textContent.trim()] = v.textContent.trim();
      });
    return fora;
  };
`;

// Monta uma fazenda sorteada: animais em todos os estados, lançamentos em
// todos os livros, atividades criadas pelo dono, contas a prazo e pagas.
const MONTAR = `
  const CATS = Object.keys(CLASSIF);
  const nAt = ent(0, 3);
  atividades = [];
  extraT = {};
  for (let k = 0; k < nAt; k++) atividades.push({ id: 'at' + k, nome: 'Atividade ' + k });
  recomputarLivros();
  animals = []; weighings = []; items = []; moves = [];
  bovT = []; avT = []; gerT = [];
  const nA = ent(0, 25);
  for (let i = 0; i < nA; i++) {
    const a = { id: 'a' + i, ident: 'BR' + (1000 + i), cat: um(['Novilha', 'Boi', 'Bezerro']) };
    const sorte = rnd();
    // Vendido, morto, ou no rebanho — e nunca os dois primeiros ao mesmo tempo,
    // que é o caso que faria a partição deixar de valer por culpa do dado.
    if (sorte < 0.2) { a.sold = true; a.soldDate = dataDe(ent(0, 600));
      a.soldPrice = Math.round(num(1000, 9000) * 100) / 100; a.soldWeight = num(200, 600); }
    else if (sorte < 0.32) { a.dead = true; a.deadDate = dataDe(ent(0, 600)); }
    animals.push(a);
    if (rnd() < 0.8) weighings.push({ id: 'w' + i, animalId: a.id,
      date: dataDe(ent(0, 600)), weight: num(80, 700) });
  }
  const livros = LIVROS.slice();
  const nL = ent(0, 40);
  for (let i = 0; i < nL; i++) {
    const livro = um(livros);
    const t = { id: 'tr' + i, date: dataDe(ent(0, 600)),
      type: rnd() < 0.45 ? 'entrada' : 'saida',
      amount: Math.round(num(10, 20000) * 100) / 100,
      category: um(CATS) };
    // Um terço a prazo: metade dessas já paga.
    if (rnd() < 0.33) {
      t.venc = dataDe(ent(0, 700));
      t.pago = rnd() < 0.5;
      if (t.pago) t.pagoEm = dataDe(ent(0, 700));
    }
    arrLivro(livro).push(t);
  }
  const nI = ent(0, 6);
  for (let i = 0; i < nI; i++) {
    items.push({ id: 'i' + i, name: 'Item ' + i, unit: 'kg' });
    const nM = ent(0, 6);
    for (let k = 0; k < nM; k++) moves.push({ id: 'm' + i + '_' + k, itemId: 'i' + i,
      date: dataDe(ent(0, 600)), type: rnd() < 0.6 ? 'entrada' : 'saida',
      qty: Math.round(num(1, 200) * 100) / 100,
      unitCost: rnd() < 0.7 ? Math.round(num(1, 200) * 100) / 100 : undefined });
  }
  settings.yield = num(40, 60);
  custoParams = Object.assign({}, custoParams, { precoArroba: num(200, 500) });
`;

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url, { fuso: 'America/Sao_Paulo' });
  await pagina.setViewportSize({ width: 390, height: 900 });
  const t = placar(`As abas conferem umas com as outras (${QTD} fazendas · semente ${SEMENTE})`);
  pagina.on('dialog', d => d.accept());

  // ======================================================================
  // 1. PARTIÇÃO: todo animal em exatamente uma aba
  //
  // Rebanho, Vendidas e Mortalidade são três leituras do mesmo cadastro. Um
  // animal que aparece em duas infla a fazenda; um que não aparece em nenhuma
  // some do patrimônio sem deixar rastro.
  // ======================================================================
  t.secao('1. todo animal está em exatamente uma aba');
  const particao = await pagina.evaluate(`(function () {
    ${APOIO(SEMENTE)}
    let erros = 0; const ex = [];
    for (let caso = 0; caso < ${QTD}; caso++) {
      ${MONTAR}
      ver('bovinos', 'rebanho');
      const noReb = document.querySelectorAll('#animal-list [data-animal]').length;
      ver('bovinos', 'vendidas');
      const vend = document.querySelectorAll('#vendidas-list [data-animal-edit]').length;
      ver('bovinos', 'mortes');
      const mortos = document.querySelectorAll('#mortes-list [data-animal-edit]').length;
      const vivos = animals.filter(noRebanho).length;
      const vendidosDado = animals.filter(a => a.sold && !a.dead).length;
      const mortosDado = animals.filter(a => a.dead).length;
      // SOMA: as três listas cobrem o cadastro inteiro, sem sobra e sem falta.
      if (vivos + vendidosDado + mortosDado !== animals.length) {
        erros++; if (ex.length < 4) ex.push('partição do dado: ' + vivos + '+' + vendidosDado + '+' + mortosDado + ' vs ' + animals.length);
      }
      if (noReb !== vivos) { erros++; if (ex.length < 4) ex.push('rebanho na tela ' + noReb + ' vs ' + vivos); }
      if (vend !== vendidosDado) { erros++; if (ex.length < 4) ex.push('vendidas na tela ' + vend + ' vs ' + vendidosDado); }
      if (mortos !== mortosDado) { erros++; if (ex.length < 4) ex.push('mortes na tela ' + mortos + ' vs ' + mortosDado); }
    }
    return { erros, ex };
  })()`);
  t.conferir(`as três listas cobrem o cadastro inteiro, sem sobra nem falta — ${QTD} fazendas`,
    particao.erros === 0, particao.ex.join(' | '));

  // ======================================================================
  // 2. SOMA: a Fazenda é a soma dos livros
  //
  // A aba Fazenda existe para responder "quanto a fazenda inteira fez". Se ela
  // não for exatamente a soma do que cada livro mostra, uma das telas está
  // mentindo — e o dono só descobre somando na mão, que é o que ele não deveria
  // precisar fazer.
  // ======================================================================
  t.secao('2. o saldo da Fazenda é a soma dos livros, nos três regimes');
  const soma = await pagina.evaluate(`(function () {
    ${APOIO(SEMENTE + 101)}
    let erros = 0; const ex = [];
    const REGIMES = ['competencia', 'caixa', 'vencimento'];
    for (let caso = 0; caso < ${QTD}; caso++) {
      ${MONTAR}
      for (const reg of REGIMES) {
        LS.s('fjs-regime', reg);
        ver('fazenda', null);
        // Período "tudo", para a comparação não depender de corte de data. A
        // opção só existe depois que a tela desenhou, então é aqui.
        $('fz-period').value = 'all';
        $('fz-regime').value = reg;
        render();
        // O que DEVE estar somado: todo lançamento que o regime enxerga. Quem
        // decide isso é dataDoRegime — devolver null é o jeito de o aplicativo
        // dizer "este não passou pelo caixa ainda".
        let somaLivros = 0;
        for (const livro of LIVROS) {
          arrLivro(livro).forEach(x => {
            if (!Number.isFinite(x.amount)) return;
            if (dataDoRegime(x, reg) == null) return;
            somaLivros += x.type === 'entrada' ? x.amount : -x.amount;
          });
        }
        const texto = $('fz-balance').textContent;
        const lidos = dinheiro(texto);
        if (!lidos || !lidos.length) {
          // Fazenda sem nenhum lançamento no período não mostra saldo: aceito,
          // desde que realmente não haja nada.
          if (Math.abs(somaLivros) > 0.005) {
            erros++; if (ex.length < 4) ex.push(reg + ': tela sem saldo mas livros somam ' + somaLivros.toFixed(2));
          }
          continue;
        }
        // O saldo é o primeiro número do cartão de saldo.
        const naTela = lidos[0];
        if (Math.abs(naTela - somaLivros) > 0.02) {
          erros++;
          if (ex.length < 4) ex.push(reg + ': Fazenda ' + naTela.toFixed(2) + ' vs livros ' + somaLivros.toFixed(2));
        }
      }
    }
    return { erros, ex };
  })()`);
  t.conferir(`o saldo da Fazenda bate com a soma dos livros — ${QTD} fazendas × 3 regimes`,
    soma.erros === 0, soma.ex.join(' | '));

  // ======================================================================
  // 3. A PAGAR: o mesmo compromisso nas duas telas
  //
  // A conta a prazo aparece no livro dela e no consolidado. Os dois têm de
  // falar do mesmo dinheiro e da mesma quantidade de contas.
  // ======================================================================
  t.secao('3. a conta a pagar aparece igual no livro e no consolidado');
  const apagar = await pagina.evaluate(`(function () {
    ${APOIO(SEMENTE + 202)}
    let erros = 0; const ex = [];
    for (let caso = 0; caso < ${QTD}; caso++) {
      ${MONTAR}
      // Toda conta a prazo em aberto, de todos os livros.
      let total = 0, contas = 0;
      for (const livro of LIVROS) {
        arrLivro(livro).forEach(x => {
          if (x.venc && !x.pago && x.type === 'saida') { total += x.amount; contas++; }
        });
      }
      ver('fazenda', null);
      // CADA NÚMERO DO SEU PRÓPRIO ELEMENTO.
      //
      // Lendo o textContent do bloco inteiro, "R$ 1.234,56" e "1 conta(s)"
      // vinham colados — "R$ 1.234,561 conta(s)" — e a contagem saía 561. O
      // conferidor acusaria o aplicativo por um defeito que não existe, que é
      // o pior tipo de alarme: o que faz parar de olhar para os de verdade.
      const bloco = $('fz-apagar');
      const elNum = bloco.querySelector('.dc-num');
      const elSub = bloco.querySelector('.dc-sub');
      const lidos = elNum ? dinheiro(elNum.textContent) : null;
      if (contas === 0) {
        if (lidos && lidos.length && Math.abs(lidos[0]) > 0.005) {
          erros++; if (ex.length < 4) ex.push('sem conta a pagar, mas a tela mostra ' + lidos[0]);
        }
        continue;
      }
      if (!lidos || !lidos.length) {
        erros++; if (ex.length < 4) ex.push(contas + ' conta(s) a pagar e a tela não mostra nada');
        continue;
      }
      if (Math.abs(lidos[0] - total) > 0.02) {
        erros++; if (ex.length < 4) ex.push('a pagar: tela ' + lidos[0].toFixed(2) + ' vs dado ' + total.toFixed(2));
      }
      // A contagem de contas também é declarada, e tem de bater. Ancorada no
      // começo da linha de apoio, para não casar com os dígitos de um valor.
      const m = elSub ? /^(\\d+) conta/.exec(elSub.textContent.trim()) : null;
      if (!m) {
        erros++;
        if (ex.length < 4) ex.push('a tela não declara quantas contas: ' + (elSub ? elSub.textContent.slice(0, 60) : 'sem linha de apoio'));
      } else if (Number(m[1]) !== contas) {
        erros++; if (ex.length < 4) ex.push('contagem: tela ' + m[1] + ' vs dado ' + contas);
      }
    }
    return { erros, ex };
  })()`);
  t.conferir(`"A pagar" do consolidado bate com as contas em aberto de todos os livros — ${QTD} fazendas`,
    apagar.erros === 0, apagar.ex.join(' | '));

  // ======================================================================
  // 4. ESTABILIDADE: passar por outra aba não muda número nenhum
  //
  // Toda tela desenha a partir dos mesmos dados. Se visitar o Estoque mexer no
  // número do Rebanho, há estado escondido em algum lugar — e estado escondido
  // é como um número passa a depender do caminho que a pessoa fez até ele.
  // ======================================================================
  t.secao('4. passear pelas abas não muda nenhum número');
  const estavel = await pagina.evaluate(`(function () {
    ${APOIO(SEMENTE + 303)}
    const TELAS = ${JSON.stringify(TELAS)};
    let erros = 0; const ex = [];
    for (let caso = 0; caso < ${QTD}; caso++) {
      ${MONTAR}
      for (const [ab, sg] of TELAS) {
        ver(ab, sg);
        const antes = JSON.stringify(cartoes());
        // Dá a volta inteira por todas as outras telas...
        for (const [ab2, sg2] of TELAS) ver(ab2, sg2);
        // ...e volta.
        ver(ab, sg);
        const depois = JSON.stringify(cartoes());
        if (antes !== depois) {
          erros++;
          if (ex.length < 3) ex.push(ab + '/' + sg + ': ' + antes.slice(0, 120) + ' -> ' + depois.slice(0, 120));
        }
      }
    }
    return { erros, ex };
  })()`);
  t.conferir(`os cartões de cada tela são os mesmos depois da volta inteira — ${QTD} fazendas × ${TELAS.length} telas`,
    estavel.erros === 0, estavel.ex.join(' | '));

  // Desenhar a MESMA tela duas vezes seguidas também não pode mudar nada:
  // pega acumulador que soma em cima de si mesmo a cada render.
  const duasVezes = await pagina.evaluate(`(function () {
    ${APOIO(SEMENTE + 404)}
    const TELAS = ${JSON.stringify(TELAS)};
    let erros = 0; const ex = [];
    for (let caso = 0; caso < ${QTD}; caso++) {
      ${MONTAR}
      for (const [ab, sg] of TELAS) {
        ver(ab, sg);
        const a = JSON.stringify(cartoes());
        render(); render(); render();
        const b = JSON.stringify(cartoes());
        if (a !== b) { erros++; if (ex.length < 3) ex.push(ab + '/' + sg + ': ' + a.slice(0, 100) + ' -> ' + b.slice(0, 100)); }
      }
    }
    return { erros, ex };
  })()`);
  t.conferir('desenhar a mesma tela quatro vezes dá sempre o mesmo número',
    duasVezes.erros === 0, duasVezes.ex.join(' | '));

  // ======================================================================
  // 5. SEM QUEDA: toda aba desenha, inclusive com dado estragado
  //
  // Tela que não desenha é pior do que tela com número errado: o dono fica sem
  // o aplicativo e sem saber por quê. Um registro ruim já derrubou a aba do
  // rebanho inteira uma vez, por causa de um brinco faltando.
  // ======================================================================
  t.secao('5. nenhuma aba cai, nem na fazenda vazia nem com registro estragado');
  const quedas = await pagina.evaluate(`(function () {
    ${APOIO(SEMENTE + 505)}
    const TELAS = ${JSON.stringify(TELAS)};
    const problemas = [];
    const tentar = (nome, montar) => {
      for (const [ab, sg] of TELAS) {
        try {
          montar();
          ver(ab, sg);
          // A tela tem de ter desenhado ALGUMA coisa.
          const ativa = document.querySelector('.view.active');
          if (!ativa || !ativa.textContent.trim()) problemas.push(nome + ' ' + ab + '/' + sg + ': tela vazia');
        } catch (e) { problemas.push(nome + ' ' + ab + '/' + sg + ': ' + (e && e.message)); }
      }
    };
    tentar('vazia', () => {
      animals = []; weighings = []; items = []; moves = [];
      bovT = []; avT = []; gerT = []; atividades = []; extraT = {}; recomputarLivros();
    });
    tentar('um registro só', () => {
      animals = [{ id: 'u1', ident: 'BR1' }]; weighings = [];
      items = []; moves = []; bovT = [{ id: 't1', date: '2026-01-01', type: 'saida', amount: 10, category: 'Sal mineral/suplemento' }];
      avT = []; gerT = []; atividades = []; extraT = {}; recomputarLivros();
    });
    tentar('estragada', () => {
      animals = [{ id: 'x1' }, { id: 'x2', ident: null }, { id: 'x3', ident: 'BR9', sold: true, soldPrice: null },
                 { id: 'x4', ident: 'BR8', dead: true }, null].filter(Boolean);
      weighings = [{ id: 'w', animalId: 'x1', date: 'data-ruim', weight: 'abc' },
                   { id: 'w2', animalId: 'nao-existe', date: '2026-02-01', weight: 300 }];
      items = [{ id: 'i1' }];
      moves = [{ id: 'm1', itemId: 'i1', qty: null, type: 'entrada' },
               { id: 'm2', itemId: 'sumiu', qty: 5, type: 'saida', date: '2026-01-01' }];
      bovT = [{ id: 'b1', amount: null, type: 'saida', date: '2026-01-01', category: 'Sal mineral/suplemento' },
              { id: 'b2', amount: 50, type: 'entrada', date: null, category: null },
              { id: 'b3', amount: 'muito', type: 'saida', date: '2026-01-01', category: 'Lenha', venc: 'nunca' }];
      avT = []; gerT = []; atividades = [{ id: 'at9', nome: null }]; extraT = { at9: [{ id: 'e1', amount: 7, type: 'entrada', date: '2026-03-01', category: 'Outros' }] };
      recomputarLivros();
    });
    return problemas;
  })()`);
  t.conferir('as nove telas desenham nos três cenários difíceis',
    quedas.length === 0, quedas.slice(0, 4).join(' | '));

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.slice(0, 3).join(' | '));
  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
