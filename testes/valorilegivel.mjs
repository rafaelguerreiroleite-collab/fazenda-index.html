// O MESMO DINHEIRO ESCRITO DE OUTRO JEITO NÃO PODE MUDAR NÚMERO NENHUM.
//
// Esta bateria não refaz a fórmula do saldo. Ela monta a MESMA fazenda duas
// vezes — uma com os valores guardados como número, outra com parte deles
// guardada como TEXTO ("6000", "6.000,00", "6,000.00") — e exige que toda tela
// mostre exatamente o mesmo número nas duas. Conferidor que reimplementa a
// fórmula concorda com o código quando a regra está errada; este não tem como,
// porque não sabe qual é a fórmula: ele só sabe que a resposta tem de ser a
// mesma.
//
// O DEFEITO QUE ELA EXISTE PARA PEGAR, medido no aplicativo rodando antes do
// conserto. Quatro lançamentos — R$ 6.000 e R$ 4.000 de entrada, R$ 1.500 e
// R$ 500 de saída a vencer — com o valor do primeiro de cada par como texto:
//
//   Financeiro  SALDO DO PERÍODO  R$ 58.503.500,00
//               ENTRADAS R$ —            SAÍDAS R$ —
//   Fazenda     SALDO DO PERÍODO  R$ 58.503.500,00
//   Fazenda     A pagar  R$ —  ·  "2 conta(s) · 2 vencida(s) · R$ 0,00"
//   Fazenda     Por natureza  "Receita 60.004.000 · Custeio 1.500.500"
//   Conferir valores  nenhum achado
//
// A verdade era entradas R$ 10.000, saídas R$ 2.000, saldo R$ 8.000: o saldo
// errou por um fator de 7.300, para MAIS. A causa é o `+` do JavaScript, que
// com texto CONCATENA — e o `-` do saldo converte a concatenação de volta num
// número gigante, enquanto o fmtRS recusa o texto e mostra "—". Por isso o
// TODO mentia e cada PARTE se calava: nenhum número contradizia o outro em voz
// alta, e não havia nada na tela por onde o dono desconfiasse.
//
// Segundo defeito, achado por esta mesma varredura e também medido: no cartão
// "A pagar · fazenda inteira" da aba Fazenda, a linha "N vencida(s) · R$ X"
// lia o valor do EMBRULHO {t, livro, book} em vez do lançamento, e por isso
// dizia R$ 0,00 SEMPRE — ao lado do total certo, no mesmo cartão.
import { servir, abrirApp, placar } from './apoio.mjs';

