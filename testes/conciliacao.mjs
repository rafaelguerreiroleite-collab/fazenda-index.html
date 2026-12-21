// AUDITORIA GERAL: AS CONCILIAÇÕES QUE NINGUÉM TINHA COBRADO.
//
// Pedido do dono: auditoria em cada item do aplicativo, como um auditor sênior
// faria, procurando erro.
//
// Auditor não refaz fórmula — isso as varreduras já fazem. Ele cobra três
// coisas que fórmula certa não garante:
//   EXISTÊNCIA   — nada é contado que não exista mais;
//   INTEGRIDADE  — nada fica para trás quando o dono apaga alguma coisa;
//   CONCILIAÇÃO  — dois livros que falam do mesmo dinheiro fecham um com o
//                  outro, e uma avaliação de estoque vale o que o estoque custou.
//
// TRÊS DEFEITOS ACHADOS, todos medidos no aplicativo rodando:
//
// 1. NOTA FISCAL ÓRFÃ. Apagar um animal vendido, ou desmarcar a venda, apagava
//    o lançamento dela no Financeiro e deixava a NOTA FISCAL na nuvem, sem
//    nenhum lançamento que a alcance. O movimento do estoque de gado, o item e
//    o lançamento avulso já limpavam; o animal era a única porta que não. Anexo
//    órfão não aparece em tela nenhuma, pesa quase 1 MB e entra em todo backup.
//
// 2. O ESTOQUE VALIA A MÉDIA DE TUDO QUE JÁ SE COMPROU. O custo médio era a
//    média ponderada de TODAS as entradas de sempre, as consumidas inclusive.
//    Medido: 100 kg a R$ 2 já gastos e 10 kg a R$ 8 no galpão davam R$ 2,55, e
//    o relatório avaliava em R$ 25 um estoque que custou R$ 80. Agora é média
//    MÓVEL — o custo do que está lá dentro.
//
// 3. ALARME DE DUPLICIDADE TOCANDO NO TRABALHO NORMAL. Vender três bois do
//    mesmo lote, no mesmo dia e pelo mesmo preço, disparava "POSSÍVEL
//    DUPLICIDADE" duas vezes. E a consequência estava medida: respondendo "já
//    está lançado" por reflexo, a aba Vendidas ficava com R$ 12.000 recebidos e
//    o Financeiro com R$ 6.000 — dois livros, dois números, nada explicando.
import { servir, abrirApp, placar } from './apoio.mjs';

