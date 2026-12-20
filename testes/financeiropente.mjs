// PENTE FINO NO FINANCEIRO: ENTRADA, SAÍDA, CÁLCULO, DATA, A PAGAR, A RECEBER.
//
// Pedido do dono: "parte financeiro passar varredura pente fino. Não pode
// haver erros: entrada, saídas, cálculos, datas" e "contas a pagar e a
// receber".
//
// O que esta bateria faz de diferente: ela não confere NÚMERO, confere
// PROPRIEDADE. Conferidor que reimplementa a fórmula só pega erro de
// digitação — ele foi escrito lendo o código e concorda com ele mesmo quando a
// REGRA está errada, inclusive com a regra errada de quem está consertando.
// Já aconteceu neste repositório: seis conferências somavam as pesagens à mão
// e concordaram com a tela enquanto ela mostrava o peso velho.
//
// As propriedades aqui valem mesmo que a implementação mude inteira amanhã:
//
//   · saldo = receitas − custos, em todo regime e todo período;
//   · a soma das partes dá o todo, por TODOS os caminhos ao mesmo tempo
//     (atividades, naturezas, categorias, livros isolados);
//   · competência e vencimento enxergam o MESMO conjunto — só muda a data;
//   · caixa = competência menos o que ainda não passou pelo caixa;
//   · a soma das parcelas dá o total digitado, ao centavo;
//   · a parcela k cai k meses à frente, e nunca num dia que não existe;
//   · A pagar só tem saída devendo, A receber só tem entrada devendo;
//   · dar baixa move o dinheiro para o caixa e NÃO mexe na competência.
//
// O volume padrão é modesto porque esta bateria roda a cada publicação. O
// número grande se pede na hora:  FIN=200000 node testes/rodar.mjs
import { servir, abrirApp, placar } from './apoio.mjs';

const FIN = Number(process.env.FIN || 2000);
const SEMENTE_FIN = Number(process.env.SEMENTE_FIN || 20261220);

