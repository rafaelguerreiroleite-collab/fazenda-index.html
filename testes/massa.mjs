// VARREDURA EM MASSA: AS CONTAS DO APLICATIVO, MILHÕES DE VEZES CADA.
//
// Pedido do dono: "confira contagem de dias, GMD, custo por arroba, todas as
// contagens do app; teste pelo menos 5.000.000 cada função".
//
// O que esta bateria faz de diferente das outras: VOLUME. As varreduras que já
// existem sorteiam centenas ou milhares de fazendas e conferem o percurso
// inteiro, tela inclusive. Esta aqui vai no sentido contrário — entra só nas
// contas, sem tela, e as repete aos milhões, porque defeito de conta costuma
// morar na beirada: o dia que o horário de verão come, a divisão que estoura
// quando o rendimento é 1%, o arredondamento que só aparece quando três pedaços
// são exatamente iguais.
//
// E confere PROPRIEDADE, não fórmula. Conferidor que reimplementa a conta só
// pega erro de digitação: ele foi escrito lendo o código e concorda com ele
// mesmo quando a REGRA está errada. As propriedades aqui valem mesmo que a
// implementação mude inteira amanhã:
//
//   · ida e volta       — desfazer a conta devolve o que entrou;
//   · soma das partes   — o todo é a soma dos pedaços, por todos os caminhos;
//   · monotonia         — mexer para cima não pode fazer descer;
//   · base declarada    — o número que a tela diz usar reproduz o que ela mostra;
//   · faixa             — média fica entre o menor e o maior.
//
// O volume padrão é modesto de propósito: esta bateria entra na bateria
// completa, que roda a cada publicação, e não pode levar meia hora. O número
// grande se pede na hora:
//
//   MASSA=5000000 node testes/rodar.mjs
import { servir, abrirApp, placar } from './apoio.mjs';

const MASSA = Number(process.env.MASSA || 120000);
const SEMENTE = Number(process.env.SEMENTE_MASSA || (Date.now() % 2147483647));
// Blocos: 5 milhões numa chamada só estouraria o tempo do protocolo do
// navegador e não daria sinal nenhum de progresso no meio do caminho.
const BLOCO = Number(process.env.MASSA_BLOCO || 250000);
// Toda varredura roda o MESMO volume, inclusive as que montam rebanho ou
// fazenda a cada sorteio. Medido: 200.000 casos em cada uma das doze levam
// 18 segundos no total, então não há motivo para dar menos a umas do que a
// outras — e "testou 5 milhões" não pode valer só para as contas baratas.

// Sorteador determinístico (splitmix32), o mesmo das outras varreduras: com a
// semente impressa, qualquer falha volta a acontecer igual.
const RNG = `
  let _s = SEMENTE_DO_BLOCO >>> 0;
  const rnd = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = Math.imul(_s ^ (_s >>> 15), 1 | _s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ent = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const num = (lo, hi) => lo + rnd() * (hi - lo);
  // Datas por aritmética de UTC — implementação independente da do aplicativo,
  // que é quem está sendo conferido.
  const BASE = Date.UTC(2015, 0, 1);
  const dataDe = n => new Date(BASE + n * 86400000).toISOString().slice(0, 10);
  const falhas = [];
  const exigir = (nome, ok, detalhe) => { if (!ok && falhas.length < 5) falhas.push(nome + ' :: ' + detalhe); return ok; };
  let erros = 0;
`;

// Roda um corpo de varredura em blocos, somando os resultados.
async function varrer(pagina, total, corpo) {
  let feitas = 0, erros = 0, exemplos = [];
  let bloco = 0;
  while (feitas < total) {
    const quantos = Math.min(BLOCO, total - feitas);
    const semente = (SEMENTE + bloco * 7919) >>> 0;
    const codigo = `(function (QTD) {
      ${RNG.replace('SEMENTE_DO_BLOCO', String(semente))}
      ${corpo}
      return { erros, falhas };
    })(${quantos})`;
    const r = await pagina.evaluate(codigo);
    erros += r.erros;
    if (exemplos.length < 5) exemplos = exemplos.concat(r.falhas).slice(0, 5);
    feitas += quantos;
    bloco++;
  }
  return { feitas, erros, exemplos };
}

const mil = n => n.toLocaleString('pt-BR');