const QTD = Number(process.env.ILEGIVEL || 400);
const SEMENTE = Number(process.env.SEMENTE_ILEGIVEL || (Date.now() % 2147483647));

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url);
  const t = placar(`Valor escrito como texto não muda número nenhum (${QTD.toLocaleString('pt-BR')} fazendas · semente ${SEMENTE})`);

  // ---------------------------------------------------------------------
  // 1. O CASO MEDIDO, exatamente como foi medido
  // ---------------------------------------------------------------------
  t.secao('o caso medido: R$ 6.000 e R$ 1.500 guardados como texto');

  const caso = await pagina.evaluate(`(function () {
    const txt = id => { const e = document.getElementById(id); return e ? e.innerText.replace(/\\n+/g, ' | ') : ''; };
    animals = []; weighings = []; bovT = []; avT = []; gerT = [];
    items = []; moves = []; rebmov = []; extraT = {}; atividades = [];
    bovT = [
      { id: 'a1', date: '2026-10-01', type: 'entrada', amount: '6000', category: 'Venda de gado' },
      { id: 'a2', date: '2026-10-02', type: 'entrada', amount: 4000, category: 'Venda de gado' },
      { id: 'a3', date: '2026-10-03', type: 'saida', amount: '1500', category: 'Ração', venc: '2026-11-10', pago: false },
      { id: 'a4', date: '2026-10-04', type: 'saida', amount: 500, category: 'Ração', venc: '2026-11-11', pago: false }
    ];
    recomputarLivros && recomputarLivros();
    tab = 'bovinos'; seg = 'financeiro'; render();
    document.getElementById('bfin-period').value = 'all'; render();
    document.querySelectorAll('details[data-dobra]').forEach(d => { d.open = true; });
    const out = { fin: txt('bfin-balance'), lista: txt('bfin-list'), cats: txt('bfin-cats') };
    tab = 'fazenda'; render();
    const pf = document.getElementById('fz-period'); if (pf) { pf.value = 'all'; render(); }
    document.querySelectorAll('details[data-dobra]').forEach(d => { d.open = true; });
    out.fzBal = txt('fz-balance');
    out.fzApagar = txt('fz-apagar');
    out.fzClasses = txt('fz-classes');
    out.fzCats = txt('fz-cats');
    const R = resumoFazenda('all', 'competencia', '', null);
    out.R = { receitas: R.receitas, custos: R.custos, saldo: R.saldo,
      aPagar: R.aPagarTotal, semValor: R.semValor,
      tipoReceitas: typeof R.receitas, tipoSaldo: typeof R.saldo };
    return out;
  })()`);

  const reais = s2 => {
    const m = String(s2).match(/R\$[\s\u00a0]*(-?[\d.]+,\d\d)/g) || [];
    return m.map(x => Number(x.replace(/R\$[\s\u00a0]*/, '').replace(/\./g, '').replace(',', '.')));
  };
  t.conferir('as somas saem como NÚMERO, e não como texto concatenado',
    caso.R.tipoReceitas === 'number' && caso.R.tipoSaldo === 'number',
    `receitas ${caso.R.tipoReceitas} · saldo ${caso.R.tipoSaldo}`);
  t.conferir('entradas R$ 10.000,00 — o texto "6000" entrou na conta',
    caso.R.receitas === 10000, String(caso.R.receitas));
  t.conferir('saídas R$ 2.000,00 — o texto "1500" entrou na conta',
    caso.R.custos === 2000, String(caso.R.custos));
  t.conferir('saldo R$ 8.000,00, e não R$ 58.503.500,00',
    caso.R.saldo === 8000, String(caso.R.saldo));
  t.conferir('A pagar R$ 2.000,00', caso.R.aPagar === 2000, String(caso.R.aPagar));
  t.conferir('nenhum lançamento fica de fora: texto que é número foi recuperado',
    caso.R.semValor === 0, String(caso.R.semValor));

  // A PROPRIEDADE, e não a fórmula: o saldo que a tela declara tem de sair das
  // entradas e saídas que ela mostra logo abaixo dele.
  const fin = reais(caso.fin);
  t.conferir('Financeiro: o saldo declarado é entradas menos saídas, na própria tela',
    fin.length === 3 && Math.abs(fin[0] - (fin[1] - fin[2])) < 0.005,
    caso.fin);
  const linhas = reais(caso.lista);
  t.conferir('e as linhas da lista somam o mesmo que as entradas e saídas',
    linhas.length === 4 && Math.abs(linhas.reduce((a, b) => a + b, 0) - (fin[1] + fin[2])) < 0.005,
    `linhas ${linhas.join(' + ')} · entradas+saídas ${fin[1] + fin[2]}`);
  const fz = reais(caso.fzBal);
  t.conferir('Fazenda mostra o mesmo saldo que o Financeiro',
    fz.length === 3 && fz[0] === fin[0], caso.fzBal);
  t.conferir('nenhuma tela de dinheiro mostra "R$ —" quando o valor é legível',
    !/R\$[\s\u00a0]*—/.test(caso.fin + caso.fzBal + caso.lista),
    caso.fin + ' // ' + caso.fzBal);

  // O segundo defeito: "N vencida(s) · R$ 0,00" ao lado do total certo.
  const ap = reais(caso.fzApagar);
  t.conferir('A pagar da Fazenda: o total das vencidas não é R$ 0,00',
    /vencida/.test(caso.fzApagar) && ap.length >= 2 && ap[1] > 0, caso.fzApagar);
  t.conferir('e, com as duas contas vencidas, ele é o total inteiro',
    ap.length >= 2 && Math.abs(ap[1] - ap[0]) < 0.005, caso.fzApagar);
  // "Por natureza" diz o resumo no cabeçalho ("Receita 10.000 · Custeio 2.000")
  // e o valor inteiro no corpo. Os dois têm de contar a mesma coisa, e o par
  // tem de reproduzir as entradas e as saídas do cartão lá de cima — foi aqui
  // que o defeito aparecia como "Receita 60.004.000 · Custeio 1.500.500".
  const nat = reais(caso.fzClasses);
  t.conferir('Por natureza: Receita é o total de entradas e Custeio o de saídas',
    nat.length >= 2 && Math.abs(nat[0] - fin[1]) < 0.005 && Math.abs(nat[1] - fin[2]) < 0.005,
    caso.fzClasses);
  t.conferir('e o resumo do cabeçalho repete os mesmos números do corpo',
    /Receita 10\.000 · Custeio 2\.000/.test(caso.fzClasses), caso.fzClasses);

  // ---------------------------------------------------------------------
  // 2. VALOR QUE NÃO É NÚMERO NENHUM: fora da conta, mas DECLARADO
  // ---------------------------------------------------------------------
  t.secao('valor que não vira número: fica fora da soma e a tela diz isso');

  const ruim = await pagina.evaluate(`(function () {
    const txt = id => { const e = document.getElementById(id); return e ? e.innerText.replace(/\\n+/g, ' | ') : ''; };
    animals = []; weighings = []; bovT = []; avT = []; gerT = [];
    items = []; moves = []; rebmov = []; extraT = {}; atividades = [];
    bovT = [
      { id: 'r1', date: '2026-10-01', type: 'entrada', amount: 'nove mil', category: 'Venda de gado' },
      { id: 'r2', date: '2026-10-02', type: 'entrada', amount: 4000, category: 'Venda de gado' },
      { id: 'r3', date: '2026-10-03', type: 'saida', amount: null, category: 'Ração' }
    ];
    recomputarLivros && recomputarLivros();
    tab = 'bovinos'; seg = 'financeiro'; render();
    document.getElementById('bfin-period').value = 'all'; render();
    const out = { fin: txt('bfin-balance'), lista: txt('bfin-list') };
    tab = 'fazenda'; render();
    const pf = document.getElementById('fz-period'); if (pf) { pf.value = 'all'; render(); }
    out.fzBal = txt('fz-balance');
    const R = resumoFazenda('all', 'competencia', '', null);
    out.R = { receitas: R.receitas, custos: R.custos, saldo: R.saldo, semValor: R.semValor,
      finito: Number.isFinite(R.receitas) && Number.isFinite(R.custos) && Number.isFinite(R.saldo) };
    return out;
  })()`);

  t.conferir('as somas continuam sendo números finitos',
    ruim.R.finito, JSON.stringify(ruim.R));
  t.conferir('o ilegível fica FORA do total: entradas R$ 4.000,00',
    ruim.R.receitas === 4000 && ruim.R.custos === 0, `${ruim.R.receitas} / ${ruim.R.custos}`);
  t.conferir('e o aplicativo conta quantos ficaram de fora',
    ruim.R.semValor === 2, String(ruim.R.semValor));
  t.conferir('o Financeiro DECLARA os ilegíveis em vez de somar calado',
    /valor ilegível/.test(ruim.fin) && /2 lançamentos/.test(ruim.fin), ruim.fin);
  t.conferir('a Fazenda também declara',
    /valor ilegível/.test(ruim.fzBal), ruim.fzBal);
  // Zero é uma afirmação: a linha do lançamento ilegível não pode dizer
  // "R$ 0,00", porque isso afirma que o lançamento não vale nada.
  t.conferir('a linha do ilegível mostra "—", nunca "R$ 0,00"',
    (ruim.lista.match(/R\$[\s\u00a0]*—/g) || []).length === 2
    && !/R\$[\s\u00a0]*0,00/.test(ruim.lista), ruim.lista);

  // ---------------------------------------------------------------------
  // 3. A VARREDURA: a mesma fazenda, escrita de dois jeitos
  // ---------------------------------------------------------------------
  t.secao(`${QTD.toLocaleString('pt-BR')} fazendas: número contra texto, tela por tela`);

  const sweep = await pagina.evaluate(`(function () {
    const QTD = ${QTD};
    let seed = ${SEMENTE} >>> 0;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const CATS = ['Venda de gado', 'Ração', 'Medicamentos', 'Insumos', 'Frete', 'Energia'];
    // As quatro grafias que um backup de outra origem produz para o MESMO
    // dinheiro. parseNum já é a casa única de "texto vira dinheiro" e sabe
    // ler as quatro; a varredura cobra que o resultado seja igual ao número.
    const comoTexto = v => {
      const f = v.toFixed(2);
      const q = ri(0, 3);
      if (q === 0) return f;                                             // "6000.00"
      if (q === 1) return f.replace('.', ',');                           // "6000,00"
      if (q === 2) return Number(f).toLocaleString('pt-BR',
        { minimumFractionDigits: 2 });                                   // "6.000,00"
      return Number(f).toLocaleString('en-US',
        { minimumFractionDigits: 2 });                                   // "6,000.00"
    };
    const medir = () => {
      const txt = id => { const e = document.getElementById(id); return e ? e.innerText.replace(/\\n+/g, ' | ') : ''; };
      tab = 'bovinos'; seg = 'financeiro'; render();
      document.getElementById('bfin-period').value = 'all'; render();
      const fin = txt('bfin-balance');
      tab = 'fazenda'; render();
      const pf = document.getElementById('fz-period'); if (pf) { pf.value = 'all'; render(); }
      document.querySelectorAll('details[data-dobra]').forEach(d => { d.open = true; });
      const R = resumoFazenda('all', 'competencia', '', null);
      return { fin, fzBal: txt('fz-balance'), fzApagar: txt('fz-apagar'),
        fzCats: txt('fz-cats'), fzClasses: txt('fz-classes'),
        receitas: R.receitas, custos: R.custos, saldo: R.saldo,
        aPagar: R.aPagarTotal, aReceber: R.aReceberTotal, n: R.n,
        semValor: R.semValor,
        cats: (R.categorias || []).map(c => c.nome + '=' + c.total).join(' · '),
        classes: JSON.stringify(R.classes) };
    };
    const falhas = [];
    for (let f = 0; f < QTD && falhas.length < 6; f++) {
      const base = [];
      const quantos = ri(1, 9);
      for (let i = 0; i < quantos; i++) {
        const prazo = rnd() < 0.4;
        const v = Math.round(rnd() * 900000) / 100 + 1;
        base.push({ id: 'l' + f + '_' + i,
          date: '2026-' + String(ri(1, 12)).padStart(2, '0') + '-' + String(ri(1, 28)).padStart(2, '0'),
          type: rnd() < 0.45 ? 'entrada' : 'saida',
          amount: v, category: CATS[ri(0, CATS.length - 1)],
          venc: prazo ? '2026-' + String(ri(1, 12)).padStart(2, '0') + '-' + String(ri(1, 28)).padStart(2, '0') : null,
          pago: prazo ? rnd() < 0.3 : false });
      }
      const pondo = l => {
        animals = []; weighings = []; avT = []; gerT = [];
        items = []; moves = []; rebmov = []; extraT = {}; atividades = [];
        bovT = l.map(x => Object.assign({}, x));
        recomputarLivros && recomputarLivros();
      };
      // Primeiro com tudo número.
      pondo(base);
      const A = medir();
      // Depois com uma parte escrita como texto — o MESMO dinheiro.
      const quais = base.map(() => rnd() < 0.5);
      if (!quais.some(Boolean)) quais[ri(0, quais.length - 1)] = true;
      pondo(base.map((x, i) => quais[i] ? Object.assign({}, x, { amount: comoTexto(x.amount) }) : x));
      const B = medir();

      const difs = [];
      for (const k of Object.keys(A)) {
        const a = A[k], b = B[k];
        if (typeof a === 'number' ? Math.abs(a - b) > 0.005 : a !== b) difs.push(k);
      }
      if (difs.length) falhas.push({ f, difs, A, B, quais });
    }
    return falhas;
  })()`);

  t.conferir('escrever o valor como texto não muda NENHUM número de NENHUMA tela',
    sweep.length === 0,
    sweep.length === 0 ? `${QTD} fazendas conferidas`
      : sweep.slice(0, 2).map(x => `fazenda ${x.f} difere em [${x.difs.join(', ')}]`
        + ` · número: saldo ${x.A.saldo} / a pagar ${x.A.aPagar} / "${x.A.fin}"`
        + ` · texto: saldo ${x.B.saldo} / a pagar ${x.B.aPagar} / "${x.B.fin}"`).join(' ||| '));

  // ---------------------------------------------------------------------
  // 4. O ARQUIVO DO CONTADOR CONTA A MESMA HISTÓRIA
  // ---------------------------------------------------------------------
  t.secao('o arquivo do contador fecha com a tela');

  const papel = await pagina.evaluate(`(function () {
    animals = []; weighings = []; bovT = []; avT = []; gerT = [];
    items = []; moves = []; rebmov = []; extraT = {}; atividades = [];
    bovT = [
      { id: 'p1', date: '2026-10-01', type: 'entrada', amount: '6000', category: 'Venda de gado' },
      { id: 'p2', date: '2026-10-02', type: 'entrada', amount: 4000, category: 'Venda de gado' },
      { id: 'p3', date: '2026-10-03', type: 'saida', amount: '1500', category: 'Ração' },
      { id: 'p4', date: '2026-10-04', type: 'saida', amount: 500, category: 'Ração' }
    ];
    recomputarLivros && recomputarLivros();
    const R = resumoFazenda('all', 'competencia', '', null);
    const linhas = [];
    const guarda = window.download;
    window.download = (nome, conteudo) => { linhas.push([nome, String(conteudo)]); };
    try {
      const b = document.getElementById('menu-exp-bfin');
      if (b) b.click();
    } finally { window.download = guarda; }
    return { saldoTela: R.saldo, arquivos: linhas };
  })()`);

  const contabil = (papel.arquivos || []).find(x => /\.csv$/i.test(x[0]));
  t.conferir('o arquivo do contador foi gerado', !!contabil,
    (papel.arquivos || []).map(x => x[0]).join(' · ') || 'nenhum');
  if (contabil) {
    // A propriedade: a última linha de saldo acumulado do arquivo tem de ser o
    // saldo que a tela mostra. Caminhos diferentes, mesmo dinheiro.
    const nums = contabil[1].split(/\r?\n/).filter(Boolean).map(l => l.split(';'));
    const col = nums[0].findIndex(c => /saldo/i.test(c));
    const ultimo = col >= 0 ? nums.slice(1).map(c => c[col]).filter(Boolean).pop() : null;
    const val = ultimo == null ? null : Number(String(ultimo).replace(/\./g, '').replace(',', '.'));
    t.conferir('e o saldo acumulado dele é o saldo da tela',
      val != null && Math.abs(val - papel.saldoTela) < 0.005,
      `arquivo ${ultimo} · tela ${papel.saldoTela}`);
  }

  // ---------------------------------------------------------------------
  // 5. A MESMA DOENÇA NO ESTOQUE E NO MOVIMENTO DO REBANHO
  // ---------------------------------------------------------------------
  //
  // MEDIDO antes do conserto, no cartão do estoque: um item com entradas de
  // 500 kg e 300 kg e saídas de 120 kg e 80 kg mostrava "600 kg"; guardando a
  // entrada de 500 e a saída de 120 como texto, o mesmo cartão passava a
  // dizer "220 kg" — 380 kg de diferença, calados. O saldo do estoque não
  // concatenava como o dinheiro: ele DESCARTAVA o movimento, o que é pior de
  // achar, porque 220 kg é um número plausível.
  //
  // E na lista do estoque de gado: "Compra · Boi · 01/09/2026 · R$ 50.000,00"
  // virava "Compra · Boi · 01/09/2026" — o valor sumia da linha.
  t.secao('estoque e movimento do rebanho: o mesmo número escrito de dois jeitos');

  const outros = await pagina.evaluate(`(function () {
    const txt = id => { const e = document.getElementById(id); return e ? e.innerText.replace(/\\n+/g, ' | ') : ''; };
    const zerar = () => { animals = []; weighings = []; bovT = []; avT = []; gerT = [];
      items = []; moves = []; rebmov = []; extraT = {}; atividades = []; recomputarLivros && recomputarLivros(); };

    const estoque = comoTexto => {
      zerar();
      items = [{ id: 'i1', name: 'Sal mineral', unit: 'kg', cat: 'Nutrição', min: 10 }];
      const q = v => comoTexto ? String(v) : v;
      moves = [
        { id: 'm1', itemId: 'i1', date: '2026-11-01', type: 'entrada', qty: q(500), unitCost: q(3.5) },
        { id: 'm2', itemId: 'i1', date: '2026-11-10', type: 'entrada', qty: 300, unitCost: 4 },
        { id: 'm3', itemId: 'i1', date: '2026-12-01', type: 'saida', qty: q(120) },
        { id: 'm4', itemId: 'i1', date: '2026-12-10', type: 'saida', qty: 80 }
      ];
      tab = 'bovinos'; seg = 'estoque'; detailItem = null; render();
      document.querySelectorAll('details[data-dobra]').forEach(d => { d.open = true; });
      return { cartao: txt('bov-estoque'), saldo: qtyOf('i1') };
    };
    const reb = comoTexto => {
      zerar();
      const v = x => comoTexto ? String(x) : x;
      rebmov = [
        { id: 'rb1', date: '2026-09-01', tipo: 'compra', valor: v(50000), qtd: v(20), cat: 'Boi' },
        { id: 'rb2', date: '2026-10-01', tipo: 'compra', valor: 30000, qtd: 10, cat: 'Boi' }
      ];
      recomputarLivros && recomputarLivros();
      tab = 'bovinos'; seg = 'compras'; render();
      document.querySelectorAll('details[data-dobra]').forEach(d => { d.open = true; });
      return { cartao: txt('bov-compras') };
    };
    return { eNum: estoque(false), eTxt: estoque(true), rNum: reb(false), rTxt: reb(true) };
  })()`);

  t.conferir('estoque: 500 + 300 − 120 − 80 dá 600 kg com os números',
    outros.eNum.saldo === 600, String(outros.eNum.saldo));
  t.conferir('e dá os MESMOS 600 kg com as quantidades escritas como texto',
    outros.eTxt.saldo === 600, `${outros.eTxt.saldo} (era 220 antes do conserto)`);
  t.conferir('o cartão do estoque mostra o mesmo nos dois casos',
    outros.eNum.cartao === outros.eTxt.cartao,
    `número: ${outros.eNum.cartao} ||| texto: ${outros.eTxt.cartao}`);
  t.conferir('estoque de gado: a linha mostra o mesmo nos dois casos',
    outros.rNum.cartao === outros.rTxt.cartao,
    `número: ${outros.rNum.cartao} ||| texto: ${outros.rTxt.cartao}`);
  t.conferir('e o valor da compra não some da linha',
    /R\$[\s\u00a0]*50\.000,00/.test(outros.rTxt.cartao), outros.rTxt.cartao);

  // Quantidade que não é número nenhum fica de fora do saldo — e um saldo com
  // movimento faltando é plausível e errado, que é o pior dos dois. Por isso
  // ele é declarado onde o saldo aparece: na lista do estoque e na capa.
  const mudo = await pagina.evaluate(`(function () {
    const txt = id => { const e = document.getElementById(id); return e ? e.innerText.replace(/\\n+/g, ' | ') : ''; };
    animals = []; weighings = []; bovT = []; avT = []; gerT = [];
    items = [{ id: 'i9', name: 'Sal mineral', unit: 'kg', cat: 'Nutrição' }];
    moves = [
      { id: 'q1', itemId: 'i9', date: '2026-11-01', type: 'entrada', qty: 500, unitCost: 3.5 },
      { id: 'q2', itemId: 'i9', date: '2026-11-02', type: 'entrada', qty: 'meio saco' }
    ];
    rebmov = []; extraT = {}; atividades = [];
    const hoje = todayISO().slice(0, 7);
    bovT = [
      { id: 'h1', date: hoje + '-05', type: 'entrada', amount: 3000, category: 'Venda de gado' },
      { id: 'h2', date: hoje + '-06', type: 'saida', amount: 'uns mil', category: 'Ração' }
    ];
    recomputarLivros && recomputarLivros();
    tab = 'bovinos'; seg = 'estoque'; detailItem = null; render();
    const est = txt('bov-estoque');
    tab = 'home'; render();
    return { est, saldo: qtyOf('i9'), home: txt('home-fin') };
  })()`);

  t.conferir('estoque: o movimento ilegível fica fora do saldo',
    mudo.saldo === 500, String(mudo.saldo));
  t.conferir('e a lista do estoque declara que ele ficou de fora',
    /quantidade ilegível/.test(mudo.est) && /1 movimento/.test(mudo.est), mudo.est);
  t.conferir('a capa declara o lançamento do mês com valor ilegível',
    /valor ilegível/.test(mudo.home) && /1 lançamento/.test(mudo.home), mudo.home);

  // ---------------------------------------------------------------------
  // 6. O PESO E O PREÇO DE VENDA, PELA MESMA RÉGUA
  // ---------------------------------------------------------------------
  //
  // MEDIDO antes do conserto, com dois bois pesados em 01/06 e 01/10 e o peso
  // de uma das pesagens guardado como texto:
  //
  //   Quanto vale o rebanho   R$ 12.368  →  R$ 6.125
  //   Resumo de hoje          36 @       →  18 @
  //   Vendidas, total recebido R$ 11.800 →  R$ 5.800
  //
  // E a tela declarava a base ERRADA: "1 animal ainda não foi pesado e não
  // entra nesta conta". O animal tinha sido pesado; o peso é que não tinha
  // sido lido. Base errada é pior do que base nenhuma — quem confere na
  // calculadora erra junto e confia.
  t.secao('peso e preço de venda: o mesmo número escrito de dois jeitos');

  const pesos = await pagina.evaluate(`(function () {
    const txt = id => { const e = document.getElementById(id); return e ? e.innerText.replace(/\\n+/g, ' | ') : ''; };
    const montar = comoTexto => {
      const n = v => comoTexto ? String(v) : v;
      animals = [
        { id: 'a1', ident: '101', cat: 'Boi', entryDate: '2026-06-01', entryWeight: n(320) },
        { id: 'a2', ident: '102', cat: 'Boi', entryDate: '2026-06-01', entryWeight: 330 },
        { id: 'a3', ident: '103', cat: 'Boi', sold: true, soldDate: '2026-10-01', soldWeight: n(480), soldPrice: n(6000) },
        { id: 'a4', ident: '104', cat: 'Boi', sold: true, soldDate: '2026-10-02', soldWeight: 470, soldPrice: 5800 }
      ];
      weighings = [
        { id: 'w1', animalId: 'a1', date: '2026-06-01', weight: n(320) },
        { id: 'w2', animalId: 'a1', date: '2026-10-01', weight: 440 },
        { id: 'w3', animalId: 'a2', date: '2026-06-01', weight: 330 },
        { id: 'w4', animalId: 'a2', date: '2026-10-01', weight: n(450) }
      ];
      bovT = []; avT = []; gerT = []; items = []; moves = []; rebmov = []; extraT = {}; atividades = [];
      settings = Object.assign({}, settings, { yield: 52, arrobaPrice: 340 });
      recomputarLivros && recomputarLivros();
      tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();
      document.querySelectorAll('details[data-dobra]').forEach(d => { d.open = true; });
      const o = { valor: txt('bov-valor'), rebanho: txt('bov-rebanho') };
      seg = 'vendidas'; render();
      o.vendidas = txt('bov-vendidas');
      const vr = valorDoRebanho(NaN);
      o.vr = { valor: vr.valor, valorHoje: vr.valorHoje, arrobas: vr.arrobas };
      const pa = precoArrobaVenda();
      o.pa = { n: pa.n, fora: pa.foraDaConta, total: pa.total, arrobas: pa.arrobas };
      return o;
    };
    return { num: montar(false), txt: montar(true) };
  })()`);

  const mesmo = k => JSON.stringify(pesos.num[k]) === JSON.stringify(pesos.txt[k]);
  t.conferir('o rebanho vale o mesmo com o peso escrito como texto',
    mesmo('vr'), `número ${JSON.stringify(pesos.num.vr)} · texto ${JSON.stringify(pesos.txt.vr)}`);
  t.conferir('e o cartão "Quanto vale o rebanho" mostra o mesmo',
    mesmo('valor'),
    `número: ${pesos.num.valor.slice(0, 120)} ||| texto: ${pesos.txt.valor.slice(0, 120)}`);
  t.conferir('o cartão do rebanho mostra o mesmo peso médio e as mesmas arrobas',
    mesmo('rebanho'),
    `número: ${pesos.num.rebanho.slice(0, 120)} ||| texto: ${pesos.txt.rebanho.slice(0, 120)}`);
  t.conferir('Vendidas mostra o mesmo total recebido e o mesmo preço por arroba',
    mesmo('vendidas') && mesmo('pa'),
    `número ${JSON.stringify(pesos.num.pa)} · texto ${JSON.stringify(pesos.txt.pa)}`);
  // A base declarada tem de ser verdade: nenhum animal "sem pesagem" quando
  // todos foram pesados.
  t.conferir('e nenhuma tela declara base falsa ("ainda não foi pesado")',
    !/ainda não foi pesado|sem pesagem|não entra nesta conta/.test(pesos.txt.valor + pesos.txt.rebanho),
    pesos.txt.valor.slice(0, 200));

  // ---------------------------------------------------------------------
  // 7. ABRIR A FICHA E SALVAR NÃO PODE APAGAR NADA
  // ---------------------------------------------------------------------
  //
  // O pior defeito da leva, e o mais silencioso: aqui não era número errado na
  // tela, era DADO APAGADO por quem só abriu a ficha e salvou.
  //
  // MEDIDO antes do conserto, com o peso de entrada guardado como texto "320":
  //
  //   campo "Peso de entrada" ao abrir ......... VAZIO
  //   depois de salvar: entryWeight ............ null
  //   histórico de pesagens .................... w1 SUMIU
  //
  // Some a balança de 01/06 — a que sustenta o GMD, a projeção de peso e o
  // valor do rebanho. O mesmo acontecia com o peso e o preço da venda, com o
  // mínimo do estoque e com a carência do medicamento.
  //
  // A propriedade conferida não é a fórmula: é que abrir e salvar DEVOLVE o
  // que estava lá. Vale para qualquer conserto futuro do formulário.
  t.secao('abrir a ficha e salvar devolve o que estava guardado');

  const salvo = await pagina.evaluate(`(function () {
    window.confirm = () => true; window.alert = () => {};
    const o = {};
    items = []; moves = []; rebmov = []; bovT = []; avT = []; gerT = [];
    extraT = {}; atividades = []; recomputarLivros && recomputarLivros();

    // --- animal no rebanho: peso de entrada como texto ---
    animals = [{ id: 'a1', ident: '101', cat: 'Boi', entryDate: '2026-06-01',
                 entryWeight: '320', entryWeighingId: 'w1', notes: '' }];
    weighings = [
      { id: 'w1', animalId: 'a1', date: '2026-06-01', weight: 320, jejum: false, notes: 'Peso de entrada' },
      { id: 'w2', animalId: 'a1', date: '2026-10-01', weight: 440, jejum: false, notes: '' }
    ];
    openAnimal(animals[0]);
    o.campoEntrada = document.getElementById('an-entry-weight').value;
    document.getElementById('form-animal').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    o.entryWeight = animals[0].entryWeight;
    o.pesagens = weighings.map(w => w.id).join(',');

    // --- animal vendido: peso e preço da venda como texto ---
    animals = [{ id: 'a2', ident: '102', cat: 'Boi', entryDate: '2026-06-01', entryWeight: 330,
                 sold: true, soldDate: '2026-10-01', soldWeight: '480', soldPrice: '6000', notes: '' }];
    weighings = []; bovT = []; recomputarLivros && recomputarLivros();
    openAnimal(animals[0]);
    o.campoPesoVenda = document.getElementById('an-sold-weight').value;
    o.campoPrecoVenda = document.getElementById('an-sold-price').value;
    document.getElementById('form-animal').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    o.soldWeight = animals[0].soldWeight;
    o.soldPrice = animals[0].soldPrice;

    // --- pesagem avulsa e item do estoque ---
    animals = [{ id: 'a3', ident: '103', cat: 'Boi', entryDate: '2026-06-01', entryWeight: 300, notes: '' }];
    weighings = [{ id: 'w9', animalId: 'a3', date: '2026-10-01', weight: '450', jejum: false, notes: '' }];
    openWeighing('a3', weighings[0]);
    o.campoPesagem = document.getElementById('w-weight').value;

    items = [{ id: 'i1', name: 'Sal mineral', unit: 'kg', minQty: '100', carencia: '30' }];
    openItem(items[0]);
    o.campoMin = document.getElementById('i-min').value;
    o.campoCarencia = document.getElementById('i-carencia').value;
    return o;
  })()`);

  t.conferir('o campo do peso de entrada abre com o valor, e não vazio',
    salvo.campoEntrada === '320', `campo "${salvo.campoEntrada}"`);
  t.conferir('salvar sem digitar nada NÃO zera o peso de entrada',
    salvo.entryWeight === 320, `entryWeight ${JSON.stringify(salvo.entryWeight)} (era null antes do conserto)`);
  t.conferir('e NÃO apaga do histórico a pesagem de entrada',
    salvo.pesagens === 'w1,w2', `pesagens ${salvo.pesagens} (era só w2 antes do conserto)`);
  t.conferir('a venda não perde o peso nem o preço ao abrir e salvar',
    salvo.campoPesoVenda === '480' && salvo.campoPrecoVenda === '6000'
    && salvo.soldWeight === 480 && salvo.soldPrice === 6000,
    `campos "${salvo.campoPesoVenda}"/"${salvo.campoPrecoVenda}" · guardado ${JSON.stringify(salvo.soldWeight)}/${JSON.stringify(salvo.soldPrice)}`);
  t.conferir('a ficha da pesagem abre com o peso',
    salvo.campoPesagem === '450', `campo "${salvo.campoPesagem}"`);
  // A carência é o número que diz se o boi já pode ir para o abate: apagá-la
  // em silêncio é o defeito que sai da fazenda e chega no frigorífico.
  t.conferir('o item do estoque não perde o mínimo nem a carência',
    salvo.campoMin === '100' && salvo.campoCarencia === '30',
    `mínimo "${salvo.campoMin}" · carência "${salvo.campoCarencia}"`);

  // O arquivo de pesagens do contador é o caminho que NÃO passa pelo
  // formulário: um animal cuja ficha nunca foi reaberta continua com o número
  // como texto no cadastro, e as colunas peso_entrada, peso_venda e
  // preco_venda saíam EM BRANCO. Coluna em branco no arquivo do contador é um
  // animal que parece ter entrado sem peso.
  //
  // A propriedade não refaz o formato: o arquivo gerado com os números e o
  // gerado com os textos têm de ser IDÊNTICOS, byte a byte.
  const arqPes = await pagina.evaluate(`(function () {
    const gerar = comoTexto => {
      const n = v => comoTexto ? String(v) : v;
      animals = [
        { id: 'a1', ident: '101', cat: 'Boi', entryDate: '2026-06-01', entryWeight: n(320), notes: '' },
        { id: 'a2', ident: '102', cat: 'Boi', entryDate: '2026-06-01', entryWeight: 330,
          sold: true, soldDate: '2026-10-01', soldWeight: n(480), soldPrice: n(6000), notes: '' }
      ];
      weighings = [
        { id: 'w1', animalId: 'a1', date: '2026-06-01', weight: 320, jejum: false, notes: 'Peso de entrada' },
        { id: 'w2', animalId: 'a1', date: '2026-10-01', weight: 440, jejum: false, notes: '' }
      ];
      bovT = []; recomputarLivros && recomputarLivros(); render();
      const pego = [];
      const guarda = window.download;
      window.download = (nome, conteudo) => { pego.push(String(conteudo)); };
      try {
        const b = document.getElementById('menu-exp-pes');
        if (b) b.click();
      } finally { window.download = guarda; }
      return pego[0] || '';
    };
    return { num: gerar(false), txt: gerar(true) };
  })()`);

  const colPes = (csv, nome) => {
    const ls = csv.split(/\r?\n/).filter(Boolean).map(l => l.split(';'));
    const i = ls[0] ? ls[0].findIndex(c => c.trim() === nome) : -1;
    return i < 0 ? [] : ls.slice(1).map(c => (c[i] || '').trim());
  };
  t.conferir('o arquivo de pesagens do contador foi gerado',
    !!arqPes.num && arqPes.num.indexOf('peso_entrada') >= 0,
    (arqPes.num || '').split(/\r?\n/)[0] || 'vazio');
  t.conferir('e ele sai igual com os números guardados como texto',
    !!arqPes.num && arqPes.num === arqPes.txt,
    `peso_entrada número [${colPes(arqPes.num, 'peso_entrada').join('|')}]`
    + ` · texto [${colPes(arqPes.txt, 'peso_entrada').join('|')}]`);
  t.conferir('a coluna peso_entrada não sai em branco por causa do texto',
    colPes(arqPes.txt, 'peso_entrada').some(v => v !== ''),
    `[${colPes(arqPes.txt, 'peso_entrada').join('|')}]`);

  await navegador.close(); await s.fechar();
  return t.fim(errosJS);
}
