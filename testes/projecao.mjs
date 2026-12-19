// Peso projetado por animal, a partir de um GMD informado à mão.
//
// O cartão pontilhado do topo já dizia onde o rebanho estaria hoje. O que
// faltava era a mesma resposta POR ANIMAL, na linha de cada um — que é o
// número que se usa para escolher quem sai do lote.
//
// A regra que este arquivo existe para proteger: o cartão e as linhas mostram
// o MESMO número, em dois lugares da mesma tela. São duas leituras da mesma
// conta, e se a conta estiver escrita duas vezes no código, um dia uma delas
// muda sozinha e não há nada na tela que denuncie qual das duas está mentindo.
// Por isso a soma das linhas tem de fechar com o cartão, sempre.
import { servir, abrirApp, placar } from './apoio.mjs';

const MONTAR = () => {
  animals = [
    { id: 'a1', ident: 'BR001', cat: 'Novilha' },
    { id: 'a2', ident: 'BR002', cat: 'Novilha' },
    { id: 'a3', ident: 'BR003', cat: 'Novilha' },
    { id: 'a4', ident: 'BR004', cat: 'Novilha' },   // nunca pesado
    { id: 'a5', ident: 'BR005', cat: 'Novilha' }    // pesagem com data no futuro
  ];
  weighings = [
    // Pesados em dias DIFERENTES de propósito: é o caso que o peso médio não
    // resolve, e o motivo de a projeção ser feita animal por animal.
    { id: 'w1', animalId: 'a1', date: '2026-08-01', weight: 300 },
    { id: 'w2', animalId: 'a2', date: '2026-09-01', weight: 400 },
    { id: 'w3', animalId: 'a3', date: '2026-09-30', weight: 500 },
    { id: 'w5', animalId: 'a5', date: '2027-01-01', weight: 250 }
  ];
  items = []; moves = []; bovT = []; avT = []; gerT = [];
  tab = 'bovinos'; seg = 'rebanho';
  $('bov-sort').value = 'ident-asc'; bovSort = 'ident-asc';
  render();
};

const pesoDaLinha = ident => {
  const el = [...document.querySelectorAll('#animal-list [data-animal]')]
    .find(e => e.querySelector('.item-title').textContent === ident);
  const est = el && el.querySelector('.est-linha');
  return est ? est.textContent.trim() : null;
};