export default async function () {
  const s = await servir();
  // NO FUSO DA FAZENDA, E NÃO EM UTC.
  //
  // A varredura dos dias passou com o defeito do horário de verão DE VOLTA no
  // código — contar da meia-noite em vez do meio-dia — e passou porque o
  // contêiner roda em UTC, onde horário de verão não existe. A conferência era
  // decorativa: cobrava uma coisa que o ambiente tornava impossível de quebrar.
  //
  // Agora roda em America/Sao_Paulo, que é onde a fazenda está e onde o Brasil
  // teve horário de verão até 2019 — datas que seguem vivas nos registros
  // antigos. E uma segunda rodada em Europe/Lisbon, que ainda muda a hora duas
  // vezes por ano, para a defesa valer também para as datas de amanhã.
  const { navegador, pagina, errosJS } = await abrirApp(s.url, { fuso: 'America/Sao_Paulo' });
  const t = placar(`Varredura em massa (${mil(MASSA)} por conta · semente ${SEMENTE})`);
  const relatar = async (nome, total, corpo) => {
    const r = await varrer(pagina, total, corpo);
    t.conferir(`${nome} — ${mil(r.feitas)} casos`, r.erros === 0,
      r.erros ? `${mil(r.erros)} violações · ${r.exemplos.join(' | ')}` : '');
    return r;
  };

  // ======================================================================
  // 1. CONTAGEM DE DIAS
  //
  // É a conta mais usada do aplicativo e a que mais silenciosamente erra: ela
  // aparece no GMD, na projeção, no vencimento, na carência, na agenda e no
  // "há N dias" de cada tela. Um dia a menos num intervalo de 30 muda o GMD em
  // 3,4%, e nada na tela denuncia.
  //
  // O inimigo tem nome: horário de verão. Subtrair dois instantes de
  // meia-noite dá 23 ou 25 horas nas viradas, e o arredondamento transforma
  // isso em um dia a mais ou a menos. Por isso o aplicativo conta ao MEIO-DIA
  // — e é exatamente isso que esta varredura cobra, atravessando todas as
  // viradas de outubro e fevereiro do calendário brasileiro antigo.
  // ======================================================================
  t.secao('1. contagem de dias');
  await relatar('dias: ida e volta, simetria, soma e sempre inteiro', MASSA, `
    for (let i = 0; i < QTD; i++) {
      const n1 = ent(0, 7000), passo = ent(-4000, 4000), passo2 = ent(-4000, 4000);
      const a = dataDe(n1), b = dataDe(n1 + passo), c = dataDe(n1 + passo + passo2);
      const ab = daysBetween(a, b);
      // IDA E VOLTA: andei 'passo' dias no calendário, a conta tem de devolver
      // 'passo'. É aqui que o horário de verão apareceria.
      if (!exigir('ida e volta', ab === passo, a + ' + ' + passo + 'd = ' + b + ' deu ' + ab)) erros++;
      if (!exigir('mesma data dá zero', daysBetween(a, a) === 0, a)) erros++;
      if (!exigir('simetria', daysBetween(b, a) === -ab, a + '/' + b)) erros++;
      if (!exigir('soma pelo meio', daysBetween(a, c) === ab + daysBetween(b, c),
        a + '/' + b + '/' + c)) erros++;
      if (!exigir('sempre inteiro', Number.isInteger(ab), String(ab))) erros++;
    }
  `);
  // As viradas do horário de verão, uma a uma, sem sorteio: se o defeito
  // voltar, ele aparece aqui mesmo que o sorteio tenha azar.
  await relatar('dias: todas as viradas de horário de verão, dia a dia', 1, `
    // Outubro e fevereiro de 2010 a 2019 — o período em que o Brasil teve
    // horário de verão —, atravessando cada dia de cada mês.
    for (let ano = 2010; ano <= 2019; ano++) {
      for (const mes of [10, 2]) {
        for (let d = 1; d <= 28; d++) {
          const ini = new Date(Date.UTC(ano, mes - 1, d)).toISOString().slice(0, 10);
          for (let n = 1; n <= 40; n++) {
            const fim = new Date(Date.UTC(ano, mes - 1, d) + n * 86400000).toISOString().slice(0, 10);
            if (!exigir('virada de horário de verão', daysBetween(ini, fim) === n,
              ini + ' + ' + n + 'd = ' + fim + ' deu ' + daysBetween(ini, fim))) erros++;
          }
        }
      }
    }
  `);

  // ======================================================================
  // 2. ARROBA
  //
  // A arroba tem uma definição só no aplicativo — peso vivo × rendimento ÷ 15
  // — e toda tela chama a mesma função. Estas propriedades valem para qualquer
  // definição que mereça o nome, e por isso sobrevivem a uma mudança de regra.
  // ======================================================================
  t.secao('2. arroba');
  await relatar('arroba: ida e volta, soma das partes e monotonia', MASSA, `
    for (let i = 0; i < QTD; i++) {
      const kg = num(0, 2000), kg2 = num(0, 2000), rend = num(1, 100);
      const a = arrobasDe(kg, rend);
      // IDA E VOLTA: desfazendo a conta volta o peso vivo.
      const volta = a * 15 * 100 / rend;
      if (!exigir('ida e volta', Math.abs(volta - kg) <= 1e-9 * Math.max(1, kg),
        kg + ' @ ' + rend + '% -> ' + a + ' -> ' + volta)) erros++;
      // SOMA DAS PARTES: a arroba de dois lotes é a arroba do lote junto.
      if (!exigir('soma das partes',
        Math.abs(arrobasDe(kg, rend) + arrobasDe(kg2, rend) - arrobasDe(kg + kg2, rend))
          <= 1e-9 * Math.max(1, kg + kg2), kg + '+' + kg2)) erros++;
      if (!exigir('zero kg dá zero @', arrobasDe(0, rend) === 0, String(rend))) erros++;
      // MONOTONIA: mais peso não pode dar menos arroba; mais rendimento também não.
      if (!exigir('mais peso, mais arroba', kg2 > kg ? arrobasDe(kg2, rend) >= a : true,
        kg + '/' + kg2)) erros++;
      const rend2 = num(1, 100);
      if (!exigir('mais rendimento, mais arroba',
        rend2 >= rend ? arrobasDe(kg, rend2) >= a - 1e-12 : true, rend + '/' + rend2)) erros++;
      if (!exigir('nunca negativa com peso positivo', a >= 0, String(a))) erros++;
    }
  `);

  // ======================================================================
  // 3. GMD E PROJEÇÃO
  //
  // O GMD manda em tudo: decide quem vende, quem fica, e quanto vale o
  // rebanho. A propriedade que mais importa é a IDA E VOLTA — se o animal
  // ganhou de w1 a w2 em N dias, projetar com esse GMD a partir de w1 tem de
  // chegar exatamente em w2. Qualquer erro na conta de dias ou na de peso
  // quebra essa volta.
  // ======================================================================
  t.secao('3. GMD e projeção');
  await relatar('GMD: ida e volta, dias conferidos e linearidade', MASSA, `
    for (let i = 0; i < QTD; i++) {
      const n1 = ent(0, 6000), dias = ent(1, 900);
      const d1 = dataDe(n1), d2 = dataDe(n1 + dias);
      const w1 = num(20, 900), w2 = num(20, 1400);
      const gmd = (w2 - w1) / dias;
      const bicho = { id: 'x' };
      // wOf é o que projetar() lê; aqui o rebanho é um animal só.
      animals = [bicho];
      weighings = [{ id: 'w', animalId: 'x', date: d1, weight: w1 }];
      const p = projetar(bicho, gmd, d2);
      if (!exigir('projeta', !!p, d1 + '/' + d2)) { erros++; continue; }
      // IDA E VOLTA: o GMD medido entre duas pesagens reconstrói a segunda.
      if (!exigir('ida e volta do GMD', Math.abs(p.peso - w2) <= 1e-7 * Math.max(1, Math.abs(w2)),
        w1 + ' + ' + gmd + '*' + dias + ' = ' + p.peso + ' esperado ' + w2)) erros++;
      if (!exigir('dias da projeção = contagem de dias', p.dias === daysBetween(d1, d2),
        p.dias + ' vs ' + daysBetween(d1, d2))) erros++;
      if (!exigir('dias nunca negativos', p.dias >= 0, String(p.dias))) erros++;
      if (!exigir('base é a última balança', p.base === w1, p.base + ' vs ' + w1)) erros++;
      if (!exigir('ganho = peso - base', Math.abs(p.ganho - (p.peso - p.base)) <= 1e-9,
        String(p.ganho))) erros++;
      // GMD zero não move o animal, por mais tempo que passe.
      const z = projetar(bicho, 0, d2);
      if (!exigir('GMD zero não move', z && z.peso === w1, z ? String(z.peso) : 'nulo')) erros++;
      // LINEARIDADE: dois GMDs somados movem o que cada um moveria.
      // Peso projetado que daria zero ou negativo não é peso e a função devolve
      // nulo de propósito — nesse caso não há o que comparar.
      const g2 = num(-1, 3);
      const pa = projetar(bicho, gmd, d2), pb = projetar(bicho, gmd + g2, d2);
      if (pa && pb && !exigir('linear no GMD',
        Math.abs((pb.peso - pa.peso) - g2 * p.dias) <= 1e-6 * Math.max(1, Math.abs(g2 * p.dias)),
        String(pb.peso - pa.peso))) erros++;
      // Pesagem com data no futuro não projeta para trás.
      const futuro = projetar(bicho, gmd, dataDe(n1 - ent(1, 500)));
      if (!exigir('data anterior à balança não projeta para trás',
        !futuro || futuro.dias === 0, futuro ? String(futuro.dias) : 'nulo')) erros++;
    }
  `);

  // O vão da projeção — a conta que acabou de ser consertada. O rótulo de dias
  // da tela sai daqui, e ele precisa descrever a projeção que resume.
  await relatar('vão da projeção: as pontas são de verdade e contêm todo mundo',
    MASSA, `
    for (let i = 0; i < QTD; i++) {
      const n0 = ent(0, 5000), hoje = dataDe(n0 + 1200);
      const qtd = ent(1, 12);
      animals = []; weighings = [];
      for (let k = 0; k < qtd; k++) {
        animals.push({ id: 'a' + k });
        // Alguns sem pesagem nenhuma, para o vão ignorá-los.
        if (rnd() < 0.8) weighings.push({ id: 'w' + k, animalId: 'a' + k,
          date: dataDe(n0 + ent(0, 1200)), weight: num(50, 900) });
      }
      const gmd = num(-0.5, 2);
      const v = vaosDaProjecao(animals, gmd, hoje);
      const projs = animals.map(a => projetar(a, gmd, hoje)).filter(Boolean);
      if (!exigir('conta os projetáveis', v.n === projs.length, v.n + ' vs ' + projs.length)) erros++;
      if (!projs.length) {
        if (!exigir('sem projetável, sem vão', v.min === null && v.max === null,
          JSON.stringify(v))) erros++;
        continue;
      }
      const dias = projs.map(p => p.dias);
      // CONTÉM: nenhum animal fica fora do vão declarado.
      if (!exigir('todo animal cabe no vão',
        dias.every(d => d >= v.min && d <= v.max), JSON.stringify(v) + ' vs ' + dias.join(','))) erros++;
      // APERTADO: as pontas são atingidas, e não folgas inventadas — é o que
      // impede trocar o vão por "0 a 9999", que conteria tudo e não diria nada.
      if (!exigir('a ponta de baixo é de algum animal', dias.indexOf(v.min) >= 0,
        String(v.min))) erros++;
      if (!exigir('a ponta de cima é de algum animal', dias.indexOf(v.max) >= 0,
        String(v.max))) erros++;
      if (!exigir('vão ordenado', v.min <= v.max, JSON.stringify(v))) erros++;
    }
  `);

  // ======================================================================
  // 4. CUSTO POR ARROBA
  //
  // A propriedade central é a que o dono confere na calculadora: CUSTO POR DIA
  // × DIAS PARA GANHAR UMA ARROBA = CUSTO DA ARROBA. Se os três números da
  // tela não fecham entre si, um deles está mentindo.
  // ======================================================================
  t.secao('4. custo por arroba');
  await relatar('custo: soma das partes, a conta da calculadora e monotonia',
    MASSA, `
    for (let i = 0; i < QTD; i++) {
      const pc = rnd() < 0.8 ? num(100, 500) : null;
      const pv = rnd() < 0.8 ? num(300, 900) : null;
      custoParams = {
        gmd: rnd() < 0.9 ? num(0.05, 2.2) : null,
        salPct: num(0, 2), salPreco: rnd() < 0.85 ? num(0.5, 12) : null,
        sanidade: rnd() < 0.8 ? num(0, 60) : null,
        mo: rnd() < 0.8 ? num(0, 200) : null,
        terra: rnd() < 0.8 ? num(0, 300) : null,
        rend: rnd() < 0.7 ? num(35, 65) : null,
        rendCompra: rnd() < 0.4 ? num(35, 65) : null,
        rendVenda: rnd() < 0.4 ? num(35, 65) : null,
        pesoCompra: pc, pesoVenda: pv, precoArroba: rnd() < 0.8 ? num(150, 600) : null,
        valorCompra: null
      };
      const c = calcCusto();
      // SOMA DAS PARTES: o custo do dia é exatamente a soma dos quatro pedaços
      // que a tela mostra na composição. Se um sumir, o total some junto.
      const soma = c.salDia + c.sanDia + c.moDia + c.terraDia;
      if (!exigir('custo do dia = soma dos pedaços',
        Math.abs(c.custoDia - soma) <= 1e-9 * Math.max(1, soma),
        c.custoDia + ' vs ' + soma)) erros++;
      if (!exigir('nenhum pedaço negativo',
        c.salDia >= 0 && c.sanDia >= 0 && c.moDia >= 0 && c.terraDia >= 0,
        [c.salDia, c.sanDia, c.moDia, c.terraDia].join(','))) erros++;
      if (c.custoArroba != null) {
        // A CONTA DA CALCULADORA: custo por dia × dias por arroba.
        const diasPorArroba = 1 / c.arrobaDia;
        if (!exigir('custo/dia × dias por @ = custo da @',
          Math.abs(c.custoDia * diasPorArroba - c.custoArroba) <= 1e-9 * Math.max(1, c.custoArroba),
          c.custoDia + ' × ' + diasPorArroba + ' = ' + (c.custoDia * diasPorArroba) +
          ' vs ' + c.custoArroba)) erros++;
        if (!exigir('custo da @ nunca negativo', c.custoArroba > 0, String(c.custoArroba))) erros++;
        // MONOTONIA: encarecer a mão de obra não pode baratear a arroba.
        const antes = c.custoArroba;
        custoParams = Object.assign({}, custoParams, { mo: (custoParams.mo || 0) + num(1, 100) });
        const depois = calcCusto().custoArroba;
        if (!exigir('mais custo, mais custo por @', depois >= antes - 1e-9,
          antes + ' -> ' + depois)) erros++;
      } else {
        // "—" em vez de zero: zero é uma afirmação.
        if (!exigir('sem base, custo da @ é nulo e não zero',
          c.custoArroba === null, String(c.custoArroba))) erros++;
      }
      // O sal pela metade não pode entrar calado na conta.
      if (c.faltaSalPreco && !exigir('sal sem preço é denunciado, não somado',
        c.salDia === 0, String(c.salDia))) erros++;
    }
  `);

  await relatar('simulação: @ produzidas = @ da venda − @ da compra',
    MASSA, `
    for (let i = 0; i < QTD; i++) {
      const pc = num(100, 500), pv = pc + num(1, 500);
      custoParams = {
        gmd: num(0.1, 2), salPct: num(0, 1.5), salPreco: num(1, 10),
        sanidade: num(0, 50), mo: num(0, 150), terra: num(0, 200),
        rend: num(35, 65), rendCompra: rnd() < 0.5 ? num(35, 65) : null,
        rendVenda: rnd() < 0.5 ? num(35, 65) : null,
        pesoCompra: pc, pesoVenda: pv, precoArroba: num(150, 600), valorCompra: num(1000, 9000)
      };
      const c = calcCusto();
      const sim = calcSimulacao(c);
      if (!sim) continue;
      if (!exigir('@ produzidas = venda − compra',
        Math.abs(sim.arrobasProduzidas - (sim.arrobasVenda - sim.arrobasCompra))
          <= 1e-9 * Math.max(1, sim.arrobasVenda), String(sim.arrobasProduzidas))) erros++;
      if (!exigir('dias de engorda positivos', sim.dias > 0, String(sim.dias))) erros++;
      if (!exigir('a @ produzida do topo é a mesma da simulação',
        c.custoArroba == null || sim.custoArrobaProduzida == null ||
        Math.abs(c.custoArroba - sim.custoArrobaProduzida) <= 1e-7 * Math.max(1, c.custoArroba),
        c.custoArroba + ' vs ' + sim.custoArrobaProduzida)) erros++;
      // Ganhar peso não pode reduzir as arrobas produzidas.
      const mais = Object.assign({}, custoParams, { pesoVenda: pv + num(1, 100) });
      const antes = sim.arrobasProduzidas;
      custoParams = mais;
      const sim2 = calcSimulacao(calcCusto());
      if (sim2 && !exigir('mais peso de venda, mais @ produzidas',
        sim2.arrobasProduzidas >= antes - 1e-9, antes + ' -> ' + sim2.arrobasProduzidas)) erros++;
    }
  `);

  // ======================================================================
  // 5. REPARTIÇÃO EM INTEIROS
  //
  // Três pedaços iguais davam 33% + 33% + 33% ao lado de um total de 100%. É o
  // tipo de número que faz o dono desconfiar da tela inteira — com razão.
  // ======================================================================
  t.secao('5. repartição em porcentagens inteiras');
  await relatar('inteiros: somam o total exato e cada um fica a menos de 1 do seu',
    MASSA, `
    for (let i = 0; i < QTD; i++) {
      const n = ent(1, 12), total = ent(0, 100);
      const brutos = [];
      let resto = total;
      for (let k = 0; k < n - 1; k++) { const v = rnd() * resto; brutos.push(v); resto -= v; }
      brutos.push(resto);
      const r = inteirosQueSomam(brutos, total);
      const soma = r.reduce((a, b) => a + b, 0);
      if (!exigir('a soma bate o total EXATO', soma === total, soma + ' vs ' + total)) erros++;
      if (!exigir('mesma quantidade de pedaços', r.length === brutos.length,
        r.length + ' vs ' + brutos.length)) erros++;
      if (!exigir('cada pedaço a menos de 1 do seu valor',
        r.every((v, k) => Math.abs(v - brutos[k]) < 1 + 1e-9),
        r.join(',') + ' vs ' + brutos.map(x => x.toFixed(2)).join(','))) erros++;
      if (!exigir('todos inteiros', r.every(Number.isInteger), r.join(','))) erros++;
    }
  `);

  // ======================================================================
  // 6. FINANCEIRO
  //
  // A regra que já custou caro uma vez: quem manda é o SENTIDO DO DINHEIRO, e
  // não a palavra da categoria. Uma entrada de R$ 7.300 era somada como custo
  // porque a categoria dizia "Ração/insumos".
  //
  // E a soma das partes, por todos os caminhos ao mesmo tempo: o total do
  // livro tem de bater com a soma por categoria, com a soma por sentido e com
  // entradas menos saídas — as três leituras da mesma tela.
  // ======================================================================
  t.secao('6. financeiro');
  await relatar('classificação: o sentido do dinheiro manda, sempre', MASSA, `
    const cats = Object.keys(CLASSIF);
    for (let i = 0; i < QTD; i++) {
      const cat = cats[ent(0, cats.length - 1)];
      if (!exigir('entrada é sempre Receita', classOf(cat, 'entrada') === 'Receita',
        cat + ' -> ' + classOf(cat, 'entrada'))) erros++;
      const saida = classOf(cat, 'saida');
      if (!exigir('saída nunca é Receita', saida !== 'Receita', cat + ' -> ' + saida)) erros++;
      if (!exigir('saída é Custeio ou Investimento',
        saida === 'Custeio' || saida === 'Investimento', cat + ' -> ' + saida)) erros++;
      // Categoria desconhecida não derruba nem inventa Receita.
      const estranha = classOf('categoria-que-nao-existe-' + i, 'saida');
      if (!exigir('categoria desconhecida cai em custo, não em receita',
        estranha !== 'Receita', String(estranha))) erros++;
    }
  `);

  await relatar('soma das partes: total do livro = por categoria = entradas − saídas',
    MASSA, `
    const cats = Object.keys(CLASSIF);
    for (let i = 0; i < QTD; i++) {
      const n = ent(0, 25);
      const livro = [];
      for (let k = 0; k < n; k++) {
        livro.push({ id: 'l' + k, date: dataDe(ent(0, 4000)),
          type: rnd() < 0.5 ? 'entrada' : 'saida',
          amount: Math.round(num(1, 50000) * 100) / 100,
          category: cats[ent(0, cats.length - 1)] });
      }
      const entradas = livro.filter(x => x.type === 'entrada').reduce((s, x) => s + x.amount, 0);
      const saidas = livro.filter(x => x.type === 'saida').reduce((s, x) => s + x.amount, 0);
      // Por categoria, cada uma com o seu sentido.
      const porCat = {};
      livro.forEach(x => {
        const k = x.category + '|' + x.type;
        porCat[k] = (porCat[k] || 0) + x.amount;
      });
      const somaCat = Object.keys(porCat).reduce((s, k) => s + porCat[k], 0);
      const todo = entradas + saidas;
      if (!exigir('a soma por categoria é a soma de tudo',
        Math.abs(somaCat - todo) <= 1e-6 * Math.max(1, todo),
        somaCat + ' vs ' + todo)) erros++;
      // Por classificação contábil, pelo sentido.
      let receita = 0, custeio = 0, invest = 0;
      livro.forEach(x => {
        const c = classOf(x.category, x.type);
        if (c === 'Receita') receita += x.amount;
        else if (c === 'Custeio') custeio += x.amount;
        else invest += x.amount;
      });
      if (!exigir('toda entrada virou receita e nada mais',
        Math.abs(receita - entradas) <= 1e-6 * Math.max(1, entradas),
        receita + ' vs ' + entradas)) erros++;
      if (!exigir('custeio + investimento = as saídas',
        Math.abs(custeio + invest - saidas) <= 1e-6 * Math.max(1, saidas),
        (custeio + invest) + ' vs ' + saidas)) erros++;
      if (!exigir('saldo = entradas − saídas',
        Math.abs((entradas - saidas) - (receita - custeio - invest)) <= 1e-6 * Math.max(1, todo),
        (entradas - saidas) + ' vs ' + (receita - custeio - invest))) erros++;
    }
  `);

  // ======================================================================
  // 7. ESTOQUE
  //
  // Duas contagens que viram dinheiro no relatório: quantas unidades existem e
  // quanto elas custaram. A média móvel já errou aqui duas vezes, nas duas
  // pontas, e foi a propriedade da FAIXA que pegou — média de preços pagos
  // fica sempre entre o menor e o maior deles.
  // ======================================================================
  t.secao('7. estoque');
  await relatar('estoque: saldo = entradas − saídas, e a média fica na faixa dos preços',
    MASSA, `
    for (let i = 0; i < QTD; i++) {
      items = [{ id: 'it', name: 'Item', unit: 'kg' }];
      moves = [];
      const n = ent(1, 14);
      const precos = [];
      for (let k = 0; k < n; k++) {
        const entrada = rnd() < 0.6;
        const temPreco = entrada && rnd() < 0.8;
        const preco = temPreco ? Math.round(num(1, 300) * 100) / 100 : null;
        if (temPreco) precos.push(preco);
        moves.push({ id: 'm' + k, itemId: 'it', date: dataDe(ent(0, 3000)),
          type: entrada ? 'entrada' : 'saida',
          qty: Math.round(num(1, 400) * 100) / 100,
          unitCost: temPreco ? preco : undefined });
      }
      const ent_ = moves.filter(m => m.type === 'entrada').reduce((s, m) => s + m.qty, 0);
      const sai = moves.filter(m => m.type === 'saida').reduce((s, m) => s + m.qty, 0);
      const saldo = qtyOf('it');
      if (!exigir('saldo = entradas − saídas',
        Math.abs(saldo - (ent_ - sai)) <= 1e-6 * Math.max(1, ent_),
        saldo + ' vs ' + (ent_ - sai))) erros++;
      const media = avgCostOf('it');
      if (!precos.length) {
        if (!exigir('sem preço nenhum, não há média — e não é zero',
          media === null, String(media))) erros++;
      } else {
        const lo = Math.min.apply(null, precos), hi = Math.max.apply(null, precos);
        // FAIXA: a média de preços pagos vive entre o menor e o maior deles.
        // Nenhuma implementação honesta escapa disso.
        if (!exigir('média entre o menor e o maior preço pago',
          media === null || (media >= lo - 1e-6 && media <= hi + 1e-6),
          media + ' fora de [' + lo + ',' + hi + ']')) erros++;
        if (!exigir('média positiva e finita',
          media === null || (Number.isFinite(media) && media > 0), String(media))) erros++;
        if (precos.length === 1 && !exigir('comprando a um preço só, a média é ele',
          media === null || Math.abs(media - precos[0]) <= 1e-6,
          media + ' vs ' + precos[0])) erros++;
      }
    }
  `);

  // Os dois casos que a varredura de 5.000.000 achou, guardados inteiros.
  //
  // Eles apareceram 3 vezes em cinco milhões de sorteios — a bateria de todo
  // dia roda 120.000 e não os veria nunca. Sorteio acha o defeito uma vez;
  // quem impede a volta dele é o caso guardado.
  //
  // O mecanismo: a saída que esvazia o estoque EXATAMENTE deixa uma migalha de
  // ponto flutuante no lugar do zero, e o custo médio virava a razão entre duas
  // migalhas. No segundo caso, um item comprado só a R$ 122,80 valia R$ 128,00.
  t.secao('casos guardados: a migalha que sobra quando o estoque zera');
  const guardados = await pagina.evaluate(() => {
    const casos = [
      { nome: 'entrada única consumida até o fim', preco: 122.8, moves: [
        { d: '2015-02-28', t: 'saida', q: 256.78 },
        { d: '2015-04-21', t: 'entrada', q: 399.62, c: 122.8 },
        { d: '2018-06-01', t: 'saida', q: 117.28 },
        { d: '2020-12-25', t: 'saida', q: 67.26 },
        { d: '2022-10-09', t: 'entrada', q: 53.23 },
        { d: '2022-10-24', t: 'saida', q: 268.31 }] },
      { nome: 'seis compras e o estoque esvaziado', lo: 44.1, hi: 234.59, moves: [
        { d: '2015-01-25', t: 'entrada', q: 143.29, c: 44.1 },
        { d: '2015-02-06', t: 'entrada', q: 40.91, c: 124.14 },
        { d: '2015-03-07', t: 'saida', q: 393.89 },
        { d: '2015-07-18', t: 'saida', q: 223.34 },
        { d: '2016-06-16', t: 'entrada', q: 53, c: 207.21 },
        { d: '2016-10-27', t: 'entrada', q: 228.66, c: 234.59 },
        { d: '2016-11-17', t: 'saida', q: 191.02 },
        { d: '2016-11-29', t: 'saida', q: 340.54 },
        { d: '2017-03-28', t: 'entrada', q: 199.74, c: 137.88 },
        { d: '2017-05-01', t: 'entrada', q: 144.84 },
        { d: '2018-10-26', t: 'saida', q: 122.66 },
        { d: '2020-08-01', t: 'saida', q: 98.05 },
        { d: '2020-09-27', t: 'entrada', q: 176.72, c: 179.49 },
        { d: '2020-09-29', t: 'saida', q: 300.59 }] }
    ];
    return casos.map(c => {
      items = [{ id: 'it', name: 'Item', unit: 'kg' }];
      moves = c.moves.map((m, i) => ({ id: 'm' + i, itemId: 'it', date: m.d,
        type: m.t, qty: m.q, unitCost: m.c }));
      const precos = c.moves.filter(m => Number.isFinite(m.c)).map(m => m.c);
      return { nome: c.nome, media: avgCostOf('it'),
        lo: Math.min.apply(null, precos), hi: Math.max.apply(null, precos) };
    });
  });
  guardados.forEach(g => {
    t.conferir(`${g.nome}: a média fica na faixa dos preços pagos`,
      g.media === null || (g.media >= g.lo - 1e-6 && g.media <= g.hi + 1e-6),
      `R$ ${g.media} · faixa R$ ${g.lo} a R$ ${g.hi}`);
  });

  // ======================================================================
  // 8. O REBANHO INTEIRO
  //
  // A ponta final: as contas do rebanho em cima de um rebanho sorteado, com a
  // regra que o comparativo existe para proteger — a média ponderada do GMD
  // fica entre o menor e o maior GMD individual. Troca de população não pode
  // virar ganho.
  // ======================================================================
  t.secao('8. rebanho');
  await relatar('rebanho: GMD do rebanho na faixa dos individuais, valor fecha com as arrobas',
    MASSA, `
    for (let i = 0; i < QTD; i++) {
      const n0 = ent(0, 4000);
      const qtd = ent(2, 10);
      animals = []; weighings = [];
      const dIni = dataDe(n0), dFim = dataDe(n0 + ent(15, 400));
      const gmds = [];
      for (let k = 0; k < qtd; k++) {
        animals.push({ id: 'a' + k });
        const w1 = num(80, 500), w2 = w1 + num(-30, 220);
        weighings.push({ id: 'p' + k, animalId: 'a' + k, date: dIni, weight: w1 });
        weighings.push({ id: 'q' + k, animalId: 'a' + k, date: dFim, weight: w2 });
        gmds.push((w2 - w1) / daysBetween(dIni, dFim));
      }
      settings.yield = num(30, 70);
      custoParams = Object.assign({}, custoParams, { precoArroba: num(150, 600) });
      const g = gmdMedidoDoRebanho();
      if (g != null) {
        const lo = Math.min.apply(null, gmds), hi = Math.max.apply(null, gmds);
        // FAIXA: média ponderada nunca escapa das pontas.
        if (!exigir('GMD do rebanho entre o menor e o maior individual',
          g >= lo - 1e-7 && g <= hi + 1e-7, g + ' fora de [' + lo + ',' + hi + ']')) erros++;
      }
      const vr = valorDoRebanho(NaN);
      if (vr) {
        // BASE DECLARADA: o valor que a tela mostra sai das arrobas e do preço
        // que ela diz ter usado.
        if (vr.valor != null && !exigir('valor = arrobas × preço declarado',
          Math.abs(vr.valor - vr.arrobas * vr.preco) <= 1e-6 * Math.max(1, vr.valor),
          vr.valor + ' vs ' + (vr.arrobas * vr.preco))) erros++;
        if (!exigir('arrobas do rebanho = a conta única da arroba',
          Math.abs(vr.arrobas - arrobasDe(vr.kg, vr.rend)) <= 1e-9 * Math.max(1, vr.arrobas),
          vr.arrobas + ' vs ' + arrobasDe(vr.kg, vr.rend))) erros++;
        if (!exigir('o rendimento declarado é o do Rebanho',
          vr.rend === settings.yield, vr.rend + ' vs ' + settings.yield)) erros++;
        if (vr.temProjecao && !exigir('ganho estimado = arrobas de hoje − arrobas da balança',
          Math.abs(vr.ganhoArrobas - (vr.arrobasHoje - vr.arrobas)) <= 1e-9 * Math.max(1, Math.abs(vr.ganhoArrobas)),
          String(vr.ganhoArrobas))) erros++;
        if (!exigir('conta todos os pesados e nenhum a mais',
          vr.n + vr.semPeso === animals.filter(noRebanho).length,
          vr.n + '+' + vr.semPeso + ' vs ' + animals.filter(noRebanho).length)) erros++;
      }
    }
  `);

  // ======================================================================
  // 9. OS DIAS NUM FUSO QUE AINDA MUDA A HORA
  //
  // O Brasil parou com o horário de verão em 2019, então em São Paulo as datas
  // novas não atravessam mais nenhuma virada. Lisboa muda duas vezes por ano,
  // todo ano — e um backup aberto em viagem, ou um aparelho com o fuso errado,
  // cai exatamente nesse caso. A conta dos dias tem de ser a mesma.
  // ======================================================================
  // ======================================================================
  // 9. OS DIAS EM FUSOS QUE MEXEM NO RELÓGIO
  //
  // A primeira versão desta varredura rodava em UTC e PASSOU com o defeito do
  // horário de verão devolvido ao código. Era conferência decorativa: cobrava
  // algo que o ambiente tornava impossível de quebrar.
  //
  // Medindo de verdade, apareceu outra coisa: o horário de verão nunca foi o
  // perigo — o Math.round absorve a hora. O perigo é o DIA que some. Apia
  // pulou 30/12/2011 inteiro ao trocar de lado da linha internacional, e a
  // conta antiga errava 1.018 de 20.000 intervalos ali.
  //
  // Cada fuso aqui existe por um motivo: São Paulo é onde a fazenda está;
  // Lisboa ainda muda a hora duas vezes por ano; Lord Howe muda meia hora, e
  // não uma; Santiago muda no meio do verão do outro hemisfério; Apia perdeu
  // um dia de calendário.
  // ======================================================================
  t.secao('9. os dias em fusos que mexem no relógio');
  const FUSOS = ['Europe/Lisbon', 'Australia/Lord_Howe', 'America/Santiago', 'Pacific/Apia'];
  let errosFuso = [];
  for (const fuso of FUSOS) {
    const aba = await abrirApp(s.url, { fuso });
    const r = await varrer(aba.pagina, MASSA, `
      for (let i = 0; i < QTD; i++) {
        const n1 = ent(0, 14000), passo = ent(-6000, 6000);
        const a = dataDe(n1), b = dataDe(n1 + passo);
        if (!exigir('ida e volta', daysBetween(a, b) === passo,
          a + ' + ' + passo + 'd = ' + b + ' deu ' + daysBetween(a, b))) erros++;
        if (!exigir('simetria', daysBetween(b, a) === -daysBetween(a, b), a + '/' + b)) erros++;
      }
    `);
    t.conferir(`dias em ${fuso} — ${mil(r.feitas)} casos`, r.erros === 0,
      r.erros ? `${mil(r.erros)} violações · ${r.exemplos.join(' | ')}` : '');
    // E o dia que sumiu, atravessado de propósito, sem depender de sorte.
    const r2 = await varrer(aba.pagina, 1, `
      for (const marco of ['2011-12-25', '2011-12-29', '2011-12-30', '2011-12-31',
                           '2012-01-02', '2019-02-10', '2018-10-28', '2035-03-28']) {
        for (let n = -60; n <= 60; n++) {
          const fim = new Date(Date.parse(marco + 'T00:00:00Z') + n * 86400000)
            .toISOString().slice(0, 10);
          if (!exigir('marco', daysBetween(marco, fim) === n,
            marco + ' + ' + n + 'd = ' + fim + ' deu ' + daysBetween(marco, fim))) erros++;
        }
      }
    `);
    t.conferir(`e as viradas conhecidas de ${fuso}, dia a dia`, r2.erros === 0,
      r2.erros ? `${mil(r2.erros)} violações · ${r2.exemplos.join(' | ')}` : '');
    errosFuso = errosFuso.concat(aba.errosJS);
    await aba.navegador.close();
  }

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0 && errosFuso.length === 0, errosJS.concat(errosFuso).join(' | '));
  const falhas = t.fim(errosJS.concat(errosFuso));
  await navegador.close(); await s.fechar();
  return falhas;
}
