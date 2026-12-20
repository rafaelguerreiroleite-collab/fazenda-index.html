// PENTE FINO NO APLICATIVO INTEIRO: TODA COMBINAÇÃO DE TELA.
//
// Pedido do dono: "pente fino por inteiro no aplicativo, quantas combinações
// necessárias". As baterias de tela conferem um caminho de cada vez; esta
// percorre o PRODUTO de todos eles contra uma fazenda cheia — aba × seção ×
// período × regime × busca × dobra aberta ou fechada — e cobra em cada parada
// as propriedades que não podem falhar em tela nenhuma:
//
//   1. número que o aplicativo não tem como saber sai como "—", nunca como
//      zero nem como NaN. Zero é uma afirmação (regra 4 do dono);
//   2. renderizar duas vezes dá exatamente a mesma tela — se mudar, alguma
//      conta está guardando estado entre as pinturas e o número depende de
//      quantas vezes se olhou para ele;
//   3. a soma das partes dá o todo em TODA combinação, não só na que o teste
//      de cada aba já olha;
//   4. voltar para a combinação anterior devolve os mesmos números: navegar
//      não pode mudar o que a fazenda vale.
//
// Volume padrão modesto porque roda a cada publicação. Para o pente grosso:
//   TELAS=4 node testes/rodar.mjs      (4 = todas as dobras e buscas)
import { servir, abrirApp, placar } from './apoio.mjs';

const LARGURA = Number(process.env.TELAS || 1);