export default async function () {
  const t = placar(`Pente fino no financeiro (${FIN.toLocaleString('pt-BR')} fazendas sorteadas · semente ${SEMENTE_FIN})`);
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url, { fuso: 'America/Sao_Paulo' });
  await pagina.setViewportSize({ width: 390, height: 844 });

  // ============ 1. AS SOMAS, AOS MILHARES DE FAZENDAS SORTEADAS ============
  t.secao('1. entrada, saída e as somas — em todo regime e todo período');
  const massa = await pagina.evaluate(([rodadas, semente0]) => {
    let semente = semente0;
    const rnd = () => { semente = (semente * 1103515245 + 12345) & 0x7fffffff; return semente / 0x7fffffff; };
    const esc = a => a[Math.floor(rnd() * a.length)];
    const dinheiro = () => Math.round(rnd() * 500000) / 100;
    const CATS_SAIDA = ['Ração/insumos', 'Sal mineral', 'Mão de obra', 'Energia elétrica',
      'Benfeitorias', 'Equipamentos', 'Medicamentos', 'Combustível', 'Impostos/Funrural', ''];
    const CATS_ENTRADA = ['Venda de gado', 'Pagamento Seara', 'Venda de cama', 'Outros', ''];
    const z = n => String(n).padStart(2, '0');
    const dataQualquer = () => `${2025 + Math.floor(rnd() * 3)}-${z(1 + Math.floor(rnd() * 12))}-${z(1 + Math.floor(rnd() * 28))}`;
    const PERIODOS = ['this-month', 'last-month', 'this-year', 'all'];
    const REGIMES = ['competencia', 'caixa', 'vencimento'];
    const quase = (a, b) => Math.abs(a - b) < 0.005;
    const falhas = {};
    const reg = (nome, detalhe, cenario) => {
      if (!falhas[nome]) falhas[nome] = { n: 0, exemplo: detalhe, cenario };
      falhas[nome].n++;
    };
    let combinacoes = 0;

    for (let r = 0; r < rodadas; r++) {
      const n = 1 + Math.floor(rnd() * 9);
      const feitos = [];
      const porLivro = { bov: [], av: [], ger: [] };
      for (let i = 0; i < n; i++) {
        const livro = esc(['bov', 'av', 'ger']);
        const tipo = rnd() < 0.35 ? 'entrada' : 'saida';
        const x = { id: 'f' + r + '_' + i, date: dataQualquer(), type: tipo, amount: dinheiro(),
          category: tipo === 'entrada' ? esc(CATS_ENTRADA) : esc(CATS_SAIDA) };
        const sorte = rnd();
        if (sorte < 0.3) {
          x.venc = dataQualquer();
          if (rnd() < 0.5) { x.pago = true; if (rnd() < 0.6) x.pagoEm = dataQualquer(); }
        } else if (sorte < 0.45) {
          x.venc = dataQualquer(); x.grupo = 'g' + r + '_' + i;
          x.parcela = 1 + Math.floor(rnd() * 6); x.parcelas = x.parcela + Math.floor(rnd() * 4);
          if (rnd() < 0.4) x.pago = true;
        }
        feitos.push(x); porLivro[livro].push(x);
      }
      bovT = porLivro.bov; avT = porLivro.av; gerT = porLivro.ger;
      animals = []; weighings = []; items = []; moves = []; rebmov = [];
      recomputarLivros();
      const cen = () => JSON.stringify(feitos).slice(0, 600);

      REGIMES.forEach(regime => PERIODOS.forEach(period => {
        combinacoes++;
        const R = resumoFazenda(period, regime, undefined, undefined);
        const onde = `${regime}/${period}`;
        if (!quase(R.saldo, R.receitas - R.custos))
          reg('saldo ≠ receitas − custos', `${onde}: ${R.saldo} vs ${R.receitas} − ${R.custos}`, cen());
        const somaAtiv = R.atividades.reduce((a, x) => a + x.saldo, 0);
        if (!quase(somaAtiv, R.saldo))
          reg('Σ atividades ≠ saldo', `${onde}: ${somaAtiv} vs ${R.saldo}`, cen());
        const rec = R.classes.Receita || 0, cus = R.classes.Custeio || 0, inv = R.classes.Investimento || 0;
        if (!quase(rec - cus - inv, R.saldo))
          reg('Receita − Custeio − Investimento ≠ saldo', `${onde}: ${rec}−${cus}−${inv} vs ${R.saldo}`, cen());
        const somaCat = R.categorias.reduce((a, c) => a + c.total, 0);
        if (!quase(somaCat, R.movimento))
          reg('Σ categorias ≠ movimento', `${onde}: ${somaCat} vs ${R.movimento}`, cen());
        const catEnt = R.categorias.filter(c => c.tipo === 'entrada').reduce((a, c) => a + c.total, 0);
        const catSai = R.categorias.filter(c => c.tipo === 'saida').reduce((a, c) => a + c.total, 0);
        if (!quase(catEnt, R.receitas) || !quase(catSai, R.custos))
          reg('categorias não separam entrada de saída',
            `${onde}: ent ${catEnt} vs ${R.receitas} · sai ${catSai} vs ${R.custos}`, cen());
        const soLivros = LIVROS
          .map(b => resumoFazenda(period, regime, undefined, [b]).saldo).reduce((a, x) => a + x, 0);
        if (!quase(soLivros, R.saldo))
          reg('Σ livros isolados ≠ consolidado', `${onde}: ${soLivros} vs ${R.saldo}`, cen());
        if (![R.saldo, R.receitas, R.custos, R.movimento, R.aPagarTotal, R.aReceberTotal].every(Number.isFinite))
          reg('número não finito no resumo', onde, cen());
        const esperados = feitos.filter(x => { const d = dataDoRegime(x, regime); return d && inPeriod(d, period); }).length;
        if (R.n !== esperados) reg('contagem ≠ lançamentos no período', `${onde}: ${R.n} vs ${esperados}`, cen());
        if (R.movimento + 0.005 < Math.abs(R.saldo))
          reg('movimento menor que o próprio saldo', `${onde}: ${R.movimento} vs ${R.saldo}`, cen());
      }));

      const comp = resumoFazenda('all', 'competencia');
      const venc = resumoFazenda('all', 'vencimento');
      if (!quase(comp.saldo, venc.saldo) || comp.n !== venc.n)
        reg('competência e vencimento discordam em "todo período"',
          `comp ${comp.saldo} (${comp.n}) vs venc ${venc.saldo} (${venc.n})`, cen());
      const caixa = resumoFazenda('all', 'caixa');
      const pend = feitos.filter(x => dataDoRegime(x, 'caixa') == null);
      const foraE = pend.filter(x => x.type === 'entrada').reduce((a, x) => a + x.amount, 0);
      const foraS = pend.filter(x => x.type === 'saida').reduce((a, x) => a + x.amount, 0);
      if (!quase(caixa.saldo, comp.saldo - (foraE - foraS)))
        reg('caixa ≠ competência menos o que está em aberto',
          `${caixa.saldo} vs ${comp.saldo - (foraE - foraS)}`, cen());
      if (!quase(comp.contas.reduce((a, x) => a + x.t.amount, 0), comp.aPagarTotal))
        reg('total de "A pagar" ≠ soma das contas', String(comp.aPagarTotal), cen());
      if (comp.contas.some(x => x.t.type !== 'saida' || x.t.pago || !x.t.venc))
        reg('"A pagar" aceitou o que não é saída devendo', '', cen());
      if (comp.recebimentos.some(x => x.t.type !== 'entrada' || x.t.pago || !x.t.venc))
        reg('"A receber" aceitou o que não é entrada devendo', '', cen());
      // O bloco de contas NÃO pode seguir o período: parcela que vence em 2028
      // continua sendo dívida hoje, e sumir dela da tela é esconder o que se deve.
      PERIODOS.forEach(p => {
        if (!quase(resumoFazenda(p, 'competencia').aPagarTotal, comp.aPagarTotal))
          reg('o período mexeu no total a pagar', p, cen());
      });
      REGIMES.forEach(regime => {
        const ano = resumoFazenda('this-year', regime).movimento;
        const mes = resumoFazenda('this-month', regime).movimento;
        if (mes - ano > 0.005) reg('"este mês" maior que "este ano"', `${regime}: ${mes} vs ${ano}`, cen());
      });
    }
    return { falhas, combinacoes };
  }, [FIN, SEMENTE_FIN]);

  const nomes = Object.keys(massa.falhas);
  t.conferir(`${massa.combinacoes.toLocaleString('pt-BR')} combinações de regime × período, nenhuma propriedade violada`,
    nomes.length === 0,
    nomes.length ? nomes.map(n => `${n} (${massa.falhas[n].n}×) — ${massa.falhas[n].exemplo}`).join(' | ').slice(0, 600)
      : `${FIN.toLocaleString('pt-BR')} fazendas · ${massa.combinacoes.toLocaleString('pt-BR')} combinações`);
  nomes.slice(0, 6).forEach(n => t.conferir(`propriedade: ${n}`, false,
    `${massa.falhas[n].n} casos · ex.: ${massa.falhas[n].exemplo} · cenário ${massa.falhas[n].cenario}`));

  // ============ 2. AS DATAS E AS PARCELAS ============
  t.secao('2. as datas e o carnê');
  const datas = await pagina.evaluate(() => {
    const falhas = [];
    const reg = (n, d) => { if (falhas.length < 30) falhas.push(n + ' :: ' + d); };
    const quase = (a, b) => Math.abs(a - b) < 0.005;
    const z = n => String(n).padStart(2, '0');
    let combinacoes = 0, piorSobra = 0, piorCaso = '';

    // parcelasDe exaustivo: a soma das partes dá o todo, ao centavo
    for (let cent = 1; cent <= 300000; cent += 7) {
      const total = cent / 100;
      for (let n = 1; n <= 36; n++) {
        combinacoes++;
        const p = parcelasDe(total, n);
        if (p.length !== n) { reg('parcelasDe devolveu quantidade errada', `${total}/${n}`); continue; }
        const soma = p.reduce((a, x) => a + x, 0);
        const sobra = Math.abs(soma - total);
        if (sobra > piorSobra) { piorSobra = sobra; piorCaso = `${total} em ${n}`; }
        if (sobra > 0.005) reg('Σ parcelas ≠ total', `${total} em ${n}: ${soma}`);
        if (p.some(x => x < 0)) reg('parcela negativa', `${total} em ${n}`);
        if (Math.max.apply(null, p) - Math.min.apply(null, p) > 0.0101)
          reg('parcelas desiguais em mais de um centavo', `${total} em ${n}`);
      }
    }

    // o calendário do carnê: a parcela k cai k meses à frente, num dia que existe
    const casos = [
      ['2026-01-31', 1, '2026-02-28'], ['2026-01-31', 2, '2026-03-31'], ['2026-01-31', 3, '2026-04-30'],
      ['2024-01-31', 1, '2024-02-29'], ['2026-08-31', 6, '2027-02-28'], ['2026-12-31', 1, '2027-01-31'],
      ['2026-10-31', 1, '2026-11-30'], ['2026-11-30', 3, '2027-02-28'], ['2026-05-15', 0, '2026-05-15']
    ];
    casos.forEach(([base, k, esp]) => {
      combinacoes++;
      const got = vencimentoParcela(base, k);
      if (got !== esp) reg('vencimentoParcela escorregou', `${base}+${k} -> ${got} (esperado ${esp})`);
    });
    for (let m = 1; m <= 12; m++) for (let dia = 26; dia <= 31; dia++) {
      const base = `2026-${z(m)}-${z(dia)}`;
      if (!soData(base)) continue;
      let ant = base;
      for (let k = 1; k <= 24; k++) {
        combinacoes++;
        const v = vencimentoParcela(base, k);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) { reg('vencimento fora do formato', `${base}+${k}`); break; }
        if (v <= ant) reg('parcela não andou para a frente', `${base}: ${ant} -> ${v}`);
        const [yy, mm, dd] = v.split('-').map(Number);
        if (dd > new Date(yy, mm, 0).getDate()) reg('dia que não existe no mês', `${base}+${k} -> ${v}`);
        const [by, bm] = base.split('-').map(Number);
        if (mm !== ((bm - 1 + k) % 12) + 1 || yy !== by + Math.floor((bm - 1 + k) / 12))
          reg('parcela caiu no mês errado', `${base}+${k} -> ${v}`);
        ant = v;
      }
    }
    // ritmo de 30 dias: 30 dias são 30 dias, inclusive virando o ano
    for (let k = 1; k <= 24; k++) {
      combinacoes++;
      if (daysBetween('2026-01-31', somarDias('2026-01-31', 30 * k)) !== 30 * k)
        reg('ritmo de 30 dias não deu 30 dias', `k=${k}`);
    }
    // o carnê inteiro fecha com o total digitado
    [[900, 3], [1000, 3], [100, 7], [0.05, 3], [12345.67, 12], [1, 36]].forEach(([total, n]) => {
      ['mes', '30'].forEach(ritmo => {
        combinacoes++;
        const ps = montarParcelas({ base: { date: '2026-01-31', type: 'saida', category: 'Ração/insumos' },
          total, venc: '2026-01-31', n, grupo: 'gx', ritmo });
        if (!quase(ps.reduce((a, p) => a + p.amount, 0), total))
          reg('carnê não fecha com o total', `${total}/${n}/${ritmo}`);
        if (ps.length !== n) reg('carnê com nº de parcelas errado', `${total}/${n}`);
        if (ps.some(p => !/^\d{4}-\d{2}-\d{2}$/.test(p.venc || ''))) reg('parcela sem vencimento', `${total}/${n}/${ritmo}`);
        if (ps.some(p => p.date !== '2026-01-31')) reg('parcela mudou a data da compra', `${total}/${n}`);
        const vencs = ps.map(p => p.venc);
        if (vencs.slice(1).some((v, i) => v <= vencs[i])) reg('vencimentos fora de ordem', `${total}/${n}/${ritmo}`);
      });
    });

    // as bordas do calendário
    const hoje = todayISO();
    const [ay, am] = hoje.split('-').map(Number);
    const ultimo = new Date(ay, am, 0).getDate();
    [[`${ay}-${z(am)}-01`, 'this-month', true], [`${ay}-${z(am)}-${z(ultimo)}`, 'this-month', true],
     [`${ay}-01-01`, 'this-year', true], [`${ay}-12-31`, 'this-year', true],
     [`${ay - 1}-12-31`, 'this-year', false], [`${ay + 1}-01-01`, 'this-year', false]
    ].forEach(([dd, p, esp]) => {
      combinacoes++;
      if (inPeriod(dd, p) !== esp) reg('borda de período errada', `${dd} em ${p}`);
    });
    const antM = am === 1 ? 12 : am - 1, antA = am === 1 ? ay - 1 : ay;
    if (!inPeriod(`${antA}-${z(antM)}-15`, 'last-month')) reg('mês anterior não pegou o próprio mês', '');
    if (inPeriod(`${ay}-${z(am)}-15`, 'last-month')) reg('mês anterior pegou o mês atual', '');

    // dataDoRegime, caso a caso — é ela que decide em que mês o dinheiro cai
    [
      [{ date: '2026-03-01', type: 'saida' }, 'competencia', '2026-03-01'],
      [{ date: '2026-03-01', type: 'saida' }, 'caixa', '2026-03-01'],
      [{ date: '2026-03-01', venc: '2026-05-10', type: 'saida' }, 'competencia', '2026-03-01'],
      [{ date: '2026-03-01', venc: '2026-05-10', type: 'saida' }, 'caixa', null],
      [{ date: '2026-03-01', venc: '2026-05-10', type: 'saida' }, 'vencimento', '2026-05-10'],
      [{ date: '2026-03-01', venc: '2026-05-10', pago: true, type: 'saida' }, 'caixa', '2026-05-10'],
      [{ date: '2026-03-01', venc: '2026-05-10', pago: true, pagoEm: '2026-05-13', type: 'saida' }, 'caixa', '2026-05-13'],
      [{ date: '2026-03-01', venc: '2026-05-10', pago: true, pagoEm: '2026-05-13', type: 'saida' }, 'vencimento', '2026-05-10'],
      [{ date: '2026-03-01', venc: '2026-04-01', type: 'entrada' }, 'caixa', null],
      [{ date: '2026-03-01', venc: '2026-04-01', pago: true, type: 'entrada' }, 'caixa', '2026-04-01']
    ].forEach(([x, regime, esp]) => {
      combinacoes++;
      const got = dataDoRegime(Object.assign({ amount: 1 }, x), regime);
      if (got !== esp) reg('dataDoRegime errou', `${JSON.stringify(x)} em ${regime}: ${got} (esperado ${esp})`);
    });

    // classOf: o SENTIDO do dinheiro manda, não a categoria
    [['Venda de gado', 'entrada', 'Receita'], ['Benfeitorias', 'entrada', 'Receita'],
     ['Benfeitorias', 'saida', 'Investimento'], ['Equipamentos', 'saida', 'Investimento'],
     ['Ração/insumos', 'saida', 'Custeio'], ['', 'saida', 'Custeio'],
     ['categoria inexistente', 'saida', 'Custeio'], ['', 'entrada', 'Receita']
    ].forEach(([c, tp, esp]) => {
      combinacoes++;
      if (classOf(c, tp) !== esp) reg('classOf errou', `${c}/${tp}: ${classOf(c, tp)}`);
    });

    return { falhas, combinacoes, piorSobra, piorCaso };
  });
  t.conferir(`${datas.combinacoes.toLocaleString('pt-BR')} combinações de data e parcela, nenhuma violação`,
    datas.falhas.length === 0,
    datas.falhas.length ? datas.falhas.slice(0, 4).join(' | ')
      : `pior sobra em parcelasDe: ${datas.piorSobra.toExponential(1)} (${datas.piorCaso}) — muito abaixo de um centavo`);
  datas.falhas.slice(0, 6).forEach(f => t.conferir('violação', false, f));

  // ============ 3. CONTAS A PAGAR E A RECEBER, DA LISTA À BAIXA ============
  t.secao('3. contas a pagar e a receber');
  const contas = await pagina.evaluate(() => {
    const falhas = [];
    const reg = (n, d) => { if (falhas.length < 30) falhas.push(n + ' :: ' + d); };
    const quase = (a, b) => Math.abs(a - b) < 0.005;
    const num = s2 => { const neg = /-/.test(s2);
      const v = parseFloat(String(s2).replace(/[^\d,]/g, '').replace(',', '.')); return neg ? -v : v; };
    const hoje = todayISO();
    const d = n => { const x = new Date(hoje + 'T12:00'); x.setDate(x.getDate() + n);
                     return x.toISOString().slice(0, 10); };
    bovT = [
      { id: 'p1', date: d(-60), type: 'saida', amount: 1200.50, category: 'Ração/insumos', venc: d(-10) },
      { id: 'p2', date: d(-30), type: 'saida', amount: 800, category: 'Sal mineral', venc: hoje },
      { id: 'p3', date: d(-5), type: 'saida', amount: 300.25, category: 'Medicamentos', venc: d(7) },
      { id: 'p4', date: d(-90), type: 'saida', amount: 500, category: 'Mão de obra', venc: d(-40), pago: true, pagoEm: d(-38) },
      { id: 'p5', date: d(-20), type: 'saida', amount: 999.99, category: 'Combustível' },
      { id: 'r1', date: d(-15), type: 'entrada', amount: 8200.50, category: 'Venda de gado', venc: d(-3) },
      { id: 'r2', date: d(-2), type: 'entrada', amount: 4000, category: 'Venda de gado', venc: d(20) },
      { id: 'r3', date: d(-50), type: 'entrada', amount: 1500, category: 'Outros', venc: d(-45), pago: true }
    ];
    avT = [{ id: 'ap1', date: d(-10), type: 'saida', amount: 250, category: 'Gás', venc: d(3) }];
    gerT = [{ id: 'gp1', date: d(-10), type: 'saida', amount: 980.75, category: 'Energia elétrica', venc: d(-1) }];
    animals = []; weighings = []; items = []; moves = []; rebmov = [];
    recomputarLivros();

    const ap = contasAPagar(bovT), ar = contasAReceber(bovT);
    if (ap.map(x => x.id).join(',') !== 'p1,p2,p3') reg('A pagar com a lista errada', ap.map(x => x.id).join(','));
    if (ar.map(x => x.id).join(',') !== 'r1,r2') reg('A receber com a lista errada', ar.map(x => x.id).join(','));
    const ord = l => l.every((x, i) => i === 0 || String(l[i - 1].venc) <= String(x.venc));
    if (!ord(ap) || !ord(ar)) reg('lista fora de ordem de vencimento', '');
    const dias = id => (ap.concat(ar).find(x => x.id === id) || {}).dias;
    if (dias('p1') !== -10 || dias('p2') !== 0 || dias('p3') !== 7 || dias('r1') !== -3)
      reg('contagem de dias até o vencimento errada',
        `p1 ${dias('p1')} p2 ${dias('p2')} p3 ${dias('p3')} r1 ${dias('r1')}`);

    tab = 'bovinos'; seg = 'financeiro'; detailAnimal = null;
    LS.s('fjs-regime', 'competencia'); render();
    document.getElementById('bfin-period').value = 'all'; render();
    document.querySelectorAll('details[data-dobra]').forEach(x => { x.open = true; });
    const bloco = id => {
      const el = document.getElementById(id);
      if (!el || el.style.display === 'none') return null;
      return { texto: el.textContent.replace(/\s+/g, ' ').trim(),
        linhas: [...el.querySelectorAll('.ap-linha')].map(l => ({
          valor: num(l.querySelector('.ap-valor').textContent),
          botao: (l.querySelector('.ap-pagar') || {}).textContent })) };
    };
    const bP = bloco('bfin-apagar'), bR = bloco('bfin-areceber');
    if (!bP) reg('bloco A pagar não apareceu com 3 contas em aberto', '');
    if (!bR) reg('bloco A receber não apareceu com 2 recebimentos', '');
    const escRe = x => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (bP) {
      const somaT = bP.linhas.reduce((a, l) => a + l.valor, 0);
      const somaC = ap.reduce((a, x) => a + x.amount, 0);
      if (!quase(somaT, somaC)) reg('Σ linhas do A pagar ≠ Σ contas', `${somaT} vs ${somaC}`);
      if (!new RegExp(escRe(fmtRS(somaC))).test(bP.texto)) reg('o A pagar não declara o total', fmtRS(somaC));
      if (bP.linhas.some(l => l.botao !== 'Pagar')) reg('botão errado no A pagar', '');
      if (!/atrasad|vencid/i.test(bP.texto)) reg('A pagar não avisa que há conta vencida', bP.texto.slice(0, 160));
    }
    if (bR) {
      const somaT = bR.linhas.reduce((a, l) => a + l.valor, 0);
      const somaC = ar.reduce((a, x) => a + x.amount, 0);
      if (!quase(somaT, somaC)) reg('Σ linhas do A receber ≠ Σ contas', `${somaT} vs ${somaC}`);
      if (bR.linhas.some(l => l.botao !== 'Recebi')) reg('botão errado no A receber', '');
      if (!/atrasado 3 dias/.test(bR.texto)) reg('A receber não diz o atraso', bR.texto.slice(0, 180));
    }

    tab = 'fazenda'; render();
    document.getElementById('fz-period').value = 'all'; render();
    const Rf = resumoFazenda('all', 'competencia');
    const tresP = LIVROS.reduce((a, b) => a + contasAPagar(arrLivro(b)).reduce((x, y) => x + y.amount, 0), 0);
    const tresR = LIVROS.reduce((a, b) => a + contasAReceber(arrLivro(b)).reduce((x, y) => x + y.amount, 0), 0);
    if (!quase(Rf.aPagarTotal, tresP)) reg('A pagar da Fazenda ≠ soma dos três livros', `${Rf.aPagarTotal} vs ${tresP}`);
    if (!quase(Rf.aReceberTotal, tresR)) reg('A receber da Fazenda ≠ soma dos três livros', `${Rf.aReceberTotal} vs ${tresR}`);

    // ---- a baixa de uma CONTA A PAGAR ----
    const antesCaixa = resumoFazenda('all', 'caixa').saldo;
    const antesComp = resumoFazenda('all', 'competencia').saldo;
    tab = 'bovinos'; seg = 'financeiro'; render();
    const confirmOrig = window.confirm, toastOrig = window.toast;
    let perguntou = null, avisou = null;
    window.confirm = m => { perguntou = m; return true; };
    window.toast = m => { avisou = m; };
    const bt = document.querySelector('#bfin-apagar [data-pagar="p1"]');
    if (!bt) reg('não achei o botão Pagar da conta vencida', ''); else bt.click();
    const p1 = bovT.find(x => x.id === 'p1');
    if (!p1.pago || p1.pagoEm !== hoje) reg('a baixa não marcou e carimbou hoje', JSON.stringify(p1));
    if (!/PAGO/.test(perguntou || '')) reg('o aviso da baixa não diz PAGO', String(perguntou).slice(0, 100));
    if (!/pago/i.test(avisou || '') || /recebid/i.test(avisou || ''))
      reg('o toast da conta paga está errado', String(avisou));
    if (!quase(resumoFazenda('all', 'caixa').saldo, antesCaixa - 1200.50))
      reg('a baixa não entrou no caixa', String(resumoFazenda('all', 'caixa').saldo));
    if (!quase(resumoFazenda('all', 'competencia').saldo, antesComp))
      reg('a baixa mexeu na competência', String(resumoFazenda('all', 'competencia').saldo));
    if (dataDoRegime(p1, 'caixa') !== hoje) reg('a conta paga não caiu no dia do pagamento', String(dataDoRegime(p1, 'caixa')));
    if (dataDoRegime(p1, 'vencimento') !== d(-10)) reg('a conta paga saiu do mês em que venceu', String(dataDoRegime(p1, 'vencimento')));
    if (contasAPagar(bovT).some(x => x.id === 'p1')) reg('a conta paga continuou no A pagar', '');

    // ---- a baixa de um RECEBIMENTO ----
    render();
    perguntou = null; avisou = null;
    const btR = document.querySelector('#bfin-areceber [data-pagar="r1"]');
    if (!btR) reg('não achei o botão Recebi', ''); else btR.click();
    const r1 = bovT.find(x => x.id === 'r1');
    if (!r1.pago) reg('a baixa do recebimento não marcou', JSON.stringify(r1));
    if (!/RECEBIDO/.test(perguntou || '')) reg('o aviso do recebimento não diz RECEBIDO', String(perguntou).slice(0, 100));
    // O AVISO TEM DE DIZER O QUE ACONTECEU. Medido: dar baixa numa venda de
    // gado a receber avisava "Marcado como pago" — a tela afirmando que a
    // fazenda PAGOU R$ 8.200,50 que ela acabou de RECEBER.
    if (!/recebid/i.test(avisou || ''))
      reg('o toast do recebimento diz que a fazenda pagou', String(avisou));
    if (contasAReceber(bovT).some(x => x.id === 'r1')) reg('o recebimento continuou no A receber', '');

    // ---- recusar a baixa não pode mexer em nada ----
    window.confirm = () => false;
    const antes3 = JSON.stringify(bovT.find(x => x.id === 'p3'));
    render();
    const b3 = document.querySelector('#bfin-apagar [data-pagar="p3"]');
    if (b3) b3.click();
    if (JSON.stringify(bovT.find(x => x.id === 'p3')) !== antes3) reg('recusar a baixa mexeu no lançamento', antes3);
    window.confirm = confirmOrig; window.toast = toastOrig;

    tab = 'fazenda'; render();
    const tela = document.getElementById('view-fazenda').textContent;
    if (/NaN|undefined|Invalid/.test(tela))
      reg('NaN ou undefined na tela da Fazenda', (tela.match(/.{0,40}(NaN|undefined|Invalid).{0,40}/) || [])[0]);
    return falhas;
  });
  t.conferir('a lista, os totais, o atraso, a baixa e o aviso — nada fora do lugar',
    contas.length === 0, contas.length ? contas.slice(0, 4).join(' | ') : 'conferido em pagar e receber, nos três livros');
  contas.slice(0, 8).forEach(f => t.conferir('violação', false, f));

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.slice(0, 3).join(' | '));
  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