const QTD = Number(process.env.CONCILIA_QTD || 600);
const SEMENTE = Number(process.env.SEMENTE_CONCILIA || (Date.now() % 2147483647));

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url);
  const t = placar(`Conciliações da auditoria (${QTD.toLocaleString('pt-BR')} sorteios · semente ${SEMENTE})`);

  let dialogos = [];
  let responder = true;
  pagina.on('dialog', async d => {
    dialogos.push(d.message());
    responder ? await d.accept() : await d.dismiss();
  });

  // ---------- 1. nada fica para trás quando o dono apaga ----------
  t.secao('a nota fiscal sai junto com o lançamento que a segurava');
  const comNota = `(function () {
    animals = [{ id: 'a1', ident: '292', cat: 'Novilha', sold: true, soldDate: '2026-10-01',
      soldWeight: 450, soldPrice: 5000, linkTrans: 't1' }];
    weighings = []; avT = []; gerT = []; items = []; moves = []; rebmov = [];
    extraT = {}; atividades = [];
    bovT = [{ id: 't1', date: '2026-10-01', type: 'entrada', amount: 5000,
      category: 'Venda de gado', notes: '292', lock: 'animal',
      anexos: [{ id: 'nf1', nome: 'nota.pdf', tipo: 'application/pdf' }] }];
    anexoCache.set('nf1', 'data:application/pdf;base64,AAA');
    recomputarLivros(); tab = 'bovinos'; tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();
  })()`;
  const sobrou = `(function () {
    return { nota: anexoCache.has('nf1'), lanc: bovT.length, animais: animals.length };
  })()`;

  await pagina.evaluate(comNota);
  await pagina.evaluate(`(function () {
    openAnimal(animals[0]);
    document.getElementById('btn-delete-animal').click();
  })()`);
  await pagina.waitForTimeout(220);
  const apagado = await pagina.evaluate(sobrou);
  t.conferir('apagando o animal, o lançamento da venda sai',
    apagado.lanc === 0 && apagado.animais === 0, JSON.stringify(apagado));
  t.conferir('e a nota fiscal dele sai junto, sem ficar órfã na nuvem',
    !apagado.nota, `nota ainda presente: ${apagado.nota}`);

  await pagina.evaluate(comNota);
  await pagina.evaluate(`(function () {
    openAnimal(animals[0]);
    document.getElementById('an-sold').checked = false;
    document.getElementById('form-animal').dispatchEvent(new Event('submit', { cancelable: true }));
  })()`);
  await pagina.waitForTimeout(220);
  const desmarcado = await pagina.evaluate(sobrou);
  t.conferir('desmarcando a venda, o lançamento sai e o animal fica',
    desmarcado.lanc === 0 && desmarcado.animais === 1, JSON.stringify(desmarcado));
  t.conferir('e a nota também sai, pelo mesmo motivo',
    !desmarcado.nota, `nota ainda presente: ${desmarcado.nota}`);

  // A mesma nota presa a DOIS lançamentos não pode sair quando só um morre.
  await pagina.evaluate(`(function () {
    animals = [{ id: 'a1', ident: '292', cat: 'Novilha', sold: true, soldDate: '2026-10-01',
      soldPrice: 5000, linkTrans: 't1' }];
    bovT = [
      { id: 't1', date: '2026-10-01', type: 'entrada', amount: 5000, category: 'Venda de gado',
        notes: '292', lock: 'animal', anexos: [{ id: 'nf1', nome: 'nota.pdf' }] },
      { id: 't2', date: '2026-10-01', type: 'saida', amount: 200, category: 'Frete',
        notes: 'mesma nota', anexos: [{ id: 'nf1', nome: 'nota.pdf' }] }
    ];
    anexoCache.set('nf1', 'data:application/pdf;base64,AAA');
    recomputarLivros(); render();
    openAnimal(animals[0]);
    document.getElementById('btn-delete-animal').click();
  })()`);
  await pagina.waitForTimeout(220);
  const compartilhada = await pagina.evaluate(`(function () {
    return { nota: anexoCache.has('nf1'), lanc: bovT.length };
  })()`);
  t.conferir('nota usada por OUTRO lançamento não é apagada junto',
    compartilhada.nota && compartilhada.lanc === 1, JSON.stringify(compartilhada));

  // ---------- 2. o estoque vale o que o estoque custou ----------
  t.secao('custo médio é o do que está em estoque, não o de tudo que já se comprou');
  const custo = async mv => pagina.evaluate(`(function () {
    items = [{ id: 'i1', name: 'Sal mineral', unit: 'kg' }];
    moves = ${JSON.stringify(mv)};
    animals = []; weighings = []; bovT = []; rebmov = [];
    recomputarLivros();
    return { saldo: qtyOf('i1'), media: avgCostOf('i1') };
  })()`);
  const consumido = await custo([
    { id: 'm1', itemId: 'i1', type: 'entrada', qty: 100, unitCost: 2, date: '2026-01-10' },
    { id: 'm2', itemId: 'i1', type: 'saida', qty: 100, date: '2026-06-01' },
    { id: 'm3', itemId: 'i1', type: 'entrada', qty: 10, unitCost: 8, date: '2026-10-01' }]);
  t.conferir('lote antigo consumido não puxa mais o custo do que está no galpão',
    consumido.saldo === 10 && Math.abs(consumido.media - 8) < 1e-9,
    `${consumido.saldo} kg a ${consumido.media} (a conta antiga dava 2,5455)`);
  t.conferir('e o valor do estoque passa a ser o que ele custou',
    Math.abs(consumido.saldo * consumido.media - 80) < 1e-9,
    `${consumido.saldo * consumido.media} (antes 25,45)`);
  const mistura = await custo([
    { id: 'm1', itemId: 'i1', type: 'entrada', qty: 10, unitCost: 2, date: '2026-01-10' },
    { id: 'm2', itemId: 'i1', type: 'entrada', qty: 10, unitCost: 8, date: '2026-10-01' }]);
  t.conferir('sem saída nenhuma, a conta não muda: dois lotes misturam na média',
    Math.abs(mistura.media - 5) < 1e-9, String(mistura.media));
  const meio = await custo([
    { id: 'm1', itemId: 'i1', type: 'entrada', qty: 10, unitCost: 2, date: '2026-01-10' },
    { id: 'm2', itemId: 'i1', type: 'saida', qty: 5, date: '2026-02-01' },
    { id: 'm3', itemId: 'i1', type: 'entrada', qty: 5, unitCost: 8, date: '2026-10-01' }]);
  t.conferir('a saída sai pelo preço médio e NÃO mexe na média',
    Math.abs(meio.media - 5) < 1e-9, `${meio.media} (5 que custaram 2 + 5 que custaram 8)`);
  const semPreco = await custo([
    { id: 'm1', itemId: 'i1', type: 'entrada', qty: 10, unitCost: 5, date: '2026-01-10' },
    { id: 'm2', itemId: 'i1', type: 'entrada', qty: 10, date: '2026-02-01' }]);
  t.conferir('entrada sem preço entra pela média do momento e não a distorce',
    Math.abs(semPreco.media - 5) < 1e-9, String(semPreco.media));
  const soSemPreco = await custo([
    { id: 'm1', itemId: 'i1', type: 'entrada', qty: 10, date: '2026-01-10' },
    { id: 'm2', itemId: 'i1', type: 'entrada', qty: 10, unitCost: 30, date: '2026-02-01' }]);
  t.conferir('entrada sem preço ANTES de qualquer compra não puxa a média para baixo',
    Math.abs(soSemPreco.media - 30) < 1e-9, `${soSemPreco.media} (zero daria 15)`);
  const nunca = await custo([{ id: 'm1', itemId: 'i1', type: 'entrada', qty: 10, date: '2026-01-10' }]);
  t.conferir('item que nunca teve preço não ganha custo inventado',
    nunca.media === null, String(nunca.media));
  const zerado = await custo([
    { id: 'm1', itemId: 'i1', type: 'entrada', qty: 10, unitCost: 7, date: '2026-01-10' },
    { id: 'm2', itemId: 'i1', type: 'saida', qty: 10, date: '2026-02-01' }]);
  t.conferir('saldo zerado com compra no passado mostra o último preço, não "sem preço"',
    zerado.saldo === 0 && Math.abs(zerado.media - 7) < 1e-9, JSON.stringify(zerado));

  // ---------- 3. os dois livros do mesmo dinheiro fecham ----------
  t.secao('a venda do lote não dispara alarme falso, e os dois livros fecham');
  const vender = (id, preco, data) => `(function () {
    openAnimal(animals.find(x => x.id === ${JSON.stringify(id)}));
    document.getElementById('an-sold').checked = true;
    document.getElementById('an-sold-date').value = ${JSON.stringify(data)};
    document.getElementById('an-sold-weight').value = '450';
    document.getElementById('an-sold-price').value = String(${preco});
    document.getElementById('form-animal').dispatchEvent(new Event('submit', { cancelable: true }));
  })()`;
  const livros = `(function () {
    return { lanc: bovT.length,
      receita: bovT.filter(x => x.type === 'entrada').reduce((s2, x) => s2 + x.amount, 0),
      recebido: animals.filter(a => a.sold).reduce((s2, a) => s2 + (a.soldPrice || 0), 0),
      semLanc: animals.filter(a => a.sold && !a.linkTrans).length };
  })()`;
  await pagina.evaluate(`(function () {
    animals = [{ id: 'a1', ident: '101', cat: 'Boi' }, { id: 'a2', ident: '102', cat: 'Boi' },
      { id: 'a3', ident: '103', cat: 'Boi' }];
    weighings = []; bovT = []; avT = []; gerT = []; items = []; moves = []; rebmov = [];
    extraT = {}; atividades = []; recomputarLivros(); render();
  })()`);
  dialogos = []; responder = true;
  for (const id of ['a1', 'a2', 'a3']) {
    await pagina.evaluate(vender(id, 6000, '2026-10-20'));
    await pagina.waitForTimeout(140);
  }
  const lote = await pagina.evaluate(livros);
  t.conferir('vender três bois do mesmo lote não pergunta nada',
    dialogos.length === 0, dialogos.map(d => d.slice(0, 60)).join(' | '));
  t.conferir('cada boi vira um lançamento, e nenhum fica sem',
    lote.lanc === 3 && lote.semLanc === 0, JSON.stringify(lote));
  t.conferir('o Financeiro e a aba Vendidas fecham no mesmo número',
    lote.receita === lote.recebido && lote.receita === 18000,
    `financeiro ${lote.receita} · vendidas ${lote.recebido}`);

  // O aviso continua existindo para o caso que ele foi feito: o lançamento
  // digitado à mão no Financeiro, que não tem dono nenhum.
  await pagina.evaluate(`(function () {
    animals = [{ id: 'b1', ident: '201', cat: 'Boi' }];
    bovT = [{ id: 'manual', date: '2026-10-20', type: 'entrada', amount: 6000,
      category: 'Venda de gado', notes: 'lançado à mão' }];
    recomputarLivros(); render();
  })()`);
  dialogos = []; responder = true;
  await pagina.evaluate(vender('b1', 6000, '2026-10-20'));
  await pagina.waitForTimeout(160);
  t.conferir('mas o lançamento digitado à mão ainda dispara o aviso',
    dialogos.some(d => /DUPLICIDADE/.test(d)), dialogos.map(d => d.slice(0, 70)).join(' | '));

  // ---------- 4. quando os dois livros NÃO fecham, a tela DIZ ----------
  //
  // O que a seção 3 consertou foi a CAUSA de um dos furos (o alarme tocando no
  // trabalho normal). O furo em si continuava mudo, e ele tem três portas:
  // apagar à mão no Financeiro o lançamento que a venda gerou, editar o valor
  // dele à mão, ou responder "já está lançado" ao aviso de duplicidade.
  //
  // MEDIDO ANTES DO CONSERTO, com dez vendas de R$ 6.000 e três lançamentos
  // apagados: aba Vendidas "R$ 60.000,00 TOTAL RECEBIDO" com a nota "10
  // venda(s) na conta", Financeiro "R$ 42.000,00 ENTRADAS", Fazenda R$ 42.000 —
  // três telas, dois números, e nenhuma palavra em nenhuma delas. R$ 18.000,00
  // de diferença, e é o 42.000 que vai para o contador.
  //
  // A conferência aqui NÃO refaz a conta da conciliação: ela lê o número que a
  // tela mostra, lê a ressalva que a tela escreveu, e exige que os dois juntos
  // reproduzam o número da OUTRA tela. Conferidor que somasse soldPrice de novo
  // concordaria com o próprio erro.
  t.secao('a aba Vendidas declara quanto do que mostra não está no Financeiro');
  const fazendaDeVendas = n => `(function () {
    animals = []; bovT = []; weighings = []; avT = []; gerT = [];
    items = []; moves = []; rebmov = []; extraT = {}; atividades = [];
    for (let i = 1; i <= ${n}; i++) {
      animals.push({ id: 'v' + i, ident: String(100 + i), cat: 'Novilho', sold: true,
        soldDate: '2026-10-20', soldWeight: 480, soldPrice: 6000, linkTrans: 'LV' + i });
      bovT.push({ id: 'LV' + i, date: '2026-10-20', type: 'entrada', amount: 6000,
        category: 'Venda de gado', notes: String(100 + i), lock: 'animal' });
    }
    custoParams = Object.assign({}, CUSTO_VAZIO, { rend: 50 });
    settings.yield = 50;
    recomputarLivros(); tab = 'bovinos'; seg = 'vendidas'; detailAnimal = null; render();
  })()`;
  // Lê as DUAS telas e a frase que uma delas escreveu, sem nenhuma conta nossa.
  const duasTelas = `(function () {
    var num = function (s) { return Number(String(s || '').replace(/\\./g, '').replace(',', '.')); };
    var rs = function (txt) {
      var m = String(txt || '').match(/R\\$[\\s\\u00a0]*([\\d.,]+)/);
      return m ? num(m[1]) : null;
    };
    tab = 'bovinos'; seg = 'vendidas'; render();
    var cartoes = Array.from(document.querySelectorAll('#vendidas-stats .stat-card'));
    var card = cartoes.find(function (c) { return /Total recebido/i.test(c.innerText); });
    var nota = (document.getElementById('vendidas-nota') || { innerText: '' }).innerText;
    var marcadas = Array.from(document.querySelectorAll('#vendidas-list .list-item'))
      .filter(function (e) { return /sem lan|no Financeiro por|divide o lan/.test(e.innerText); })
      .map(function (e) { return (e.querySelector('.item-title') || {}).innerText; });
    var cabeca = nota.match(/Total recebido R\\$[\\s\\u00a0]*([\\d.,]+) · lançado no Financeiro R\\$[\\s\\u00a0]*([\\d.,]+) — diferença de R\\$[\\s\\u00a0]*([\\d.,]+)\\./);
    var semLanc = nota.match(/(\\d+) vendas? de R\\$[\\s\\u00a0]*([\\d.,]+) sem lan/);
    var difere = nota.match(/(\\d+) vendas? (?:está|estão) no Financeiro por outro valor: R\\$[\\s\\u00a0]*([\\d.,]+) aqui, R\\$[\\s\\u00a0]*([\\d.,]+) l/);
    var repetido = nota.match(/(\\d+) vendas? (?:divide|dividem) o lançamento de outra: R\\$[\\s\\u00a0]*([\\d.,]+)/);
    var orfao = nota.match(/(\\d+) lançamentos? de venda de R\\$[\\s\\u00a0]*([\\d.,]+) no Financeiro sem animal/);
    // A aba Vendidas mostra TODAS as vendas; o Financeiro filtra por período.
    // Comparar "todas as vendas" com "as entradas de dezembro" daria uma
    // diferença que não é furo nenhum — é a pergunta errada.
    seg = 'financeiro';
    document.getElementById('bfin-period').value = 'all';
    render();
    var entradas = null;
    Array.from(document.querySelectorAll('#bfin-balance .bc-split > div')).forEach(function (c) {
      var lbl = c.querySelector('.lbl');
      if (lbl && /Entradas/i.test(lbl.innerText)) entradas = rs(c.innerText);
    });
    return {
      recebido: card ? rs(card.innerText) : null,
      entradas: entradas,
      nota: nota.replace(/\\n/g, ' '),
      marcadas: marcadas,
      declarado: {
        temCabeca: !!cabeca,
        totalDito: cabeca ? num(cabeca[1]) : null,
        livroDito: cabeca ? num(cabeca[2]) : null,
        difDita: cabeca ? num(cabeca[3]) : null,
        semLancN: semLanc ? Number(semLanc[1]) : 0,
        semLancR: semLanc ? num(semLanc[2]) : 0,
        difereN: difere ? Number(difere[1]) : 0,
        aqui: difere ? num(difere[2]) : 0,
        la: difere ? num(difere[3]) : 0,
        repetidoN: repetido ? Number(repetido[1]) : 0,
        repetidoR: repetido ? num(repetido[2]) : 0,
        orfaoN: orfao ? Number(orfao[1]) : 0,
        orfaoR: orfao ? num(orfao[2]) : 0
      }
    };
  })()`;

  // 4.1 — tudo batendo: a tela NÃO pode inventar ressalva nenhuma
  await pagina.evaluate(fazendaDeVendas(10));
  const certo = await pagina.evaluate(duasTelas);
  t.conferir('com tudo lançado, a nota não inventa ressalva',
    !certo.declarado.temCabeca && certo.declarado.semLancN === 0 && certo.declarado.difereN === 0
      && !/sem lan|outro valor|diferença/.test(certo.nota), certo.nota);
  t.conferir('e as duas telas mostram o mesmo dinheiro',
    certo.recebido === 60000 && certo.entradas === 60000,
    `vendidas ${certo.recebido} · financeiro ${certo.entradas}`);
  t.conferir('e nenhuma linha da lista aparece marcada',
    certo.marcadas.length === 0, certo.marcadas.join(' · '));

  // 4.2 — três lançamentos apagados à mão no Financeiro
  await pagina.evaluate(fazendaDeVendas(10));
  dialogos = []; responder = true;
  await pagina.evaluate(`(function () {
    tab = 'bovinos'; seg = 'financeiro'; render();
    ['LV2', 'LV5', 'LV9'].forEach(function (id) {
      openTrans('bov', bovT.find(function (x) { return x.id === id; }));
      document.getElementById('btn-delete-transaction').click();
    });
  })()`);
  await pagina.waitForTimeout(240);
  const furo = await pagina.evaluate(duasTelas);
  t.conferir('apagar o lançamento no Financeiro solta o vínculo da venda',
    furo.declarado.semLancN === 3, furo.nota);
  t.conferir('e a nota diz QUANTO ficou sem lançamento próprio',
    furo.declarado.semLancR === 18000, `declarou ${furo.declarado.semLancR}`);
  // A PROPRIEDADE, e é esta que vale: a nota declara os DOIS totais, e o que
  // ela chama de "lançado no Financeiro" tem de ser o número que o Financeiro
  // mostra. Nenhuma fórmula nossa no meio — se a ressalva mentir em um centavo,
  // esta conta não fecha. (A primeira versão deste conferidor somava
  // `recebido − semLancR` e passava em verde enquanto a causa fosse o vínculo
  // perdido; dois animais no mesmo lançamento passavam batido pelos dois.)
  t.conferir('a nota declara o total da tela, igual ao cartão',
    furo.declarado.totalDito === furo.recebido,
    `nota ${furo.declarado.totalDito} · cartão ${furo.recebido}`);
  t.conferir('e declara o do Financeiro, igual ao que o Financeiro mostra',
    furo.declarado.livroDito === furo.entradas,
    `nota ${furo.declarado.livroDito} · financeiro ${furo.entradas}`);
  t.conferir('e a diferença declarada é a subtração dos dois',
    furo.declarado.difDita === Math.abs(furo.recebido - furo.entradas),
    `${furo.recebido} − ${furo.entradas} vs ${furo.declarado.difDita}`);
  t.conferir('e a lista marca exatamente as três vendas afetadas',
    furo.marcadas.length === 3 && ['102', '105', '109'].every(function (b) {
      return furo.marcadas.indexOf(b) >= 0;
    }), furo.marcadas.join(' · '));

  // 4.3 — e um valor editado à mão por cima disso
  await pagina.evaluate(`(function () {
    tab = 'bovinos'; seg = 'financeiro'; render();
    openTrans('bov', bovT.find(function (x) { return x.id === 'LV3'; }));
    document.getElementById('t-amount').value = '9.000,00';
    document.getElementById('form-transaction').dispatchEvent(new Event('submit', { cancelable: true }));
  })()`);
  await pagina.waitForTimeout(240);
  const misto = await pagina.evaluate(duasTelas);
  t.conferir('editar o valor à mão aparece na nota, com os dois valores',
    misto.declarado.difereN === 1 && misto.declarado.aqui === 6000 && misto.declarado.la === 9000,
    misto.nota);
  t.conferir('e os dois totais declarados continuam batendo com as duas telas',
    misto.declarado.totalDito === misto.recebido && misto.declarado.livroDito === misto.entradas
      && misto.declarado.difDita === Math.abs(misto.recebido - misto.entradas),
    `${misto.declarado.totalDito}/${misto.recebido} · ${misto.declarado.livroDito}/${misto.entradas}`
      + ` · dif ${misto.declarado.difDita}`);
  const linha103 = await pagina.evaluate(`(function () {
    tab = 'bovinos'; seg = 'vendidas'; render();
    var it = Array.from(document.querySelectorAll('#vendidas-list .list-item'))
      .find(function (e) { return /^103$/m.test(e.innerText); });
    return it ? it.innerText.replace(/\\n/g, ' ') : '(não achou a linha do 103)';
  })()`);
  t.conferir('a linha do animal editado diz por quanto ele está no Financeiro',
    /no Financeiro por R\$[\s\u00a0]*9\.000,00/.test(linha103), linha103);

  // 4.4 — o vínculo EXISTE e mesmo assim mente: dois animais no mesmo
  // lançamento, e lançamento de venda que animal nenhum reclama. Os dois vêm de
  // restauração de backup antigo por cima de cadastro novo, e os dois passavam
  // em verde pela primeira versão deste conferidor — que olhava só o vínculo de
  // cada venda, como o conserto que ele deveria cobrar.
  const sozinho = async (animais, lancamentos) => {
    await pagina.evaluate(`(function () {
      animals = ${JSON.stringify(animais)};
      bovT = ${JSON.stringify(lancamentos)};
      weighings = []; avT = []; gerT = []; items = []; moves = []; rebmov = [];
      extraT = {}; atividades = [];
      custoParams = Object.assign({}, CUSTO_VAZIO, { rend: 50 });
      settings.yield = 50;
      recomputarLivros(); tab = 'bovinos'; seg = 'vendidas'; detailAnimal = null; render();
    })()`);
    return pagina.evaluate(duasTelas);
  };
  const venda = (id, ident, link) => ({ id, ident, cat: 'Boi', sold: true,
    soldDate: '2026-10-20', soldWeight: 480, soldPrice: 6000, linkTrans: link });
  const lanc = (id, nota) => ({ id, date: '2026-10-20', type: 'entrada', amount: 6000,
    category: 'Venda de gado', notes: nota, lock: 'animal' });

  const dividido = await sozinho(
    [venda('d1', '101', 'LX'), venda('d2', '102', 'LX')], [lanc('LX', '101')]);
  t.conferir('dois animais no mesmo lançamento são denunciados',
    dividido.declarado.repetidoN === 1 && dividido.declarado.repetidoR === 6000,
    dividido.nota);
  t.conferir('e a tela declara os dois totais: 12.000 aqui, 6.000 no Financeiro',
    dividido.declarado.totalDito === 12000 && dividido.declarado.livroDito === 6000
      && dividido.declarado.livroDito === dividido.entradas,
    `${dividido.declarado.totalDito} · ${dividido.declarado.livroDito} · fin ${dividido.entradas}`);
  t.conferir('as DUAS linhas são marcadas, porque de fora não dá para saber qual sobra',
    dividido.marcadas.length === 2, dividido.marcadas.join(' · '));

  const orfao = await sozinho(
    [venda('f1', '201', 'LA')], [lanc('LA', '201'), lanc('LB', '202')]);
  t.conferir('lançamento de venda sem animal nenhum é denunciado',
    orfao.declarado.orfaoN === 1 && orfao.declarado.orfaoR === 6000, orfao.nota);
  t.conferir('e a diferença aparece para o outro lado: 6.000 aqui, 12.000 lá',
    orfao.declarado.totalDito === 6000 && orfao.declarado.livroDito === 12000
      && orfao.declarado.difDita === 6000, orfao.nota);

  // 4.42 — VENDA A PRAZO NÃO É FURO, MAS "RECEBIDO" TAMBÉM NÃO É VERDADE.
  //
  // MEDIDO: venda de R$ 6.000 com vencimento em 20/11 — aba Vendidas
  // "R$ 6.000,00 TOTAL RECEBIDO", Financeiro por caixa "R$ 0,00", e as duas
  // telas certas cada uma na sua pergunta. É o caso normal da fazenda (o
  // frigorífico paga em 30 dias) e por isso ninguém desconfia: só a palavra
  // "recebido" é que afirma o que ainda não aconteceu.
  const aPrazo = await sozinho(
    [venda('p1', '301', 'LP1')],
    [Object.assign(lanc('LP1', '301'), { venc: '2026-11-20', pago: false })]);
  t.conferir('venda a prazo NÃO entra como diferença entre os dois livros',
    !aPrazo.declarado.temCabeca && aPrazo.declarado.semLancN === 0, aPrazo.nota);
  t.conferir('mas a tela declara que o dinheiro ainda não entrou, e desde quando',
    /ainda não entrou no caixa/.test(aPrazo.nota) && /20\/11\/26/.test(aPrazo.nota),
    aPrazo.nota);
  t.conferir('e a linha diz qual venda é',
    aPrazo.marcadas.length === 0
      && /a receber em 20\/11\/26/.test(await pagina.evaluate(`(function () {
        return (document.querySelector('#vendidas-list .list-item') || { innerText: '' }).innerText;
      })()`)), 'a linha não disse o vencimento');
  // Paga, cala: recebimento liquidado não é ressalva nenhuma.
  const paga = await sozinho(
    [venda('p2', '302', 'LP2')],
    [Object.assign(lanc('LP2', '302'), { venc: '2026-11-20', pago: true, pagoEm: '2026-11-21' })]);
  t.conferir('depois de recebida, a ressalva do prazo some',
    !/ainda não entrou/.test(paga.nota) && !paga.declarado.temCabeca, paga.nota);

  // 4.45 — O NÚMERO QUE A NOTA CITA É O DO CARTÃO, mesmo com registro estragado.
  //
  // O cartão "Total recebido" soma TODO animal vendido e não morto, com o preço
  // que tiver; a análise do vínculo só olha venda com preço positivo. Enquanto
  // todo preço for positivo as duas regras dão o mesmo número, e foi por isso
  // que esta diferença passou batida no teste de mutação: trocar uma regra pela
  // outra não quebrava conferência nenhuma. Um preço negativo (vem de
  // restauração e de importação, não do formulário) separa as duas — e a nota
  // citando um total diferente do cartão logo acima é exatamente a mentira que
  // ela foi feita para evitar.
  const estragada = await sozinho([
    venda('e1', '101', 'LE1'),
    Object.assign(venda('e2', '102', null), { soldPrice: -500 })
  ], [lanc('LE1', '101')]);
  t.conferir('com preço negativo no cadastro, a nota cita o total do cartão',
    estragada.declarado.totalDito === estragada.recebido,
    `nota ${estragada.declarado.totalDito} · cartão ${estragada.recebido}`);
  t.conferir('e a diferença declarada continua sendo a das duas telas',
    estragada.declarado.difDita === Math.abs(estragada.recebido - estragada.entradas),
    `${estragada.recebido} vs ${estragada.entradas} · dif ${estragada.declarado.difDita}`);

  // 4.5 — a mesma ressalva tem de chegar ao contador, nas duas pontas.
  // Monta de novo o cenário misto: as conferências acima trocaram os dados.
  const contabil = await sozinho([
    venda('c1', '101', 'LC1'), venda('c2', '102', null),
    venda('c3', '103', 'LC3'), venda('c4', '104', 'LC4')
  ], [
    lanc('LC1', '101'),
    Object.assign(lanc('LC3', '103'), { amount: 9000 }),
    lanc('LC4', '104')
  ]);
  t.conferir('o cenário do contador está montado como se espera',
    contabil.declarado.semLancN === 1 && contabil.declarado.difereN === 1,
    contabil.nota);
  const papelada = await pagina.evaluate(`(async function () {
    var pegar = async function (nome) {
      var got = [];
      var orig = window.download;
      window.download = function (arq, corpo) { got.push({ arq: arq, corpo: corpo }); };
      var el = document.getElementById(nome);
      if (el) el.click();
      await new Promise(function (r) { setTimeout(r, 400); });
      window.download = orig;
      return got[0] || null;
    };
    var rel = await pegar('menu-rel-bov');
    var pes = await pegar('menu-exp-pes');
    var linhas = pes ? pes.corpo.split('\\n').filter(Boolean) : [];
    var col = linhas.length ? linhas[0].split(';').indexOf('lancado_no_financeiro') : -1;
    return {
      relVendidos: rel ? (rel.corpo.split('\\n').find(function (l) { return /;Vendidos;/.test(l); }) || '') : '',
      col: col,
      colunas: linhas.length > 1 ? linhas.map(function (l) { return l.split(';').length; }) : [],
      porAnimal: linhas.slice(1).map(function (l) {
        var c = l.split(';');
        return c[0] + '=' + (c[col] || '');
      })
    };
  })()`);
  // Mesma função, mesma frase: se alguém reescrever uma das duas, a outra
  // denuncia. Foi assim que o apoio do Resumo foi pego pedindo o nome errado.
  t.conferir('o relatório do contador repete a MESMA frase da tela',
    contabil.declarado.semLancN > 0
      && papelada.relVendidos.indexOf('lançado no Financeiro') >= 0
      && papelada.relVendidos.indexOf('sem lançamento próprio') >= 0
      && papelada.relVendidos.indexOf('por outro valor') >= 0,
    papelada.relVendidos.slice(0, 200));
  t.conferir('e o CSV de pesagens traz a coluna do lançamento',
    papelada.col >= 0, `coluna ${papelada.col}`);
  t.conferir('com um estado por animal: sim, sem lançamento, ou valor diferente',
    papelada.porAnimal.indexOf('102=sem lancamento proprio') >= 0
      && papelada.porAnimal.some(function (x) { return /^103=valor diferente: 9\.000,00$/.test(x); })
      && papelada.porAnimal.indexOf('101=sim') >= 0,
    papelada.porAnimal.join(' · '));
  // Coluna nova é onde a planilha do contador desalinha sem avisar.
  t.conferir('e todas as linhas continuam com o mesmo número de colunas',
    papelada.colunas.length > 1 && papelada.colunas.every(function (c) { return c === papelada.colunas[0]; }),
    papelada.colunas.join('/'));

  // ---------- 5. varredura: as conciliações em fazendas sorteadas ----------
  t.secao(`as conciliações fecham em qualquer fazenda (${QTD.toLocaleString('pt-BR')} sorteios)`);
  const f = await pagina.evaluate(`(function (N) {
    let _s = ${SEMENTE} >>> 0;
    const rnd = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = Math.imul(_s ^ (_s >>> 15), 1 | _s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const ent = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const p2 = x => String(x).padStart(2, '0');
    const falhas = {};
    const regra = (nome, ok, caso) => {
      if (!falhas[nome]) falhas[nome] = ok ? null : (caso == null ? 'sem detalhe' : String(caso));
    };
    const quase = (a, b, tol) => Math.abs(a - b) <= (tol == null ? 1e-6 : tol);
    for (let k = 0; k < N; k++) {
      // --- estoque: a média móvel e as suas propriedades
      items = [{ id: 'i1', name: 'Sal', unit: 'kg' }];
      moves = [];
      const precos = [];
      let saldo = 0;
      const nM = ent(1, 14);
      for (let i = 0; i < nM; i++) {
        const entrada = saldo <= 0 ? true : rnd() < 0.6;
        const q = ent(1, 60);
        const comPreco = entrada && rnd() < 0.8;
        const preco = comPreco ? ent(100, 9000) / 100 : undefined;
        if (comPreco) precos.push(preco);
        moves.push({ id: 'm' + i, itemId: 'i1', type: entrada ? 'entrada' : 'saida',
          qty: q, unitCost: preco, date: '2026-' + p2(ent(1, 12)) + '-' + p2(ent(1, 28)) });
        saldo += entrada ? q : -q;
      }
      const med = avgCostOf('i1');
      regra('só há custo médio quando houve compra com preço',
        (med === null) === (precos.length === 0), med + ' com ' + precos.length + ' preços');
      if (precos.length) {
        // A propriedade que vale para qualquer método honesto de custeio, e que
        // pegou os dois defeitos do próprio conserto.
        regra('o custo médio fica entre o menor e o maior preço pago',
          med >= Math.min.apply(null, precos) - 1e-9 && med <= Math.max.apply(null, precos) + 1e-9,
          med + ' fora de [' + Math.min.apply(null, precos) + ', ' + Math.max.apply(null, precos) + ']');
        regra('o custo médio é positivo e finito',
          med > 0 && Number.isFinite(med), String(med));
        // Com um preço só, a média é esse preço, sempre — não importa quantas
        // entradas e saídas aconteceram no meio.
        if (new Set(precos).size === 1) {
          regra('com um preço só, a média é exatamente esse preço',
            quase(med, precos[0], 1e-9), med + ' vs ' + precos[0]);
        }
      }
      regra('o saldo do estoque não depende do custeio',
        quase(qtyOf('i1'), moves.reduce((x, m) => x + (m.type === 'entrada' ? m.qty : -m.qty), 0)),
        String(qtyOf('i1')));

      // --- os dois livros do rebanho: cabeças e fichas
      animals = []; weighings = []; bovT = []; rebmov = [];
      const nA = ent(0, 12);
      let recebido = 0;
      for (let i = 0; i < nA; i++) {
        const vendido = rnd() < 0.3, morto = !vendido && rnd() < 0.15;
        const preco = vendido ? ent(100000, 900000) / 100 : null;
        const a = { id: 'a' + i, ident: 'T' + i, cat: 'Boi',
          sold: vendido, soldDate: vendido ? '2026-10-20' : null,
          soldPrice: preco, dead: morto, deadDate: morto ? '2026-10-21' : null };
        animals.push(a);
        if (vendido && preco > 0) {
          const tr = { id: 'tv' + i, date: '2026-10-20', type: 'entrada', amount: preco,
            category: 'Venda de gado', notes: a.ident, lock: 'animal' };
          bovT.push(tr); a.linkTrans = tr.id;
          recebido += preco;
        }
      }
      rebmov.push({ id: 'r0', tipo: 'inicial', qtd: nA + ent(0, 20), date: '2026-01-01' });
      recomputarLivros();
      const R = saldoRebanho();
      regra('saldo de cabeças = entradas − saídas, sempre',
        quase(R.saldo, R.entradas - R.saidas), R.saldo + ' vs ' + (R.entradas - R.saidas));
      regra('as saídas somam o lote mais os que têm brinco',
        quase(R.saidas, R.saidasLote + R.vendidosComBrinco + R.mortosComBrinco), String(R.saidas));
      regra('animal vendido E morto conta uma saída só',
        R.vendidosComBrinco + R.mortosComBrinco
          === animals.filter(a => a.sold || a.dead).length,
        R.vendidosComBrinco + '+' + R.mortosComBrinco);
      regra('sem brinco = saldo de cabeças menos as fichas do rebanho',
        quase(R.semBrinco, R.saldo - R.comBrinco), String(R.semBrinco));
      regra('a ficha do rebanho não conta vendido nem morto',
        R.comBrinco === animals.filter(a => !a.sold && !a.dead).length, String(R.comBrinco));
      // Conciliação de dinheiro: a receita lançada é a soma do que as vendas
      // dizem ter recebido. Um lançamento a mais ou a menos aparece aqui.
      const receitaLancada = bovT.filter(x => x.lock === 'animal' && x.type === 'entrada')
        .reduce((x, tr) => x + tr.amount, 0);
      regra('a receita lançada fecha com o recebido das vendas',
        quase(receitaLancada, recebido, 0.01), receitaLancada + ' vs ' + recebido);
      regra('toda venda com preço tem um lançamento, e um só',
        animals.filter(a => a.sold && a.soldPrice > 0).every(a => a.linkTrans
          && bovT.filter(x => x.id === a.linkTrans).length === 1), 'links');
      // A fazenda acima é a SAUDÁVEL: todo vínculo no lugar. Antes de estragar
      // nada, a conciliação tem de ficar CALADA — alarme que toca sozinho em
      // uma fazenda em ordem é alarme que ninguém lê quando é de verdade.
      const sa = conciliacaoDasVendas();
      regra('em fazenda sem defeito nenhum, a conciliação fica calada',
        Math.abs(sa.diferenca) < 0.005 && ressalvasDaConciliacao(sa).length === 0,
        'diferença ' + sa.diferenca + ' · ' + ressalvasDaConciliacao(sa).join(' | '));

      // --- agora o vínculo é estragado DE PROPÓSITO, de todos os jeitos de uma
      // vez, e a conta dos dois lados tem de continuar fechando. É aqui que
      // aparecem as combinações que nenhuma lista de casos pensa sozinha.
      const vend = animals.filter(a => a.sold && !a.dead && a.soldPrice > 0);
      vend.forEach(a => {
        const d = rnd();
        if (d < 0.15) { a.linkTrans = null; }                       // apagado à mão
        else if (d < 0.3) { a.linkTrans = 'nao-existe-' + k; }       // vínculo pendurado
        else if (d < 0.4 && bovT.length) {                           // dividindo com outra
          a.linkTrans = bovT[ent(0, bovT.length - 1)].id;
        } else if (d < 0.5) {                                        // valor editado à mão
          const tr = bovT.find(x => x.id === a.linkTrans);
          if (tr) tr.amount = Math.round(tr.amount * (0.5 + rnd()) * 100) / 100;
        } else if (d < 0.55) {                                       // virado para saída
          const tr = bovT.find(x => x.id === a.linkTrans);
          if (tr) tr.type = 'saida';
        } else if (d < 0.7) {                                        // vendida a prazo
          const tr = bovT.find(x => x.id === a.linkTrans);
          if (tr) { tr.venc = '2026-11-' + p2(ent(1, 28)); tr.pago = rnd() < 0.5; }
        }
      });
      // O órfão às vezes nasce a prazo: é assim que se descobre se a conta do
      // "a receber" está somando lançamento que venda nenhuma reclama.
      if (rnd() < 0.3) bovT.push(Object.assign({ id: 'orf' + k, date: '2026-10-20',
        type: 'entrada', amount: ent(10000, 500000) / 100, category: 'Venda de gado',
        lock: 'animal' }, rnd() < 0.5 ? { venc: '2026-12-10', pago: false } : {}));
      recomputarLivros();

      // As DUAS somas, feitas aqui com as regras que as TELAS usam — e não com
      // as da função que está sendo conferida.
      const c = conciliacaoDasVendas();
      const totalTela = animals.filter(a => a.sold && !a.dead)
        .reduce((x, a) => x + (Number.isFinite(a.soldPrice) ? a.soldPrice : 0), 0);
      const totalLivro = bovT.filter(x => x.lock === 'animal')
        .reduce((x, tr) => x + (tr.type === 'saida' ? -tr.amount : tr.amount), 0);
      regra('o total declarado é o mesmo que o cartão "Total recebido" soma',
        quase(c.total, totalTela, 0.005), c.total + ' vs ' + totalTela);
      regra('o total do livro declarado é o que os lançamentos de venda somam',
        quase(c.noLivro, totalLivro, 0.005), c.noLivro + ' vs ' + totalLivro);
      regra('e a diferença declarada é a subtração dos dois',
        quase(c.diferenca, totalTela - totalLivro, 0.005),
        c.diferenca + ' vs ' + (totalTela - totalLivro));
      // A regra que fecha o laço: fala quando há o que falar, cala quando não
      // há. Há o que falar em dois casos — os dois livros discordam, ou alguma
      // venda está a prazo e o cartão diz "recebido" mesmo assim.
      const fr = ressalvasDaConciliacao(c);
      const aberto = bovT.filter(x => x.lock === 'animal' && x.venc && !x.pago
        && x.type === 'entrada'
        && animals.some(a => a.linkTrans === x.id && a.sold && !a.dead && a.soldPrice > 0)).length;
      regra('há ressalva exatamente quando há o que ressalvar',
        (fr.length > 0) === (Math.abs(totalTela - totalLivro) >= 0.005 || aberto > 0),
        'dif ' + (totalTela - totalLivro) + ' · a prazo ' + aberto + ' · ' + fr.length + ' frase(s)');
      regra('e a conta do que está a prazo é a dos lançamentos em aberto',
        c.aReceber === aberto, c.aReceber + ' vs ' + aberto);
      if (Math.abs(totalTela - totalLivro) >= 0.005) {
        // A primeira frase é a dos dois números: ela tem de citar os dois, e com
        // os mesmos centavos que as telas mostram.
        // fr.length no teste, e não só fr[0]: sem isso, uma fazenda sorteada
        // sem venda nenhuma mas com lançamento órfão derrubava a varredura
        // inteira com "Cannot read properties of undefined" em vez de acusar a
        // falha — e varredura que estoura não conta nada do que vinha depois.
        regra('a primeira frase cita os dois totais, com os centavos das telas',
          fr.length > 0 && fr[0].indexOf(fmtRS(totalTela)) >= 0
            && fr[0].indexOf(fmtRS(totalLivro)) >= 0,
          fr.length ? fr[0] : '(os dois lados discordam e nenhuma frase saiu)');
      }
      regra('nenhuma venda é contada como furo de dois tipos ao mesmo tempo',
        c.semLanc + c.divergentes <= c.n && c.repetidos <= c.n,
        c.semLanc + '+' + c.divergentes + ' de ' + c.n);
    }
    return falhas;
  })(${QTD})`);
  Object.entries(f).forEach(([nome, caso]) =>
    t.conferir(nome, caso === null, caso == null ? `${QTD.toLocaleString('pt-BR')} sorteios` : caso));

  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
