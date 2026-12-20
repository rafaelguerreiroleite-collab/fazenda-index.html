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
      animals.push({ id, ident: String(100 + i), sex: i % 2 ? 'M' : 'F',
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
    animals.push({ id: 'a13', ident: '113', sex: 'M', entryDate: d(-90), entryWeight: 250 });
    weighings.push({ id: 'w13', animalId: 'a13', date: d(-45), weight: 290, jejum: false });
    // Um animal nunca pesado: peso de hoje tem de sair "—", nunca zero.
    animals.push({ id: 'a14', ident: '114', sex: 'F', entryDate: d(-10), entryWeight: 200 });

    items = [{ id: 'i1', name: 'Ração engorda', unit: 'kg' }, { id: 'i2', name: 'Sal mineral', unit: 'kg' },
             { id: 'i3', name: 'Vermífugo', unit: 'un' }];
    moves = [
      { id: 'm1', itemId: 'i1', type: 'entrada', qty: 1000, unitCost: 2.35, date: d(-100) },
      { id: 'm2', itemId: 'i1', type: 'entrada', qty: 500, unitCost: 2.80, date: d(-50) },
      { id: 'm3', itemId: 'i1', type: 'saida', qty: 1200, date: d(-20) },
      { id: 'm4', itemId: 'i2', type: 'entrada', qty: 300, unitCost: 1.90, date: d(-70) },
      { id: 'm5', itemId: 'i3', type: 'entrada', qty: 40, unitCost: 18.50, date: d(-15) }
    ];
    // OS CAMPOS SÃO tipo/qtd/valor, não type/n/total.
    //
    // Com os nomes errados, cabecasDe(m) devolvia 0 e REB_TIPOS[m.tipo] caía no
    // padrão: a aba Compras era desenhada com um movimento degenerado — zero
    // cabeças, valor vazio, tudo etiquetado "Compra" — e as conferências de
    // tela passavam sem nunca ter visto um movimento de rebanho de verdade.
    // Terceiro campo que escrevi errado nesta fazenda de teste; por isso agora
    // há uma conferência de que o movimento aparece na tela com as cabeças.
    rebmov = [
      { id: 'rm1', tipo: 'inicial', qtd: 14, date: d(-400), valor: 98000, pesoMedio: 190 },
      { id: 'rm2', tipo: 'compra', qtd: 25, date: d(-200), valor: 162500, pesoMedio: 240, cat: 'Novilho' },
      { id: 'rm3', tipo: 'venda', qtd: 5, date: d(-30), valor: 41000, pesoMedio: 420 }
    ];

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
  // '105' é o BRINCO de um animal desta fazenda, e entrou aqui porque a fazenda
  // de teste nasceu com o campo errado: era `tag`, e o aplicativo lê `ident`.
  // Com o campo errado todo animal ficava sem brinco, e nenhuma das buscas
  // tocava no caminho que o dono mais usa — achar um boi pelo número da chapa.
  // A bateria passava verde conferindo busca que não encontrava nada.
  const BUSCAS = LARGURA >= 2 ? ['', 'gado', '105', 'zzz-nao-existe'] : [''];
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
        animals.push({ id, ident: String(600 + i), sex: 'M', entryDate: d(-400), entryWeight: 200 });
        weighings.push({ id: 'gw' + i + 'a', animalId: id, date: d(-120), weight: 300, jejum: false });
        weighings.push({ id: 'gw' + i + 'b', animalId: id, date: d(-40), weight: 360, jejum: false }); }
      for (let i = 21; i <= 40; i++) { const id = 'g' + i;      // uma pesagem só
        animals.push({ id, ident: String(600 + i), sex: 'M', entryDate: d(-60), entryWeight: 280 });
        weighings.push({ id: 'gw' + i, animalId: id, date: d(-40), weight: 300, jejum: false }); }
      if (comVendaForaDeRodada) {
        animals.push({ id: 'gv', ident: '699', sex: 'M', entryDate: d(-400), entryWeight: 205,
          sold: true, soldDate: d(-15), soldPrice: 9600, soldWeight: 480 });
        weighings.push({ id: 'gwv', animalId: 'gv', date: d(-15), weight: 480, jejum: false });
      }
      custoParams.precoArroba = 340;
      recomputarLivros();
      tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();
      const cartao = raiz => { const c = [...document.querySelectorAll(raiz + ' .stat-card')]
          .find(x => /GMD/i.test(x.querySelector('.stat-label').textContent));
        return c ? { valor: c.querySelector('.stat-value').textContent.trim(),
                     rotulo: c.querySelector('.stat-label').textContent.trim(),
                     apoio: ((c.querySelector('.stat-delta') || {}).textContent || '').trim() } : null; };
      const aba = cartao('#bov-stats');
      // A nota do bloco do GMD cita um cartão PELO NOME, entre aspas. O nome
      // citado tem de existir na tela: ela dizia "GMD médio" depois de o rótulo
      // virar "GMD médio por animal", mandando o dono procurar o que não há.
      const nota = ($('bov-gmd-pes-nota') || {}).textContent || '';
      const rotulosDaAba = [...document.querySelectorAll('#bov-stats .stat-label')]
        .map(x => x.textContent.trim());
      const citados = (nota.match(/"([^"]{3,40})"/g) || []).map(s => s.slice(1, -1));
      tab = 'home'; render();
      const home = cartao('#home-cards');
      tab = 'bovinos'; render();
      const V = valorDoRebanho(NaN);
      return { comparativo: !!comparativoRebanho(), q: gmdDoRebanho(),
        porAnimal: ritmoMedioDosAnimais(null).gmd, aba, home, citados, rotulosDaAba,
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
    // CADA TELA MOSTRA O NÚMERO QUE ELA DECLARA — NÃO O NÚMERO DA OUTRA.
    //
    // Aqui estava "aba Rebanho e Resumo de hoje discordam do GMD", exigindo que
    // as duas telas dissessem o MESMO número. Era regra errada, e verde: nesta
    // fazenda as duas medidas dão 0,750 por acidente (todo animal com duas
    // pesagens tem o mesmo intervalo), então a conferência nunca teve de
    // escolher um lado. Quando o cenário passou a distinguir, ela acusou — e a
    // "correção" que ela pedia era apagar uma das duas medidas, que o cabeçalho
    // da bateria gmdvarredura registra como deliberadas desde antes.
    //
    // A propriedade certa não é igualdade: é que o número que cada tela mostra
    // seja reproduzível pela base que ela própria declara.
    [['fazenda limpa', limpo], ['com venda fora de rodada', sujo]].forEach(([qual, r]) => {
      if (r.q.gmd == null) reg('o GMD do rebanho sumiu com a fazenda pesada', qual);
      if (!r.aba || !r.home) { reg('faltou o cartão de GMD em alguma das duas telas', qual); return; }
      if (r.home.valor === '—' && r.q.gmd != null)
        reg('o Resumo mostra "—" para um GMD que a fazenda mediu', `${qual}: ${r.q.gmd}`);
      if (r.q.gmd != null && r.home.valor !== fmtN(r.q.gmd, 2))
        reg('o Resumo mostra um número que a base dele não reproduz',
          `${qual}: tela ${r.home.valor} · gmdDoRebanho ${fmtN(r.q.gmd, 2)}`);
      if (r.porAnimal != null && r.aba.valor !== fmtN(r.porAnimal, 2))
        reg('a aba Rebanho mostra um número que a base dela não reproduz',
          `${qual}: tela ${r.aba.valor} · média por animal ${fmtN(r.porAnimal, 2)}`);
      // base declarada: o apoio tem de dizer QUAL medida saiu
      const certo = r.q.origem === 'rodada' ? /virada de pesagem/
        : r.q.origem === 'animais' ? /m[eé]dia do ritmo/ : /faltam duas pesagens/;
      if (!certo.test(r.home.apoio)) reg('o cartão não declara a medida que usou',
        `${qual}: origem ${r.q.origem} · apoio "${r.home.apoio}"`);
      if (r.q.origem === 'rodada' && /m[eé]dia do ritmo/.test(r.home.apoio))
        reg('o cartão declarou média do ritmo usando a virada', qual);
      if (r.q.origem === 'animais' && /virada de pesagem/.test(r.home.apoio))
        reg('o cartão declarou virada de pesagem sem ter virada', qual);
      // A nota do bloco manda procurar um cartão pelo nome: o nome tem de estar
      // escrito em algum rótulo da mesma tela.
      r.citados.forEach(nome => {
        if (!r.rotulosDaAba.some(rot => rot === nome))
          reg('a nota cita um cartão que não existe na tela',
            `${qual}: "${nome}" · rótulos: ${r.rotulosDaAba.join(' | ')}`);
      });
    });
    // ===== o cenário que SEPARA as duas medidas do rebanho =====
    //
    // A conferência "aba Rebanho e Resumo de hoje discordam do GMD" já estava
    // aqui, e estava verde — porque nesta fazenda as duas medidas davam o mesmo
    // 0,750 por acidente: todo animal com duas pesagens tinha o MESMO intervalo,
    // e aí a média do ritmo de cada um e a virada de curral são o mesmo número.
    // Conferência verde sobre cenário que não distingue não prova nada.
    //
    // Medido no aplicativo com um rebanho que distingue — seis dos vinte com uma
    // pesagem mais antiga, de ganho fraco: Resumo 0,29 e aba Rebanho 0,27, no
    // mesmo segundo, os dois escritos como "o GMD do rebanho" e o da aba sem
    // dizer de onde saiu. Este bloco monta esse rebanho e cobra: que o cenário
    // de fato separa as medidas, que cada tela mostre a SUA, que os dois nomes
    // sejam diferentes, e que nenhum dos dois apoios empreste o nome do outro.
    const sep = (() => {
      animals = []; weighings = []; bovT = []; avT = []; gerT = []; items = []; moves = []; rebmov = [];
      for (let i = 1; i <= 20; i++) {
        const id = 'p' + i;
        animals.push({ id, ident: String(700 + i), sex: 'M', entryDate: d(-400), entryWeight: 200 });
        // Os seis primeiros ganharam pouco num trecho mais antigo: é esse trecho
        // que puxa a média da vida inteira para baixo sem tocar na virada.
        if (i <= 6) weighings.push({ id: 'pw' + i + '0', animalId: id, date: d(-260), weight: 295, jejum: false });
        weighings.push({ id: 'pw' + i + 'a', animalId: id, date: d(-185), weight: 300, jejum: false });
        weighings.push({ id: 'pw' + i + 'b', animalId: id, date: d(-62), weight: 336, jejum: false });
      }
      custoParams.precoArroba = 340;
      recomputarLivros();
      tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();
      const le = raiz => { const c = [...document.querySelectorAll(raiz + ' .stat-card')]
          .find(x => /GMD/i.test(x.querySelector('.stat-label').textContent));
        return c ? { valor: c.querySelector('.stat-value').textContent.trim(),
                     rotulo: c.querySelector('.stat-label').textContent.trim(),
                     apoio: ((c.querySelector('.stat-delta') || {}).textContent || '').trim() } : null; };
      const aba = le('#bov-stats');
      // A base do cartão da aba mora na linha de baixo, não dentro dele: dentro
      // ela empurrava a lista de animais 59 px abaixo da dobra do iPhone.
      const notaDaAba = ($('bov-gmd-nota') || {}).textContent || '';
      const notaDoBloco = ($('bov-gmd-pes-nota') || {}).textContent || '';
      const rotulosDaAba = [...document.querySelectorAll('#bov-stats .stat-label')]
        .map(x => x.textContent.trim());
      tab = 'home'; render();
      const home = le('#home-cards');
      tab = 'bovinos'; render();
      return { aba, home, notaDaAba, notaDoBloco, rotulosDaAba, comparativo: !!comparativoRebanho(),
        rodada: gmdDoRebanho().gmd, porAnimal: ritmoMedioDosAnimais(null).gmd };
    })();
    if (!sep.comparativo) reg('o cenário das duas medidas perdeu a virada de curral', '');
    // A prova de que o cenário distingue: sem esta linha, tudo abaixo pode
    // passar com as duas medidas valendo o mesmo, que foi o defeito original.
    if (!(Math.abs(sep.rodada - sep.porAnimal) > 0.01))
      reg('o cenário não separou virada de curral de média por animal',
        `rodada ${fmtN(sep.rodada, 4)} vs por animal ${fmtN(sep.porAnimal, 4)}`);
    if (!sep.aba || !sep.home) reg('faltou o cartão de GMD em alguma das duas telas', '');
    else {
      // CADA TELA MOSTRA A SUA MEDIDA, com o cenário que as separa.
      if (sep.aba.valor !== fmtN(sep.porAnimal, 2))
        reg('a aba Rebanho não mostra a média por animal que o rótulo promete',
          `tela ${sep.aba.valor} · por animal ${fmtN(sep.porAnimal, 3)}`
          + ` · virada ${fmtN(sep.rodada, 3)}`);
      if (sep.home.valor !== fmtN(sep.rodada, 2))
        reg('o Resumo não mostra a virada de curral que o apoio dele declara',
          `tela ${sep.home.valor} · virada ${fmtN(sep.rodada, 3)}`
          + ` · por animal ${fmtN(sep.porAnimal, 3)}`);
      // DOIS NÚMEROS DIFERENTES NÃO PODEM TER O MESMO NOME. É o defeito que o
      // dono relatou: ele leu "GMD médio" na aba e "GMD do rebanho" no Resumo
      // como a mesma conta e perguntou qual valia.
      if (sep.aba.rotulo.toLowerCase() === sep.home.rotulo.toLowerCase())
        reg('duas contas diferentes com o mesmo nome na tela',
          `"${sep.aba.rotulo}" nas duas, valendo ${sep.aba.valor} e ${sep.home.valor}`);
      // Base declarada NAS DUAS telas: antes a aba Rebanho dizia só "fraco".
      // No Resumo a base é o apoio do próprio cartão; na aba Rebanho ela é a
      // linha logo abaixo da grade, onde os cartões de peso já declaram a deles
      // — dentro do cartão não cabe (115 px de largura, uma linha).
      if (!/\d+ animais/.test(sep.home.apoio))
        reg('o cartão não diz sobre quantos animais é o número', `Resumo: "${sep.home.apoio}"`);
      if (!/virada de pesagem/.test(sep.home.apoio))
        reg('o Resumo não declara a virada que usou', `"${sep.home.apoio}"`);
      if (!/fraco|regular|bom|ótimo/i.test(sep.aba.apoio))
        reg('o cartão da aba não diz em palavra se o ritmo é bom', `"${sep.aba.apoio}"`);
      // A LINHA DE BAIXO TEM DE DECLARAR O CARTÃO PELO NOME, COM A UNIDADE, A
      // CONTAGEM E O CORTE DA FAIXA. "regular" sozinho é julgamento sem régua:
      // o dono perguntou de onde vinha o "fraco" e os cortes só existiam no
      // código. Tudo isso vive aqui porque dentro do cartão não cabe — 115 px
      // de largura, uma linha, e passar disso joga a lista fora da tela.
      // A base do cartão — nome, unidade, método e contagem — é declarada na
      // nota do bloco de GMD, que é a única parte desta tela com espaço: medido,
      // frase nova em qualquer outro lugar joga a lista de animais para fora da
      // tela do iPhone (390×844, 60 animais: a dobra fica em 701 px e a tela já
      // estava em 693).
      // O PEDAÇO DA NOTA QUE FALA DO CARTÃO, achado pelo nome do cartão e não
      // por frase decorada: é a base dele que está sendo conferida, e o resto
      // da nota fala de outra conta (e usa, com razão, as palavras "curral" e
      // "rebanho" — por isso a conferência não pode varrer a nota inteira).
      const fraseDoCartao = sep.notaDoBloco.split(/[;.]/)
        .find(f => f.indexOf(sep.aba.rotulo) >= 0) || '';
      if (!fraseDoCartao)
        reg('a nota do bloco não fala do cartão pelo nome',
          `"${sep.aba.rotulo}" · ${sep.notaDoBloco.slice(0, 160)}`);
      else [[/kg\/dia/, 'a unidade'], [/\d+ animais/, 'sobre quantos animais é']]
        .forEach(([re, oque]) => {
          if (!re.test(fraseDoCartao))
            reg('a base do cartão da aba Rebanho não diz ' + oque, fraseDoCartao.trim());
        });
      // OS QUATRO CORTES, POR EXTENSO, NA MESMA TELA. A palavra "regular" e a
      // cor das barras saem da mesma régua, e sem ela não há o que conferir —
      // o dono perguntou de onde vinha o "fraco". Cobra os três cortes e as
      // quatro palavras: faltar um é faixa sem régua de novo.
      ['0,40', '0,80', '1,20', 'fraco', 'regular', 'bom', 'ótimo'].forEach(pedaco => {
        if (sep.notaDoBloco.indexOf(pedaco) < 0)
          reg('a régua das faixas de GMD não diz "' + pedaco + '"', sep.notaDoBloco.slice(-200));
      });
      // E O APOIO DE UMA NÃO PODE USAR O NOME DA OUTRA. Base declarada que
      // empresta o nome da medida que não usou faz o conferidor achar a palavra
      // certa no lugar errado — já aconteceu no apoio do Resumo.
      if (/virada|rodada|curral/i.test(sep.aba.apoio + ' ' + fraseDoCartao))
        reg('a base da aba Rebanho usa o nome da medida que ela não fez',
          sep.aba.apoio + ' || ' + fraseDoCartao.trim());
      // O "antes" voltou? Era um segundo GMD, feito de outra população, colado
      // no apoio sem dizer de onde vinha — 0,10 ao lado de 0,27.
      if (/\bantes\b/.test(sep.aba.apoio + ' ' + sep.notaDaAba))
        reg('voltou o "antes" sem base declarada no cartão do Rebanho',
          sep.aba.apoio + ' || ' + sep.notaDaAba.slice(0, 120));
    }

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
    // ---- O MESMO PASTO ANDA A UM RITMO SÓ ----
    //
    // O cenário acima tinha ganho constante, e por isso o ritmo recente e o da
    // vida inteira davam o mesmo número: ele não conseguia distinguir as duas
    // medidas. Com seca no meio e águas depois elas DIVERGEM (0,550 contra
    // 1,000), e aí aparece o defeito que a primeira versão do conserto deixou
    // passar: quem tem ritmo próprio andava a 1,000 e quem não tem andava a
    // 0,550, bois do mesmo lote comendo a mesma coisa nos mesmos 40 dias.
    const secaEAguas = quebrar => {
      animals = []; weighings = [];
      for (let i = 1; i <= 20; i++) { const id = 's' + i;
        animals.push({ id, ident: String(800 + i), sex: 'M', entryDate: d(-400), entryWeight: 200 });
        weighings.push({ id: 'sw' + i + 'a', animalId: id, date: d(-240), weight: 260, jejum: false });
        weighings.push({ id: 'sw' + i + 'b', animalId: id, date: d(-120), weight: 290, jejum: false });
        weighings.push({ id: 'sw' + i + 'c', animalId: id, date: d(-40), weight: 370, jejum: false }); }
      for (let i = 21; i <= 40; i++) { const id = 's' + i;      // uma pesagem só
        animals.push({ id, ident: String(800 + i), sex: 'M', entryDate: d(-60), entryWeight: 300 });
        weighings.push({ id: 'sw' + i, animalId: id, date: d(-40), weight: 320, jejum: false }); }
      if (quebrar) {
        animals.push({ id: 'sv', ident: '899', sex: 'M', entryDate: d(-400), entryWeight: 205,
          sold: true, soldDate: d(-15), soldPrice: 9600, soldWeight: 480 });
        weighings.push({ id: 'swv', animalId: 'sv', date: d(-15), weight: 480, jejum: false });
      }
      custoParams.precoArroba = 340;
      recomputarLivros();
      tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();
      const q2 = gmdDoRebanho();
      const com = pesoHojeDoAnimal(animals.find(a => a.id === 's1'), q2.gmd, hoje);
      const sem = pesoHojeDoAnimal(animals.find(a => a.id === 's21'), q2.gmd, hoje);
      const V2 = valorDoRebanho(NaN);
      return { q: q2, com, sem, kgHoje: V2.kgHoje, valorHoje: V2.valorHoje, parados: V2.parados };
    };
    const inteira = secaEAguas(false), quebrada = secaEAguas(true);
    // ---- A RÉGUA DO RITMO VALE TAMBÉM PARA A MÉDIA DO REBANHO ----
    //
    // Três animais que NÃO podem entrar no ritmo do rebanho, cada um por um
    // motivo, todos com ganho absurdo de propósito (3 kg/dia): se algum entrar,
    // a média sai da faixa dos ritmos que valem e a conferência acusa.
    //
    //   · intervalo curto demais — dois dias de balança é rúmen, não ganho;
    //   · condição misturada — jejum contra cheio é água, não carne;
    //   · animal VENDIDO — ele saiu do rebanho, o ritmo dele não é mais do lote.
    //
    // Sem estes três a conferência passava verde com a média aceitando
    // qualquer intervalo e contando boi vendido: medido, as duas mutações
    // escaparam.
    const comIntrusos = () => {
      // secaEAguas(TRUE): com a rodada inteira o GMD sai da virada de curral e
      // a reserva nem chega a ser chamada — a primeira versão deste bloco
      // media o ramo errado e as duas mutações escaparam em silêncio.
      secaEAguas(true);
      const antes = gmdDoRebanho();
      if (antes.origem !== 'animais') reg('o bloco dos intrusos não caiu na reserva', String(antes.origem));
      animals.push({ id: 'x1', ident: '901', sex: 'M', entryDate: d(-400), entryWeight: 300 });
      weighings.push({ id: 'xw1a', animalId: 'x1', date: d(-42), weight: 300, jejum: false });
      weighings.push({ id: 'xw1b', animalId: 'x1', date: d(-40), weight: 306, jejum: false });  // 2 dias
      animals.push({ id: 'x2', ident: '902', sex: 'M', entryDate: d(-400), entryWeight: 300 });
      weighings.push({ id: 'xw2a', animalId: 'x2', date: d(-130), weight: 300, jejum: true });
      weighings.push({ id: 'xw2b', animalId: 'x2', date: d(-40), weight: 570, jejum: false }); // condição mista
      animals.push({ id: 'x3', ident: '903', sex: 'M', entryDate: d(-400), entryWeight: 300,
        sold: true, soldDate: d(-10), soldPrice: 9000, soldWeight: 600 });
      weighings.push({ id: 'xw3a', animalId: 'x3', date: d(-130), weight: 300, jejum: false });
      weighings.push({ id: 'xw3b', animalId: 'x3', date: d(-40), weight: 570, jejum: false }); // vendido
      recomputarLivros(); render();
      return { antes, depois: gmdDoRebanho() };
    };
    const intr = comIntrusos();
    if (Math.abs(intr.antes.gmd - intr.depois.gmd) > 1e-9 || intr.antes.n !== intr.depois.n)
      reg('o ritmo do rebanho aceitou animal que a régua recusa',
        `antes ${fmtN(intr.antes.gmd, 3)} em ${intr.antes.n} · depois ${fmtN(intr.depois.gmd, 3)} em ${intr.depois.n}`);
    // que o cenário de fato separa as duas medidas — senão não prova nada
    const umAnimal = wOf('s1');
    if (!(Math.abs(gmdRecent(umAnimal) - gmdInfo(umAnimal).gmd) > 0.3))
      reg('o cenário de seca e águas não separou ritmo recente de ritmo da vida inteira',
        `${gmdRecent(umAnimal)} vs ${gmdInfo(umAnimal).gmd}`);
    [['rodada inteira', inteira], ['rodada quebrada', quebrada]].forEach(([qual, r]) => {
      if (r.com.gmd == null || r.sem.gmd == null)
        reg('algum grupo ficou sem GMD', qual);
      else if (Math.abs(r.com.gmd - r.sem.gmd) > 1e-9)
        reg('bois do mesmo pasto projetados a ritmos diferentes',
          `${qual}: com ritmo próprio ${fmtN(r.com.gmd, 3)} · sem ritmo ${fmtN(r.sem.gmd, 3)}`);
      if (r.parados > 0) reg('animais parados com a fazenda pesada', qual);
    });
    if (Math.abs(inteira.kgHoje - quebrada.kgHoje) > 0.5)
      reg('quebrar a rodada mudou o peso de hoje (seca e águas)',
        `${Math.round(inteira.kgHoje)} vs ${Math.round(quebrada.kgHoje)} kg`);
    if (Math.abs(inteira.valorHoje - quebrada.valorHoje) > 1)
      reg('quebrar a rodada mudou o valor do rebanho (seca e águas)',
        `${fmtRS(inteira.valorHoje)} vs ${fmtRS(quebrada.valorHoje)}`);
    return { falhas,
             sep: { aba: sep.aba && sep.aba.valor, home: sep.home && sep.home.valor,
                    rodada: fmtN(sep.rodada, 3), porAnimal: fmtN(sep.porAnimal, 3) },
             limpo: { kg: Math.round(limpo.kgHoje), rs: limpo.valorHoje, gmd: limpo.home && limpo.home.valor },
             sujo: { kg: Math.round(sujo.kgHoje), rs: sujo.valorHoje, gmd: sujo.home && sujo.home.valor },
             secaInteira: Math.round(inteira.valorHoje), secaQuebrada: Math.round(quebrada.valorHoje),
             ritmoCom: inteira.com.gmd, ritmoSem: inteira.sem.gmd };
  });
  t.conferir('um boi pesado no dia da venda não tira @ nem reais dos outros 40',
    gmd.falhas.length === 0,
    gmd.falhas.length ? gmd.falhas.slice(0, 4).join(' | ')
      : `limpa ${gmd.limpo.kg} kg / ${gmd.limpo.rs} · com a venda ${gmd.sujo.kg} kg / ${gmd.sujo.rs} · Resumo ${gmd.sujo.gmd}`
        + ` · seca e águas: ${gmd.secaInteira} vs ${gmd.secaQuebrada}, ritmo ${gmd.ritmoCom} para os dois grupos`
        + ` · duas medidas separadas (virada ${gmd.sep.rodada} vs por animal ${gmd.sep.porAnimal})`
        + ` e cada tela mostra a sua: Resumo ${gmd.sep.home} · aba ${gmd.sep.aba}`);
  gmd.falhas.slice(0, 6).forEach(f => t.conferir('violação', false, f));

  // ===== 5b. nenhuma tela afirma o que não mediu =====
  //
  // Cinco defeitos medidos na auditoria de 20/12/26, todos da mesma família: a
  // tela escrevia uma coisa e a conta por trás era outra. Nenhum derrubava o
  // aplicativo, e por isso nenhum apareceu em bateria alguma — passaram meses
  // sendo lidos como verdade.
  //
  //   1. "19 animal(is) sem pesar desde 13/08/26" com o cartão ao lado dizendo
  //      "Últ. pesagem 19/10/26": 17 dos 19 tinham sido pesados em 19/10, e a
  //      data era a do mais atrasado, apresentada como a de todos;
  //   2. "A pagar R$ 135.943,95" sem dizer que já estava dentro do "Saldo do
  //      período R$ −143.982,29" logo acima — quem soma conta duas vezes;
  //   3. "R$ 15,24" embaixo do rótulo "KG NA COMPRA";
  //   4. o gráfico da ficha escrevendo "248 kg", que não era nem a balança
  //      (246) nem a estimativa (262): era o topo da escala com 8% de folga;
  //   5. a coluna "Jejum" em branco em toda linha, sendo ela quem decide se
  //      duas pesagens podem ser comparadas.
  //
  // As conferências abaixo são de PROPRIEDADE: nenhuma refaz a conta da tela.
  // Elas leem o que está escrito e cobram que exista o fato por trás.
  t.secao('5b. nenhuma tela afirma o que não mediu');
  const afirma = await pagina.evaluate(() => {
    const falhas = [];
    const reg = (n, d) => { if (falhas.length < 20) falhas.push(n + ' :: ' + d); };
    const hoje = todayISO();
    const d = n => { const x = new Date(hoje + 'T12:00'); x.setDate(x.getDate() + n);
                     return x.toISOString().slice(0, 10); };
    animals = []; weighings = []; items = []; moves = []; rebmov = []; avT = []; gerT = [];
    // 16 animais pesados na última rodada e 2 parados desde muito antes: é o
    // formato que produziu a frase errada. Sem os 2 atrasados, a data do aviso
    // coincide com a da balança e a conferência não distingue nada.
    for (let i = 1; i <= 18; i++) {
      const id = 'q' + i;
      animals.push({ id, ident: String(290 + i), sex: 'M', entryDate: d(-300), entryWeight: 200 });
      weighings.push({ id: 'qa' + i, animalId: id, date: d(-185), weight: 210 + i, jejum: false });
      weighings.push({ id: 'qb' + i, animalId: id,
        date: i <= 16 ? d(-62) : d(-129), weight: 246 + i, jejum: false });
    }
    bovT = [
      { id: 'z1', date: d(-15), type: 'saida', amount: 8038.34, category: 'Ração/insumos' },
      { id: 'z2', date: d(-18), type: 'saida', amount: 135943.95, category: 'Compra de gado', venc: d(26) }
    ];
    custoParams = Object.assign({}, custoParams, { gmd: 0.55, salPct: 0.3, salPreco: 4.5,
      sanidade: 12, mo: 18, terra: 25, rend: 50, pesoCompra: 210, valorCompra: 3200,
      pesoVenda: 480, precoArroba: 400 });
    recomputarLivros();

    // ---- 1. o aviso de pesagem contra o cartão da última balança ----
    tab = 'home'; detailAnimal = null; render();
    const aviso = ([...document.querySelectorAll('#home-atencao p')]
      .map(p => p.textContent.trim()).find(x => /sem pesar/.test(x))) || '';
    const PARADO_DIAS = 60;
    const paradosReais = animals.filter(noRebanho).filter(a => {
      const ws = wOf(a.id);
      return ws.length && daysBetween(ws[ws.length - 1].date, hoje) > PARADO_DIAS;
    });
    const datas = paradosReais.map(a => wOf(a.id).pop().date).sort();
    if (!aviso) reg('a fazenda tem animais parados e o aviso não apareceu', `${paradosReais.length} parados`);
    else {
      const nDito = Number((aviso.match(/^(\d+)/) || [])[1]);
      if (nDito !== paradosReais.length)
        reg('o aviso conta um número de animais que a fazenda não tem',
          `diz ${nDito}, são ${paradosReais.length}`);
      // A PROPRIEDADE: se a frase declara UMA data para o grupo todo ("todos
      // desde"), então todo animal contado tem de ter aquela data. Se as datas
      // diferem, a frase não pode apresentar uma delas como sendo de todos.
      const todasIguais = datas[0] === datas[datas.length - 1];
      if (/\btodos desde\b/.test(aviso) && !todasIguais)
        reg('o aviso diz "todos desde" com os animais parados em datas diferentes',
          `${datas[0]} … ${datas[datas.length - 1]} · "${aviso}"`);
      if (!todasIguais && !/mais atrasado/.test(aviso))
        reg('o aviso mostra uma data só para animais parados em datas diferentes',
          `${datas[0]} … ${datas[datas.length - 1]} · "${aviso}"`);
      // E não pode brigar com o cartão da última balança, na mesma tela.
      tab = 'bovinos'; seg = 'rebanho'; render();
      const cartaoUlt = [...document.querySelectorAll('#bov-stats .stat-card')]
        .find(x => /últ\. pesagem/i.test(x.querySelector('.stat-label').textContent));
      const dataCartao = cartaoUlt ? cartaoUlt.querySelector('.stat-value').textContent.trim() : '';
      const dataAviso = (aviso.match(/(\d{2}\/\d{2}\/\d{2})/) || [])[1] || '';
      if (dataCartao && dataAviso && dataCartao !== dataAviso && /todos desde|sem pesar desde/.test(aviso))
        reg('o aviso afirma uma data que o cartão da última balança desmente',
          `aviso "${aviso}" · cartão ${dataCartao}`);
      tab = 'home'; render();
    }

    // ---- 2. "A pagar" declara a relação com o Saldo ----
    tab = 'bovinos'; seg = 'financeiro'; render();
    document.querySelectorAll('details[data-dobra]').forEach(x => { x.open = true; });
    ['competencia', 'caixa', 'vencimento'].forEach(r => {
      definirRegime(r); $('bfin-period').value = 'all'; render();
      document.querySelectorAll('details[data-dobra]').forEach(x => { x.open = true; });
      const bloco = ($('bfin-apagar') || {}).textContent || '';
      if (!bloco.trim()) { reg('o bloco "A pagar" sumiu com conta em aberto', r); return; }
      const esperado = r === 'caixa' ? /ainda fora do saldo/i
        : r === 'vencimento' ? /no saldo do mês em que cada uma vence/i
        : /já somado no saldo acima/i;
      if (!esperado.test(bloco))
        reg('o bloco "A pagar" não diz qual é a relação dele com o Saldo',
          `${r}: "${bloco.replace(/\s+/g, ' ').slice(0, 90)}"`);
      // E o fato por trás da frase: por competência, em todo o período, o total
      // a pagar está mesmo DENTRO das saídas. Se um dia deixar de estar, a
      // frase vira mentira e esta conferência cai junto.
      if (r === 'competencia') {
        const aPagar = contasAPagar(arrLivro('bov')).reduce((s, x) => s + x.amount, 0);
        const saidas = arrLivro('bov').filter(x => x.type === 'saida')
          .reduce((s, x) => s + x.amount, 0);
        if (aPagar > saidas + 0.005)
          reg('o "A pagar" diz estar dentro das saídas e é maior que elas',
            `a pagar ${aPagar.toFixed(2)} > saídas ${saidas.toFixed(2)}`);
      }
    });
    definirRegime('competencia'); $('bfin-period').value = 'this-month';

    // ---- 3. rótulo em unidade física sobre valor em reais ----
    seg = 'custos'; render();
    document.querySelectorAll('details[data-dobra]').forEach(x => { x.open = true; });
    const custos = ($('bov-custos') || {}).textContent || '';
    [...document.querySelectorAll('#bov-custos .stat-card')].forEach(c => {
      const valor = (c.querySelector('.stat-value') || {}).textContent || '';
      const rot = ((c.querySelector('.stat-label') || {}).textContent || '').trim();
      // Só o caso medido: rótulo que é exatamente uma unidade de peso e um
      // momento, sem nenhuma palavra de preço, sobre um valor em reais.
      if (/^R\$/.test(valor.trim()) && /^(kg|quilo)s? na (compra|venda)$/i.test(rot))
        reg('rótulo em peso sobre valor em reais', `"${rot}" = ${valor.trim()}`);
    });
    if (!/R\$\/kg na compra/i.test(custos) || !/R\$\/kg na venda/i.test(custos))
      reg('os cartões do preço do quilo não declaram que são R$ por kg', '');

    // ---- 4 e 5. a ficha: o gráfico e a coluna da condição ----
    seg = 'rebanho'; detailAnimal = 'q1'; render();
    const pesos = wOf('q1').map(w => w.weight);
    const textosGrafico = [...document.querySelectorAll('#chart-wrap text')]
      .map(e => e.textContent.trim());
    textosGrafico.filter(txt => /\d\s*kg/.test(txt)).forEach(txt => {
      const n = parseNum((txt.match(/([\d.,]+)\s*kg/) || [])[1]);
      // A PROPRIEDADE: todo peso escrito no gráfico tem de ser um peso que o
      // animal teve na balança. O topo da escala não é peso de ninguém.
      if (!Number.isFinite(n) || !pesos.some(p => Math.abs(p - n) < 0.5))
        reg('o gráfico escreve um peso que o animal nunca teve',
          `"${txt}" · pesagens ${pesos.join(', ')}`);
    });
    const linhas = [...document.querySelectorAll('#weighings-table .wt-row')];
    if (linhas.length !== wOf('q1').length)
      reg('a tabela de pesagens não tem uma linha por pesagem',
        `${linhas.length} linhas para ${wOf('q1').length} pesagens`);
    linhas.forEach((ln, i) => {
      const cel = (ln.querySelector('.flag') || {}).textContent || '';
      if (!cel.trim()) reg('a coluna da condição (jejum) saiu vazia', `linha ${i + 1}`);
    });
    detailAnimal = null; tab = 'home'; render();
    return { falhas, aviso, parados: paradosReais.length,
      grafico: textosGrafico.join(' | '), pesos: pesos.join(', ') };
  });
  t.conferir('aviso, "A pagar", rótulos, gráfico e coluna de jejum dizem o que a conta diz',
    afirma.falhas.length === 0,
    afirma.falhas.length ? afirma.falhas.slice(0, 4).join(' | ')
      : `"${afirma.aviso}" · gráfico ${afirma.grafico} sobre pesagens ${afirma.pesos}`);
  afirma.falhas.slice(0, 6).forEach(f => t.conferir('violação', false, f));

  // ===== 5c. um conceito, um nome; um padrão, três telas =====
  //
  // Também medido em 20/12/26, e também sem derrubar nada:
  //   · Bovinos e Aviários abriam em "Este mês" e a Fazenda em "Este ano", de
  //     modo que "Saldo" numa aba e "Saldo" na outra eram períodos diferentes;
  //   · o mesmo par de números se chamava "Entradas/Saídas" em duas abas e
  //     "Receitas/Custos" na terceira — e "Receita" já é o nome de uma das
  //     classes por natureza, logo abaixo, com outro significado;
  //   · peso −5 respondia "Preencha brinco e peso" com os dois preenchidos, e
  //     valor −500 respondia "Não entendi este valor" tendo entendido.
  t.secao('5c. um conceito, um nome; um padrão, três telas');
  const nomes = await pagina.evaluate(() => {
    const falhas = [];
    const reg = (n, d) => { if (falhas.length < 20) falhas.push(n + ' :: ' + d); };
    // ---- o nome do par de números, nas três telas ----
    const rotulos = raiz => [...document.querySelectorAll(raiz + ' .bc-split .lbl')]
      .map(e => e.textContent.trim().toLowerCase());
    tab = 'bovinos'; seg = 'financeiro'; detailAnimal = null; render();
    const rotBov = rotulos('#bfin-balance');
    tab = 'fazenda'; render();
    const rotFz = rotulos('#fz-balance');
    if (rotBov.length && rotFz.length && rotBov.join('|') !== rotFz.join('|'))
      reg('o mesmo par de números com dois nomes',
        `Bovinos "${rotBov.join('/')}" · Fazenda "${rotFz.join('/')}"`);

    // ---- a causa declarada nas duas recusas de digitação ----
    tab = 'bovinos'; seg = 'rebanho'; render();
    openWeighMode();
    $('wm-ident').value = '291'; $('wm-peso').value = '-5';
    $('wm-save').click();
    const recadoPeso = ($('toast') || {}).textContent || '';
    if (!/negativ/i.test(recadoPeso))
      reg('peso negativo recusado sem dizer que o problema é o sinal', `"${recadoPeso}"`);
    if (weighings.some(w => Number.isFinite(w.weight) && w.weight <= 0))
      reg('gravou pesagem com peso zero ou negativo', '');
    $('wm-peso').value = ''; $('wm-ident').value = '';
    $('weigh-mode').hidden = true; render();

    openTrans ? openTrans(null) : null;
    if ($('t-amount')) {
      $('t-amount').value = '-500';
      mostrarValorLido();
      const recadoValor = ($('t-amount-lido') || {}).textContent || '';
      if (!/negativ/i.test(recadoValor))
        reg('valor negativo recusado com "não entendi" tendo entendido', `"${recadoValor}"`);
      $('t-amount').value = '';
      closeAllM();
    }

    // ---- a arroba do Resumo diz o rendimento que usou ----
    tab = 'home'; render();
    const cartaoPeso = [...document.querySelectorAll('#home-cards .stat-card')]
      .find(x => /peso estimado/i.test(x.querySelector('.stat-label').textContent));
    const apoioPeso = cartaoPeso ? ((cartaoPeso.querySelector('.stat-delta') || {}).textContent || '') : '';
    if (cartaoPeso && !/carcaça/i.test(apoioPeso))
      reg('o cartão de @ do Resumo não diz que a arroba é de carcaça', `"${apoioPeso}"`);
    if (cartaoPeso && !new RegExp(String(Math.round(settings.yield))).test(apoioPeso))
      reg('o cartão de @ do Resumo não diz com que rendimento a converteu',
        `rend. ${settings.yield} · apoio "${apoioPeso}"`);

    // ---- o texto do mês aberto não parece variável vazia ----
    tab = 'bovinos'; seg = 'rebanho'; render();
    document.querySelectorAll('details[data-dobra]').forEach(x => { x.open = true; });
    const notaMes = ($('bov-gmd-mes-nota') || {}).textContent || '';
    if (/Mês com … /.test(notaMes))
      reg('a nota do mês aberto cita o marcador sem nomeá-lo', notaMes.slice(0, 70));
    return { falhas, rotulos: rotBov.join('/'), apoioPeso };
  });
  // O PERÍODO PADRÃO SE LÊ NO ARQUIVO SERVIDO, NÃO NO DOM.
  //
  // A primeira versão desta conferência lia `option.defaultSelected` na página
  // aberta e as três telas respondiam "(nenhum)" — porque
  // atualizarOpcoesPeriodo refaz o innerHTML dos seletores assim que chegam
  // dados, e os `selected` do HTML somem. Ela comparava "(nenhum)" com
  // "(nenhum)" e concordava sempre: conferidor que nunca falha, de novo. O que
  // decide a primeira tela que o dono vê é o atributo no arquivo que vai ao ar,
  // e é esse que esta conferência lê.
  const htmlServido = await (await fetch(s.url + '/index.html')).text();
  const padraoDe = id => {
    const bloco = (htmlServido.match(new RegExp(`<select id="${id}"[\\s\\S]*?</select>`)) || [''])[0];
    const marcado = bloco.match(/<option value="([^"]+)"[^>]*\sselected/);
    return marcado ? marcado[1] : '(nenhum)';
  };
  const padroes = ['bfin-period', 'av-period', 'fz-period'].map(id => [id, padraoDe(id)]);
  const umSo = [...new Set(padroes.map(([, v]) => v))];
  const semPadrao = padroes.filter(([, v]) => v === '(nenhum)');
  const falhasNomes = nomes.falhas.slice();
  if (semPadrao.length)
    falhasNomes.push('seletor de período sem padrão no HTML :: ' + semPadrao.map(([k]) => k).join(', '));
  if (umSo.length > 1)
    falhasNomes.push('as três telas abrem em períodos diferentes :: '
      + padroes.map(([k, v]) => k + '=' + v).join(' · '));
  t.conferir('período padrão igual nas três telas, um nome por conceito, causa declarada nas recusas',
    falhasNomes.length === 0,
    falhasNomes.length ? falhasNomes.slice(0, 4).join(' | ')
      : `todas abrem em "${umSo[0]}" · "${nomes.rotulos}" nas três · @ com "${nomes.apoioPeso}"`);
  falhasNomes.slice(0, 6).forEach(f => t.conferir('violação', false, f));

  // ===== 6. os arquivos que saem da fazenda =====
  //
  // Arquivo é documento: vai para o contador, para o banco e para o sócio, e lá
  // ninguém pode perguntar nada ao aplicativo. Duas propriedades valem em todo
  // arquivo, sem depender de como ele é montado:
  //
  //   · a coluna que DECLARA a base reproduz, na calculadora, o número ao lado
  //     dela. Medido: uma entrada de 1.000 kg a R$ 2,3456 saía com
  //     custo_unitario 2,35 e total 2.345,60 — 1000 x 2,35 dá 2.350,00, R$ 4,40
  //     de diferença numa linha do arquivo do contador;
  //   · nenhuma coluna mistura 1.234,56 com 1234.56. Medido: saldo_acumulado
  //     saía só com ponto decimal, e num Excel em português "49453.64" vira
  //     TEXTO e a coluna não soma — justamente a coluna que o relatório manda
  //     conferir para saber se o arquivo veio inteiro.
  t.secao('6. os arquivos que saem da fazenda fecham na calculadora');
  const arquivos = await pagina.evaluate(() => {
    const falhas = [];
    const reg = (n, d) => { if (falhas.length < 20) falhas.push(n + ' :: ' + d); };
    const hoje = todayISO();
    const d = n => { const x = new Date(hoje + 'T12:00'); x.setDate(x.getDate() + n);
                     return x.toISOString().slice(0, 10); };
    animals = []; weighings = [];
    for (let i = 1; i <= 4; i++) { const id = 'f' + i;
      animals.push({ id, ident: String(950 + i), sex: 'M', entryDate: d(-300), entryWeight: 200 });
      weighings.push({ id: 'fw' + i + 'a', animalId: id, date: d(-120), weight: 300.5, jejum: false });
      weighings.push({ id: 'fw' + i + 'b', animalId: id, date: d(-40), weight: 360.5, jejum: false }); }
    // Custo rateado com quatro casas: é o caso que separa "declarou a base" de
    // "arredondou a base". Com duas casas certinhas a conferência passaria sem
    // conseguir distinguir as versões.
    items = [{ id: 'fi1', name: 'Ração', unit: 'kg' }];
    moves = [{ id: 'fm1', itemId: 'fi1', type: 'entrada', qty: 1000, unitCost: 2.3456, date: d(-60) },
             { id: 'fm2', itemId: 'fi1', type: 'entrada', qty: 333, unitCost: 1.0101, date: d(-50) },
             { id: 'fm3', itemId: 'fi1', type: 'saida', qty: 400, date: d(-20) }];
    rebmov = [{ id: 'fr1', tipo: 'compra', qtd: 25, date: d(-300), valor: 98000.55,
                pesoMedio: 190.5, cat: 'Novilho', linkTrans: null },
              { id: 'fr2', tipo: 'venda', qtd: 5, date: d(-20), valor: 42000.40,
                pesoMedio: 480.2, cat: 'Boi gordo', linkTrans: null }];
    bovT = [{ id: 'fb1', date: d(-50), type: 'saida', amount: 7000.25, category: 'Ração/insumos' },
            { id: 'fb2', date: d(-4), type: 'entrada', amount: 18000, category: 'Venda de gado', venc: d(6) }];
    avT = []; gerT = [{ id: 'fg1', date: d(-7), type: 'saida', amount: 1234567.89, category: 'Benfeitorias' }];
    recomputarLivros(); tab = 'fazenda'; render();

    const pegos = {};
    const dl = window.download;
    window.download = (nome, conteudo) => { pegos[nome] = conteudo; };
    ['menu-exp-pes', 'menu-exp-relatorio', 'menu-exp-tudo', 'menu-exp-bfin',
     'menu-exp-estoque', 'menu-exp-rebmov'].forEach(id => {
      const b = document.getElementById(id); if (b) b.click(); });
    window.download = dl;
    if (Object.keys(pegos).length < 6) reg('algum arquivo não saiu', Object.keys(pegos).join(', '));

    const BR = /^-?\d{1,3}(\.\d{3})*,\d+$/;      // 1.234.567,89
    const MAQ = /^-?\d+\.\d+$/;                   // 1234567.89
    const numBR = v => Number(String(v).replace(/\./g, '').replace(',', '.'));
    Object.keys(pegos).forEach(nome => {
      const lin = (pegos[nome] || '').trim().split('\n').filter(Boolean);
      if (lin.length < 2) return;
      const cab = lin[0].split(';');
      const corpo = lin.slice(1).map(l => l.split(';'));
      // (1) nenhuma coluna mistura as duas convenções
      cab.forEach((c, i) => {
        const vals = corpo.map(l => (l[i] || '').trim()).filter(v => v !== '');
        const br = vals.filter(v => BR.test(v)).length;
        const maq = vals.filter(v => MAQ.test(v)).length;
        if (br && maq) reg('coluna mistura 1.234,56 com 1234.56',
          `${nome} · "${c}" · ${vals.slice(0, 2).join(' / ')}`);
        // uma coluna de dinheiro em português não pode sair só com ponto
        if (maq && !br && !/_numero$/.test(c) && /valor|total|custo|saldo|preco|pre_?o/i.test(c))
          reg('coluna de dinheiro só com ponto decimal (não soma em planilha brasileira)',
            `${nome} · "${c}" · ${vals.slice(0, 2).join(' / ')}`);
      });
      // (2) quantidade x custo_unitario reproduz o total, na calculadora
      const iQ = cab.indexOf('quantidade'), iC = cab.indexOf('custo_unitario'), iT = cab.indexOf('total');
      if (iQ >= 0 && iC >= 0 && iT >= 0) corpo.forEach(l => {
        const q = numBR(l[iQ]), c = numBR(l[iC]), tt = numBR(l[iT]);
        if (![q, c, tt].every(Number.isFinite)) return;
        if (Math.abs(q * c - tt) > 0.005)
          reg('quantidade x custo_unitario não dá o total declarado',
            `${nome} · ${l[iQ]} x ${l[iC]} = ${(q * c).toFixed(2)} mas o arquivo diz ${l[iT]}`);
      });
      // (3) no arquivo de lançamentos, as duas grafias dizem o mesmo número
      const iV = cab.indexOf('valor'), iVN = cab.indexOf('valor_numero');
      const iS = cab.indexOf('saldo_acumulado'), iSN = cab.indexOf('saldo_acumulado_numero');
      [[iV, iVN, 'valor'], [iS, iSN, 'saldo_acumulado']].forEach(([a2, b2, qual]) => {
        if (a2 < 0 || b2 < 0) return;
        corpo.forEach(l => {
          const x = numBR(l[a2]), y = Number(l[b2]);
          if (!Number.isFinite(x) || !Number.isFinite(y)) return;
          if (Math.abs(x - y) > 0.005)
            reg('as duas grafias da mesma coluna discordam', `${nome} · ${qual}: ${l[a2]} vs ${l[b2]}`);
        });
      });
    });

    // (4) o relatório afirma que o saldo dele é o acumulado da última linha do
    // arquivo de lançamentos — a afirmação tem de ser verdade.
    const rel = pegos[Object.keys(pegos).find(n => /^relatorio-fazenda/.test(n))] || '';
    const lanc = pegos['financeiro-fazenda-inteira-fazendajs.csv'] || '';
    const linhaConf = rel.split('\n').find(l => /ENTRADAS E SA/.test(l)) || '';
    const saldoRel = numBR((linhaConf.split(';')[4] || '').trim());
    const linL = lanc.trim().split('\n');
    const iSN2 = (linL[0] || '').split(';').indexOf('saldo_acumulado_numero');
    const acum = iSN2 >= 0 ? Number((linL[linL.length - 1] || '').split(';')[iSN2]) : NaN;
    const soma = LIVROS.flatMap(b => arrLivro(b))
      .reduce((a2, t2) => a2 + (t2.type === 'entrada' ? t2.amount : -t2.amount), 0);
    if (!Number.isFinite(saldoRel) || Math.abs(saldoRel - soma) > 0.005)
      reg('o saldo do relatório ≠ a soma dos lançamentos', `${saldoRel} vs ${soma}`);
    if (!Number.isFinite(acum) || Math.abs(acum - soma) > 0.005)
      reg('o acumulado da última linha ≠ a soma dos lançamentos', `${acum} vs ${soma}`);
    if (!/saldo_acumulado da última linha/.test(rel))
      reg('o relatório deixou de declarar como se confere o saldo', '');
    return { falhas, arquivos: Object.keys(pegos).length, saldoRel, acum, soma };
  });
  t.conferir(`${arquivos.arquivos} arquivos: base declarada reproduz o número, e nenhuma coluna mistura as duas grafias`,
    arquivos.falhas.length === 0,
    arquivos.falhas.length ? arquivos.falhas.slice(0, 4).join(' | ')
      : `saldo do relatório ${arquivos.saldoRel} = acumulado ${arquivos.acum} = soma ${arquivos.soma}`);
  arquivos.falhas.slice(0, 6).forEach(f => t.conferir('violação', false, f));

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.slice(0, 3).join(' | '));
  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