async function estimar(pagina, valor) {
  await pagina.evaluate(v => {
    $('bov-gmd-sim').value = v;
    $('bov-gmd-sim').dispatchEvent(new Event('input'));
  }, valor);
  await pagina.waitForTimeout(150);
}

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url);
  await pagina.setViewportSize({ width: 390, height: 844 });
  const t = placar('Peso projetado por animal');
  await pagina.evaluate(`(${MONTAR.toString()})()`);

  // ---------- sem estimativa, nada muda ----------
  t.secao('sem GMD informado');
  await estimar(pagina, '');
  const semEst = await pagina.evaluate(`(${pesoDaLinha.toString()})('BR001')`);
  t.conferir('nenhuma linha ganha peso projetado', semEst === null, String(semEst));

  // ---------- a conta ----------
  t.secao('a conta de cada animal');
  const conta = await pagina.evaluate(() => {
    // Congela "hoje" para a conta poder ser conferida no braço.
    const hoje = '2026-10-30';
    const ver = id => {
      const p = projetar(animals.find(x => x.id === id), 0.5, hoje);
      return p ? { peso: p.peso, dias: p.dias, ganho: p.ganho } : null;
    };
    return { a1: ver('a1'), a2: ver('a2'), a3: ver('a3'), a4: ver('a4'), a5: ver('a5'),
      semGmd: projetar(animals[0], NaN, hoje) };
  });
  // 01/08 → 30/10 = 90 dias · 300 + 0,5×90 = 345
  t.conferir('projeta da última balança DE CADA ANIMAL',
    conta.a1 && conta.a1.dias === 90 && conta.a1.peso === 345,
    conta.a1 && `${conta.a1.dias}d · ${conta.a1.peso} kg`);
  // 01/09 → 30/10 = 59 dias · 400 + 29,5 = 429,5
  t.conferir('cada um com os dias dele, não com a média',
    conta.a2 && conta.a2.dias === 59 && conta.a2.peso === 429.5,
    conta.a2 && `${conta.a2.dias}d · ${conta.a2.peso} kg`);
  t.conferir('o ganho é a diferença para a última pesagem',
    conta.a1 && conta.a1.ganho === 45, conta.a1 && String(conta.a1.ganho));
  t.conferir('animal nunca pesado não é projetado', conta.a4 === null);
  t.conferir('sem GMD informado não há projeção', conta.semGmd === null);
  // Pesagem digitada com data no futuro não pode projetar para TRÁS e inventar
  // um animal mais leve do que a balança disse.
  t.conferir('pesagem com data no futuro não anda para trás',
    conta.a5 && conta.a5.dias === 0 && conta.a5.peso === 250,
    conta.a5 && `${conta.a5.dias}d · ${conta.a5.peso} kg`);

  // ---------- na tela ----------
  t.secao('na linha de cada animal');
  await estimar(pagina, '0,500');
  const naTela = await pagina.evaluate(`(function(){
    const pesoDaLinha = ${pesoDaLinha.toString()};
    return { um: pesoDaLinha('BR001'), quatro: pesoDaLinha('BR004'),
      quantas: document.querySelectorAll('#animal-list .est-linha').length };
  })()`);
  // A linha da SIMULAÇÃO passou a dizer com que GMD ela foi feita. Sem isso
  // eram dois pesos de hoje na mesma linha — o do ritmo medido do animal e o
  // do GMD digitado — sem nada distinguindo um do outro.
  t.conferir('a linha mostra o peso projetado e com que GMD',
    /kg a GMD/.test(naTela.um || ''), naTela.um);
  t.conferir('o animal sem pesagem não ganha linha nenhuma', naTela.quatro === null);
  t.conferir('uma linha para cada animal projetável', naTela.quantas === 4, String(naTela.quantas));

  // ---------- o cartão e as linhas contam a mesma coisa ----------
  // É o ponto do arquivo: a mesma conta aparece em dois lugares da tela.
  t.secao('cartão e linhas não podem discordar');
  const bate = await pagina.evaluate(() => {
    const hoje = todayISO();
    const daLinha = [...document.querySelectorAll('#animal-list [data-animal]')]
      .map(e => {
        const est = e.querySelector('.est-linha');
        // O número ANTES do "kg": o texto traz também o GMD, e varrer todos
        // os dígitos da linha colava os dois num número que não existe.
        const m = est && est.textContent.match(/([\d.,]+)\s*kg/);
        return m ? parseFloat(m[1].replace(/\./g, '').replace(',', '.')) : null;
      }).filter(Number.isFinite);
    const projetados = animals.filter(noRebanho)
      .map(a => projetar(a, 0.5, hoje)).filter(Boolean).map(p => p.peso);
    const medio = projetados.reduce((s, p) => s + p, 0) / projetados.length;
    // O cartão mostra o peso médio estimado, arredondado para quilo inteiro.
    // O ponto no número é separador de milhar do português, não decimal.
    const bruto = ($('bov-stats-est').textContent.match(/([\d.]+)\s*kg/) || [])[1];
    const doCartao = bruto == null ? null : parseInt(bruto.replace(/\./g, ''), 10);
    return { nLinhas: daLinha.length, nProjetados: projetados.length,
      medioCalculado: Math.round(medio), doCartao,
      // Cada linha da tela tem de ser exatamente o que a conta devolve.
      iguais: daLinha.every((v, i) => Math.abs(v - Math.round(projetados[i])) < 0.51) };
  });
  t.conferir('a tela projeta exatamente os animais que a conta projeta',
    bate.nLinhas === bate.nProjetados, `${bate.nLinhas} vs ${bate.nProjetados}`);
  t.conferir('cada linha é o número que a conta devolve', bate.iguais);
  t.conferir('e o peso médio do cartão é a média das linhas',
    bate.doCartao === bate.medioCalculado, `cartão ${bate.doCartao} · linhas ${bate.medioCalculado}`);

  // ---------- GMD negativo ----------
  // Informar um GMD negativo é legítimo: seca, e o lote perdendo peso.
  t.secao('GMD negativo');
  await estimar(pagina, '-0,200');
  const neg = await pagina.evaluate(`(function(){
    const pesoDaLinha = ${pesoDaLinha.toString()};
    return pesoDaLinha('BR003');
  })()`);
  t.conferir('projeta para baixo sem quebrar', /kg a GMD/.test(neg || ''), neg);
  // Um GMD negativo absurdo zeraria o animal, e peso zero ou negativo não é
  // peso. Quem foi pesado HOJE não se move com GMD nenhum — zero dia vezes
  // qualquer coisa é zero —, e esse continua aparecendo, que é o certo.
  await estimar(pagina, '-99');
  const absurdo = await pagina.evaluate(() => {
    const vistos = [...document.querySelectorAll('#animal-list .est-linha')]
      .map(e => parseFloat(e.textContent.replace(/[^\d,-]/g, '').replace(',', '.')));
    // Conferido contra a PRÓPRIA conta, não contra a data de hoje: amarrar o
    // teste ao calendário o fazia passar num dia e falhar no seguinte, com um
    // número diferente a cada vez — foi exatamente o que aconteceu.
    const sobrevivem = animals.filter(noRebanho)
      .map(a => projetar(a, -99, todayISO())).filter(Boolean);
    return { vistos, sobrevivem: sobrevivem.length,
      positivos: sobrevivem.every(p => p.peso > 0) };
  });
  t.conferir('nenhum peso projetado sai zerado ou negativo',
    absurdo.vistos.every(v => v > 0) && absurdo.positivos, absurdo.vistos.join(','));
  t.conferir('a tela mostra exatamente os que sobraram da conta',
    absurdo.vistos.length === absurdo.sobrevivem,
    `${absurdo.vistos.length} linhas · ${absurdo.sobrevivem} projetáveis`);

  // ---------- o rótulo de dias tem de reproduzir o ganho ----------
  //
  // Perguntado pelo dono de onde saía o valor da arroba, a conferência da tela
  // dele na calculadora não fechou: o cartão dizia "Ganho em 39 dias" e o ganho
  // mostrado precisava de mais dias do que isso para existir.
  //
  // A causa: 39 eram os dias desde a pesagem mais recente DO REBANHO, enquanto
  // a projeção soma cada animal a partir da última balança DELE. Quem ficou de
  // fora da última rodada vinha de muito mais longe. Medido na v120, com um
  // animal pesado há 39 dias e outro há 100: ganho de 55,6 kg sob um rótulo que
  // produz 31,2 kg — 78% a mais do que a base declarada explica.
  //
  // A conferência é de PROPRIEDADE: o ganho que a tela mostra tem de nascer da
  // base que ela declara. Ela não sabe como o rótulo é montado e continua
  // valendo se a implementação mudar.
  t.secao('o rótulo de dias reproduz o ganho que a tela mostra');
  // O bloco do valor só escreve a base quando há preço da arroba — sem ele a
  // tela pede o preço, e com razão. É de lá que vem o segundo rótulo de dias.
  await pagina.evaluate(() => { custoParams.precoArroba = 400; settings.yield = 50; });
  await estimar(pagina, '0,500');
  const rotulo = await pagina.evaluate(() => {
    const hoje = todayISO();
    const ativos = animals.filter(noRebanho);
    const projs = ativos.map(a => projetar(a, 0.5, hoje)).filter(Boolean);
    const dias = projs.map(p => p.dias);
    const cab = document.getElementById('bov-est-cab').textContent;
    const cartao = document.getElementById('bov-stats-est').textContent;
    const valor = document.getElementById('bov-valor').textContent;
    const nums = s => (s.match(/Ganho em ([\d]+) a ([\d]+) dias/) || []).slice(1).map(Number);
    return {
      cab: cab.replace(/\s+/g, ' '), cartao: cartao.replace(/\s+/g, ' '),
      valor: valor.replace(/\s+/g, ' '),
      rotuloMin: nums(cartao)[0], rotuloMax: nums(cartao)[1],
      diasMin: Math.min(...dias), diasMax: Math.max(...dias),
      ganhoKg: projs.reduce((s, p) => s + p.ganho, 0), n: projs.length
    };
  });
  // Os animais deste cenário foram pesados em dias diferentes de propósito, e
  // é justamente aí que um número só mente.
  t.conferir('com balanças em dias diferentes, o rótulo mostra o vão, não um número só',
    Number.isFinite(rotulo.rotuloMin) && rotulo.rotuloMax > rotulo.rotuloMin,
    rotulo.cartao.slice(0, 110));
  t.conferir('as pontas do vão são as pontas de verdade da projeção',
    rotulo.rotuloMin === rotulo.diasMin && rotulo.rotuloMax === rotulo.diasMax,
    `rótulo ${rotulo.rotuloMin}–${rotulo.rotuloMax} · real ${rotulo.diasMin}–${rotulo.diasMax}`);
  // A propriedade que pega o defeito: o ganho cabe dentro do vão declarado, e
  // NÃO caberia dentro de uma ponta só.
  t.conferir('o ganho mostrado cabe dentro do vão declarado',
    rotulo.ganhoKg >= 0.5 * rotulo.rotuloMin * rotulo.n - 1e-6 &&
    rotulo.ganhoKg <= 0.5 * rotulo.rotuloMax * rotulo.n + 1e-6,
    `${rotulo.ganhoKg.toFixed(1)} kg · vão dá de ` +
    `${(0.5 * rotulo.rotuloMin * rotulo.n).toFixed(1)} a ${(0.5 * rotulo.rotuloMax * rotulo.n).toFixed(1)} kg`);
  t.conferir('e NÃO sairia da ponta curta sozinha — que era o rótulo antigo',
    Math.abs(rotulo.ganhoKg - 0.5 * rotulo.diasMin * rotulo.n) > 1e-6,
    `${rotulo.ganhoKg.toFixed(1)} kg contra ${(0.5 * rotulo.diasMin * rotulo.n).toFixed(1)} kg`);
  // Dois lugares, uma conta: o bloco do valor dizia 100 dias enquanto o cartão
  // dizia 39, na mesma tela, para a mesma projeção.
  t.conferir('o bloco do valor declara o MESMO vão que o cartão',
    rotulo.valor.indexOf(`${rotulo.diasMin} a ${rotulo.diasMax} dias`) >= 0,
    rotulo.valor.slice(0, 200));
  t.conferir('e o cabeçalho da estimativa também',
    rotulo.cab.indexOf(`${rotulo.diasMin} a ${rotulo.diasMax} dias`) >= 0, rotulo.cab);

  // Rebanho pesado todo no mesmo dia: aí o vão É um número só, e a conta fecha
  // exatamente. Sem isto, trocar o rótulo por "0 a 9999 dias" passaria.
  const mesmoDia = await pagina.evaluate(() => {
    const hoje = todayISO();
    const d = new Date(hoje + 'T12:00'); d.setDate(d.getDate() - 20);
    const vinte = d.toISOString().slice(0, 10);
    animals = [{ id: 'm1', ident: 'M1' }, { id: 'm2', ident: 'M2' }];
    weighings = [{ id: 'q1', animalId: 'm1', date: vinte, weight: 300 },
                 { id: 'q2', animalId: 'm2', date: vinte, weight: 320 }];
    $('bov-gmd-sim').value = '0,500';
    render();
    const projs = animals.map(a => projetar(a, 0.5, hoje)).filter(Boolean);
    return { cartao: document.getElementById('bov-stats-est').textContent.replace(/\s+/g, ' '),
      ganhoKg: projs.reduce((s, p) => s + p.ganho, 0), n: projs.length };
  });
  t.conferir('todos pesados no mesmo dia: o rótulo é um número só',
    / 20 dia\(s\)/.test(mesmoDia.cartao), mesmoDia.cartao.slice(0, 110));
  t.conferir('e aí o ganho sai exato da base declarada',
    Math.abs(mesmoDia.ganhoKg - 0.5 * 20 * mesmoDia.n) < 1e-6,
    `${mesmoDia.ganhoKg} kg · declarado ${0.5 * 20 * mesmoDia.n} kg`);

  await pagina.evaluate(`(${MONTAR.toString()})()`);
  await estimar(pagina, '');
  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.join(' | '));

  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