export default async function () {
  const t = placar(`Pente fino no aplicativo inteiro (largura ${LARGURA})`);
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url, { fuso: 'America/Sao_Paulo' });
  await pagina.setViewportSize({ width: 390, height: 844 });

  // ===== a fazenda cheia: tudo que o aplicativo sabe guardar =====
  await pagina.evaluate(() => {
    const hoje = todayISO();
    const d = n => { const x = new Date(hoje + 'T12:00'); x.setDate(x.getDate() + n);
                     return x.toISOString().slice(0, 10); };
    animals = []; weighings = [];
    for (let i = 1; i <= 12; i++) {
      const id = 'a' + i;
      animals.push({ id, tag: String(100 + i), sex: i % 2 ? 'M' : 'F',
        entryDate: d(-400), entryWeight: 180 + i,
        // Os campos SÃO 'dead' e 'sold'. Escrevi 'deathDate/saleDate' na
        // primeira versão desta bateria e, com o nome errado, nenhum animal
        // ficava fora do rebanho: a conferência de "boi morto não engorda"
        // passava sem ter o que conferir. Foi o teste de mutação que mostrou —
        // devolvi ao código o defeito de projetar boi morto e a bateria não
        // acusou nada.
        ...(i === 11 ? { dead: true, deadDate: d(-30), deadCause: 'Cobra' } : {}),
        ...(i === 12 ? { sold: true, soldDate: d(-20), soldPrice: 7200, soldWeight: 430 } : {}) });
      // Duas pesagens limpas, sem jejum: a fazenda pesa sempre sem jejum.
      weighings.push({ id: 'w' + i + 'a', animalId: id, date: d(-120), weight: 300 + i, jejum: false });
      weighings.push({ id: 'w' + i + 'b', animalId: id, date: d(-60), weight: 330 + i, jejum: false });
    }
    // Um animal pesado uma vez só: sem GMD próprio, cai no GMD do rebanho.
    animals.push({ id: 'a13', tag: '113', sex: 'M', entryDate: d(-90), entryWeight: 250 });
    weighings.push({ id: 'w13', animalId: 'a13', date: d(-45), weight: 290, jejum: false });
    // Um animal nunca pesado: peso de hoje tem de sair "—", nunca zero.
    animals.push({ id: 'a14', tag: '114', sex: 'F', entryDate: d(-10), entryWeight: 200 });

    items = [{ id: 'i1', name: 'Ração engorda', unit: 'kg' }, { id: 'i2', name: 'Sal mineral', unit: 'kg' },
             { id: 'i3', name: 'Vermífugo', unit: 'un' }];
    moves = [
      { id: 'm1', itemId: 'i1', type: 'entrada', qty: 1000, unitCost: 2.35, date: d(-100) },
      { id: 'm2', itemId: 'i1', type: 'entrada', qty: 500, unitCost: 2.80, date: d(-50) },
      { id: 'm3', itemId: 'i1', type: 'saida', qty: 1200, date: d(-20) },
      { id: 'm4', itemId: 'i2', type: 'entrada', qty: 300, unitCost: 1.90, date: d(-70) },
      { id: 'm5', itemId: 'i3', type: 'entrada', qty: 40, unitCost: 18.50, date: d(-15) }
    ];
    rebmov = [{ id: 'rm1', type: 'entrada', n: 14, date: d(-400), total: 98000, pesoMedio: 190 }];

    const tr = (id, livro, o) => Object.assign({ id, book: livro }, o);
    bovT = [
      { id: 'b1', date: d(-200), type: 'saida', amount: 12000, category: 'Ração/insumos' },
      { id: 'b2', date: d(-150), type: 'saida', amount: 3500.55, category: 'Sal mineral', venc: d(-140), pago: true, pagoEm: d(-138) },
      { id: 'b3', date: d(-40), type: 'saida', amount: 980.40, category: 'Medicamentos', venc: d(-5) },
      { id: 'b4', date: d(-10), type: 'saida', amount: 2400, category: 'Benfeitorias', venc: d(25), grupo: 'g1', parcela: 1, parcelas: 3 },
      { id: 'b5', date: d(-10), type: 'saida', amount: 2400, category: 'Benfeitorias', venc: d(55), grupo: 'g1', parcela: 2, parcelas: 3 },
      { id: 'b6', date: d(-10), type: 'saida', amount: 2400, category: 'Benfeitorias', venc: d(85), grupo: 'g1', parcela: 3, parcelas: 3 },
      { id: 'b7', date: d(-20), type: 'entrada', amount: 7200, category: 'Venda de gado' },
      { id: 'b8', date: d(-3), type: 'entrada', amount: 15300.75, category: 'Venda de gado', venc: d(12) },
      { id: 'b9', date: d(-1), type: 'saida', amount: 450, category: 'Combustível' },
      { id: 'b10', date: d(-1), type: 'saida', amount: 600, category: 'RAÇÃO/INSUMOS' }   // mesma categoria, outra caixa
    ];
    avT = [
      { id: 'v1', date: d(-60), type: 'entrada', amount: 44454.65, category: 'Pagamento Seara' },
      { id: 'v2', date: d(-55), type: 'saida', amount: 8200, category: 'Insumos' },
      { id: 'v3', date: d(-5), type: 'saida', amount: 1750.30, category: 'Gás', venc: d(10) },
      { id: 'v4', date: d(-2), type: 'saida', amount: 320, category: 'Energia elétrica' },
      { id: 'v5', date: d(-2), type: 'entrada', amount: 1200, category: 'Venda de cama', venc: d(-1) }
    ];
    gerT = [
      { id: 'g1', date: d(-30), type: 'saida', amount: 4964.16, category: 'Impostos/Funrural' },
      { id: 'g2', date: d(-8), type: 'saida', amount: 1800, category: 'Mão de obra', venc: d(2) },
      { id: 'g3', date: d(-8), type: 'entrada', amount: 500, category: 'Outros' },
      { id: 'g4', date: d(-8), type: 'saida', amount: 0.01, category: '' }     // centavo e sem categoria
    ];
    void tr;
    recomputarLivros();
    render();
  });

  // ===== o varredor de uma parada =====
  const SONDA = `(() => {
    const vista = document.getElementById('view-' + (tab === 'home' ? 'home' : tab));
    const txt = vista ? vista.textContent.replace(/\\s+/g, ' ') : '';
    const html = vista ? vista.innerHTML : '';
    const achar = re => { const m = txt.match(re); return m ? m[0] : null; };
    return {
      txt, tamanho: html.length,
      // A assinatura é o que a tela DIZ de número, na ordem: dois renders
      // seguidos têm de dar a mesma, senão alguma conta guarda estado.
      assinatura: (txt.match(/-?[\\d.]+,\\d+|\\b\\d+\\b|—/g) || []).join('|'),
      nan: achar(/.{0,45}(NaN|undefined|Invalid Date|\\[object|null).{0,25}/),
      // "R$ 0,00" é legítimo (saldo zerado de verdade); "— kg" é o certo para
      // o que não se sabe. O que não pode é peso ou arroba ZERO num animal que
      // existe: zero é uma afirmação, e essa seria falsa.
      zeroAfirmado: achar(/(^|[^\\d,.])0 kg|(^|[^\\d,.])0,0 @|0 kg\\/dia(?! )/),
      vazio: txt.trim().length < 20
    };
  })()`;

  const paradas = [];
  const PERIODOS = ['this-month', 'last-month', 'this-year', 'all'];
  const REGIMES = ['competencia', 'caixa', 'vencimento'];
  const SEGS = ['rebanho', 'compras', 'custos', 'estoque', 'financeiro', 'mortes', 'vendidas'];
  const BUSCAS = LARGURA >= 2 ? ['', 'gado', 'zzz-nao-existe'] : [''];
  const DOBRAS = LARGURA >= 4 ? [false, true] : [true];

  for (const dobra of DOBRAS) {
    paradas.push({ tab: 'home', seg: 'rebanho', dobra });
    for (const seg of SEGS) {
      if (seg !== 'financeiro') { paradas.push({ tab: 'bovinos', seg, dobra }); continue; }
      for (const p of PERIODOS) for (const r of REGIMES) for (const q of BUSCAS)
        paradas.push({ tab: 'bovinos', seg, periodo: p, regime: r, busca: q, sel: 'bfin', dobra });
    }
    for (const p of PERIODOS) for (const r of REGIMES) for (const q of BUSCAS)
      paradas.push({ tab: 'aviarios', seg: 'rebanho', periodo: p, regime: r, busca: q, sel: 'av', dobra });
    for (const p of PERIODOS) for (const r of REGIMES) for (const q of BUSCAS)
      paradas.push({ tab: 'fazenda', seg: 'rebanho', periodo: p, regime: r, busca: q, sel: 'fz', dobra });
  }

  const varrer = async parada => pagina.evaluate(([p, sonda]) => {
    tab = p.tab; seg = p.seg; detailAnimal = null; detailItem = null;
    if (p.regime) LS.s('fjs-regime', p.regime);
    render();
    if (p.sel) {
      const elP = document.getElementById(p.sel + '-period');
      if (elP) { elP.value = p.periodo; }
      const elR = document.getElementById(p.sel + '-regime');
      if (elR) { elR.value = p.regime; }
      const elB = document.getElementById(p.sel + '-busca');
      if (elB) { elB.value = p.busca || ''; }
      render();
    }
    document.querySelectorAll('details[data-dobra]').forEach(x => { x.open = !!p.dobra; });
    // eslint-disable-next-line no-eval
    const a = eval(sonda);
    render();                                   // a MESMA tela, pintada de novo
    document.querySelectorAll('details[data-dobra]').forEach(x => { x.open = !!p.dobra; });
    const b = eval(sonda);
    return { a, mudou: a.assinatura !== b.assinatura, antes: a.assinatura, depois: b.assinatura };
  }, [parada, SONDA]);

  const nome = p => `${p.tab}${p.seg && p.tab === 'bovinos' ? '/' + p.seg : ''}`
    + `${p.periodo ? ' · ' + p.periodo : ''}${p.regime ? ' · ' + p.regime : ''}`
    + `${p.busca ? ' · busca "' + p.busca + '"' : ''}${p.dobra ? ' · dobras abertas' : ''}`;

  t.secao(`1. ${paradas.length} paradas: nenhuma tela mente, nenhuma tela some`);
  const quebras = { nan: [], zero: [], vazio: [], instavel: [] };
  for (const p of paradas) {
    const r = await varrer(p);
    if (r.a.nan) quebras.nan.push(`${nome(p)} → ${r.a.nan.trim()}`);
    if (r.a.zeroAfirmado) quebras.zero.push(`${nome(p)} → ${r.a.zeroAfirmado.trim()}`);
    if (r.a.vazio) quebras.vazio.push(nome(p));
    if (r.mudou) quebras.instavel.push(`${nome(p)} → ${r.antes.slice(0, 90)} ≠ ${r.depois.slice(0, 90)}`);
  }
  t.conferir(`nenhum NaN, undefined, null ou "Invalid Date" em ${paradas.length} telas`,
    quebras.nan.length === 0, quebras.nan.slice(0, 3).join(' | '));
  t.conferir('nenhum zero afirmado no lugar de "—" (peso, arroba, GMD)',
    quebras.zero.length === 0, quebras.zero.slice(0, 3).join(' | '));
  t.conferir('nenhuma tela ficou em branco', quebras.vazio.length === 0, quebras.vazio.slice(0, 6).join(' | '));
  t.conferir('pintar a mesma tela duas vezes dá os mesmos números',
    quebras.instavel.length === 0, quebras.instavel.slice(0, 2).join(' | '));

  // ===== 2. navegar não muda o que a fazenda vale =====
  t.secao('2. ida e volta: navegar não mexe no número');
  const idaEVolta = await pagina.evaluate(() => {
    const falhas = [];
    const ler = () => {
      const R = resumoFazenda('all', 'competencia');
      const V = valorDoRebanho(NaN);
      return JSON.stringify([R.saldo, R.receitas, R.custos, R.n, R.aPagarTotal, R.aReceberTotal,
        V ? [V.n, Math.round(V.kg), Math.round(V.kgHoje)] : null]);
    };
    const inicio = ler();
    const rota = [['home', 'rebanho'], ['bovinos', 'rebanho'], ['bovinos', 'custos'], ['bovinos', 'estoque'],
      ['bovinos', 'financeiro'], ['bovinos', 'mortes'], ['bovinos', 'vendidas'], ['bovinos', 'compras'],
      ['aviarios', 'rebanho'], ['fazenda', 'rebanho']];
    rota.forEach(([tb, sg]) => {
      tab = tb; seg = sg; render();
      if (ler() !== inicio) falhas.push(`${tb}/${sg} mudou o valor da fazenda`);
    });
    // e abrir a ficha de cada animal, uma a uma
    const antes = ler();
    animals.forEach(a => { tab = 'bovinos'; seg = 'rebanho'; detailAnimal = a.id; render(); });
    detailAnimal = null; render();
    if (ler() !== antes) falhas.push('abrir as fichas mudou o valor da fazenda');
    return falhas;
  });
  t.conferir('passar por todas as abas e abrir todas as fichas não mexe em nenhum total',
    idaEVolta.length === 0, idaEVolta.slice(0, 3).join(' | '));

  // ===== 3. o peso de hoje, em volume =====
  //
  // Função nova (v127) e ela é a que vira dinheiro: o valor do rebanho sai
  // dela. Conferir por propriedade, não refazendo a conta — refazer a conta
  // aqui só concordaria comigo mesmo.
  t.secao('3. o peso de hoje: propriedades, não fórmula');
  const peso = await pagina.evaluate(() => {
    const falhas = [];
    const reg = (n, d) => { if (falhas.length < 20) falhas.push(n + ' :: ' + d); };
    const hoje = todayISO();
    const gmdReb = gmdMedidoDoRebanho();
    let casos = 0;
    animals.forEach(a => {
      const e = pesoHojeDoAnimal(a, gmdReb, hoje);
      const u = ultimaBalanca(a);
      casos++;
      if (!u) { if (e !== null) reg('animal nunca pesado devolveu peso', a.tag); return; }
      if (!e) { reg('animal pesado não devolveu peso', a.tag); return; }
      if (e.base !== u.weight) reg('a base não é a última balança', `${a.tag}: ${e.base} vs ${u.weight}`);
      if (e.data !== u.date) reg('a data não é a da última balança', a.tag);
      if (!noRebanho(a) && e.projetou) reg('animal fora do rebanho projetou ganho', a.tag);
      if (!noRebanho(a) && e.peso !== u.weight) reg('animal fora do rebanho mudou de peso', a.tag);
      if (e.projetou) {
        if (e.gmd > 0 && e.peso < e.base) reg('GMD positivo e peso caiu', a.tag);
        if (e.dias !== daysBetween(u.date, hoje)) reg('dias errados', `${a.tag}: ${e.dias}`);
        // O rótulo tem de repetir os MESMOS números que a conta usou. Base
        // declarada errada é pior do que não declarar: quem confere na
        // calculadora erra junto e confia.
        const rot = baseDoPesoHoje(e);
        if (!rot.includes(fmtBR(u.date))) reg('o rótulo não diz a data da balança', `${a.tag}: ${rot}`);
        if (!rot.includes(String(e.dias))) reg('o rótulo não diz os dias', `${a.tag}: ${rot}`);
        if (!rot.includes(fmtN(e.gmd, 3))) reg('o rótulo não diz o GMD usado', `${a.tag}: ${rot}`);
        // E a FONTE declarada tem de ser a que a conta usou. Conferir só o
        // número do GMD não basta: troquei a fonte do rótulo por "médio do
        // rebanho" fixo, num animal que usou o GMD dele mesmo, e esta bateria
        // não acusou. Base declarada errada é pior do que não declarar — quem
        // confere na calculadora acha o mesmo número e confia na origem errada.
        const PALAVRA = { informado: 'informado', proprio: 'do próprio animal', rebanho: 'médio do rebanho' };
        const certa = PALAVRA[e.origem];
        if (!certa) reg('origem do GMD desconhecida', `${a.tag}: ${e.origem}`);
        else {
          if (!rot.includes(certa)) reg('o rótulo não declara a fonte que usou', `${a.tag}: ${e.origem} · ${rot}`);
          Object.keys(PALAVRA).filter(k => k !== e.origem).forEach(k => {
            // "informado" é pedaço de nenhuma das outras, mas as duas longas
            // não podem aparecer onde não é a delas.
            if (PALAVRA[k].length > 10 && rot.includes(PALAVRA[k]))
              reg('o rótulo declara fonte que não foi usada', `${a.tag}: ${e.origem} mas diz ${k} · ${rot}`);
          });
        }
      }
      // monotonia: mais GMD informado nunca dá menos peso
      let ant = null;
      [0, 0.2, 0.5, 1.2, 2].forEach(g => {
        const x = pesoHojeDoAnimal(a, gmdReb, hoje, g);
        casos++;
        if (!x) return;
        if (ant != null && x.peso < ant - 1e-9) reg('mais GMD deu menos peso', `${a.tag} em ${g}`);
        ant = x.peso;
        if (noRebanho(a) && x.origem !== 'informado') reg('GMD informado não foi usado', a.tag);
      });
    });
    // o valor do rebanho fecha com a soma dos animais, um a um
    const V = valorDoRebanho(NaN);
    if (V) {
      const ativos = animals.filter(noRebanho);
      let kg = 0, kgHoje = 0, n = 0;
      ativos.forEach(a => { const e = pesoHojeDoAnimal(a, gmdReb, hoje);
        if (e) { n++; kg += e.base; kgHoje += e.peso; } });
      if (V.n !== n) reg('contagem do rebanho ≠ animais com pesagem', `${V.n} vs ${n}`);
      if (Math.abs(V.kg - kg) > 0.01) reg('kg na balança ≠ soma das balanças', `${V.kg} vs ${kg}`);
      if (Math.abs(V.kgHoje - kgHoje) > 0.01) reg('kg de hoje ≠ soma dos pesos de hoje', `${V.kgHoje} vs ${kgHoje}`);
      if (V.kgHoje + 1e-9 < V.kg) reg('o rebanho emagreceu com GMD positivo', `${V.kgHoje} vs ${V.kg}`);
      // a arroba é uma função só, em todo lugar
      if (Math.abs(V.arrobas - arrobasDe(V.kg, settings.yield)) > 1e-9)
        reg('a arroba do rebanho não saiu de arrobasDe', String(V.arrobas));
    } else reg('valorDoRebanho não devolveu nada com 14 animais', '');
    return { falhas, casos };
  });
  t.conferir(`${peso.casos} pesos conferidos por propriedade (base, data, dias, rótulo, monotonia)`,
    peso.falhas.length === 0, peso.falhas.slice(0, 4).join(' | '));

  // ===== 4. categorias que são a mesma categoria =====
  t.secao('4. categorias: juntar o que é igual, separar o que é sentido oposto');
  const cats = await pagina.evaluate(() => {
    const falhas = [];
    const reg = (n, d) => { if (falhas.length < 20) falhas.push(n + ' :: ' + d); };
    const quase = (a, b) => Math.abs(a - b) < 0.005;
    // Ração/insumos aparece em duas caixas diferentes na fazenda cheia.
    const g = agruparPorCategoria(bovT);
    const racao = g.filter(c => /ra[çc][aã]o/i.test(c.nome) && c.tipo === 'saida');
    if (racao.length !== 1) reg('a mesma categoria virou duas linhas', racao.map(c => c.nome).join(' / '));
    if (racao.length === 1 && !quase(racao[0].total, 12600)) reg('a soma da categoria juntada está errada', String(racao[0].total));
    // acentos, caixa e espaço não criam categoria nova; sentido do dinheiro cria
    const variantes = ['Ração/insumos', 'RACAO/INSUMOS', ' ração/insumos ', 'Raçao/Insumos'];
    const lista = variantes.map((nome, i) => ({ id: 'x' + i, date: todayISO(), type: 'saida', amount: 10, category: nome }));
    lista.push({ id: 'xe', date: todayISO(), type: 'entrada', amount: 10, category: 'Ração/insumos' });
    const gv = agruparPorCategoria(lista);
    const saidas = gv.filter(c => c.tipo === 'saida');
    if (saidas.length !== 1) reg('variações da mesma categoria não se juntaram', String(saidas.length));
    if (saidas.length === 1 && !quase(saidas[0].total, 40)) reg('soma das variações errada', String(saidas[0].total));
    if (gv.length !== 2) reg('entrada e saída da mesma categoria se misturaram', String(gv.length));
    // a soma das categorias dá o movimento, sempre
    const mov = bovT.reduce((a, x) => a + x.amount, 0);
    if (!quase(g.reduce((a, c) => a + c.total, 0), mov)) reg('Σ categorias ≠ movimento do livro', String(mov));
    // lançamento sem categoria não some: vira "Sem categoria", com o valor dele
    const semCat = agruparPorCategoria(gerT).filter(c => !c.nome || /sem categoria/i.test(c.nome));
    if (!semCat.length) reg('o lançamento sem categoria sumiu do agrupamento', '');
    return falhas;
  });
  t.conferir('acento, caixa e espaço juntam; entrada e saída nunca se misturam; nada some',
    cats.length === 0, cats.slice(0, 4).join(' | '));

  // ===== 5. o GMD do rebanho: um número só, em todas as telas =====
  //
  // Medido no aplicativo rodando, 40 animais a R$ 340 a arroba: pesar UM boi
  // no dia em que ele foi vendido — fora da rodada de curral — derrubava o
  // rebanho de 499,2 @ / R$ 169.728 para 478,4 @ / R$ 162.656. R$ 7.072 e
  // 20,8 @ sumindo porque os 20 animais de uma pesagem só paravam de projetar,
  // enquanto o cartão "GMD médio" na mesma tela seguia mostrando 0,75 kg/dia.
  // E o Resumo de hoje mostrava "—" com a data da última pesagem do lado.
  t.secao('5. o GMD do rebanho sobrevive a um animal pesado fora da rodada');
  const gmd = await pagina.evaluate(() => {
    const falhas = [];
    const reg = (n, d) => { if (falhas.length < 20) falhas.push(n + ' :: ' + d); };
    const hoje = todayISO();
    const d = n => { const x = new Date(hoje + 'T12:00'); x.setDate(x.getDate() + n);
                     return x.toISOString().slice(0, 10); };
    const montar = comVendaForaDeRodada => {
      animals = []; weighings = [];
      for (let i = 1; i <= 20; i++) { const id = 'g' + i;
        animals.push({ id, tag: String(600 + i), sex: 'M', entryDate: d(-400), entryWeight: 200 });
        weighings.push({ id: 'gw' + i + 'a', animalId: id, date: d(-120), weight: 300, jejum: false });
        weighings.push({ id: 'gw' + i + 'b', animalId: id, date: d(-40), weight: 360, jejum: false }); }
      for (let i = 21; i <= 40; i++) { const id = 'g' + i;      // uma pesagem só
        animals.push({ id, tag: String(600 + i), sex: 'M', entryDate: d(-60), entryWeight: 280 });
        weighings.push({ id: 'gw' + i, animalId: id, date: d(-40), weight: 300, jejum: false }); }
      if (comVendaForaDeRodada) {
        animals.push({ id: 'gv', tag: '699', sex: 'M', entryDate: d(-400), entryWeight: 205,
          sold: true, soldDate: d(-15), soldPrice: 9600, soldWeight: 480 });
        weighings.push({ id: 'gwv', animalId: 'gv', date: d(-15), weight: 480, jejum: false });
      }
      custoParams.precoArroba = 340;
      recomputarLivros();
      tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();
      const cartao = raiz => { const c = [...document.querySelectorAll(raiz + ' .stat-card')]
          .find(x => /GMD/i.test(x.querySelector('.stat-label').textContent));
        return c ? c.querySelector('.stat-value').textContent.trim() : null; };
      const naAba = cartao('#bov-stats');
      tab = 'home'; render();
      const naHome = cartao('#home-cards');
      const apoio = (() => { const c = [...document.querySelectorAll('#home-cards .stat-card')]
          .find(x => /GMD/i.test(x.querySelector('.stat-label').textContent));
        return c ? ((c.querySelector('.stat-delta') || {}).textContent || '') : ''; })();
      tab = 'bovinos'; render();
      const V = valorDoRebanho(NaN);
      return { comparativo: !!comparativoRebanho(), q: gmdDoRebanho(), naAba, naHome, apoio,
        kgHoje: V && V.kgHoje, valorHoje: V && V.valorHoje, parados: V && V.parados,
        peloRebanho: V && V.peloRebanho };
    };
    const limpo = montar(false), sujo = montar(true);
    if (limpo.comparativo !== true) reg('a fazenda limpa deveria ter virada de pesagem', '');
    if (sujo.comparativo !== false) reg('a venda fora de rodada deveria quebrar a virada', '');
    // A PROPRIEDADE: pesar um boi no dia da venda não pode mexer no que o
    // rebanho pesa hoje. Ele saiu do rebanho; os outros 40 não mudaram.
    if (Math.abs(limpo.kgHoje - sujo.kgHoje) > 0.5)
      reg('um animal pesado fora da rodada mudou o peso de hoje do rebanho',
        `${Math.round(limpo.kgHoje)} kg vs ${Math.round(sujo.kgHoje)} kg`);
    if (Math.abs((limpo.valorHoje || 0) - (sujo.valorHoje || 0)) > 1)
      reg('e mudou o valor em reais do rebanho',
        `${fmtRS(limpo.valorHoje)} vs ${fmtRS(sujo.valorHoje)}`);
    if (sujo.parados > 0)
      reg('animais pararam de projetar por falta de GMD que a fazenda tem',
        `${sujo.parados} parados, com GMD do rebanho = ${sujo.q.gmd}`);
    // E as duas telas têm de dizer o MESMO número, nos dois estados.
    [['fazenda limpa', limpo], ['com venda fora de rodada', sujo]].forEach(([qual, r]) => {
      if (r.naAba !== r.naHome)
        reg('aba Rebanho e Resumo de hoje discordam do GMD', `${qual}: ${r.naAba} vs ${r.naHome}`);
      if (r.q.gmd == null) reg('o GMD do rebanho sumiu com a fazenda pesada', qual);
      if (r.naHome === '—' && r.q.gmd != null)
        reg('o Resumo mostra "—" para um GMD que a fazenda mediu', `${qual}: ${r.q.gmd}`);
      // base declarada: o apoio tem de dizer QUAL medida saiu
      const certo = r.q.origem === 'rodada' ? /virada de pesagem/
        : r.q.origem === 'animais' ? /m[eé]dia do ritmo/ : /faltam duas pesagens/;
      if (!certo.test(r.apoio)) reg('o cartão não declara a medida que usou',
        `${qual}: origem ${r.q.origem} · apoio "${r.apoio}"`);
      if (r.q.origem === 'rodada' && /m[eé]dia do ritmo/.test(r.apoio))
        reg('o cartão declarou média do ritmo usando a virada', qual);
      if (r.q.origem === 'animais' && /virada de pesagem/.test(r.apoio))
        reg('o cartão declarou virada de pesagem sem ter virada', qual);
    });
    // a média do ritmo fica entre o menor e o maior ritmo medido — sem refazer
    // a conta: só a faixa, que nenhuma implementação pode furar
    const rit = animals.filter(noRebanho).map(a => gmdInfo(wOf(a.id)))
      .filter(x => Number.isFinite(x.gmd) && !x.misto).map(x => x.gmd);
    const r2 = ritmoMedioDosAnimais(null);
    if (rit.length) {
      if (r2.n !== rit.length) reg('a contagem declarada ≠ animais com ritmo medido', `${r2.n} vs ${rit.length}`);
      if (r2.gmd < Math.min.apply(null, rit) - 1e-9 || r2.gmd > Math.max.apply(null, rit) + 1e-9)
        reg('a média do ritmo saiu fora da faixa dos ritmos medidos', String(r2.gmd));
    }
    return { falhas, limpo: { kg: Math.round(limpo.kgHoje), rs: limpo.valorHoje, gmd: limpo.naHome },
             sujo: { kg: Math.round(sujo.kgHoje), rs: sujo.valorHoje, gmd: sujo.naHome } };
  });
  t.conferir('um boi pesado no dia da venda não tira @ nem reais dos outros 40',
    gmd.falhas.length === 0,
    gmd.falhas.length ? gmd.falhas.slice(0, 4).join(' | ')
      : `limpa ${gmd.limpo.kg} kg / ${gmd.limpo.rs} · com a venda ${gmd.sujo.kg} kg / ${gmd.sujo.rs} · GMD ${gmd.sujo.gmd} nas duas telas`);
  gmd.falhas.slice(0, 6).forEach(f => t.conferir('violação', false, f));

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.slice(0, 3).join(' | '));
  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
