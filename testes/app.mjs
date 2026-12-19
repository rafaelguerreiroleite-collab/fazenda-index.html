// Confere o resto do aplicativo: GMD, estoque, períodos, rebanho, financeiro,
// entrada de números em português e o comportamento diante de erros.
import { servir, abrirApp, placar, perto } from './apoio.mjs';

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url);
  const t = placar('Aplicativo');
  const eq = (a, b) => perto(a, b);

  // ---------- números em português ----------
  t.secao('leitura de número digitado em português');
  // O ponto sozinho é o caso difícil: em "4.50" ele é decimal (teclado
  // numérico), em "10.000" é de milhar (português escrito). A peneira é grupo
  // exato de três dígitos com parte inteira que não começa com zero — assim
  // "0.850" segue sendo dose/GMD e "10.000" volta a ser dez mil, que era lido
  // como R$ 10,00 no campo de valor.
  for (const [txt, esperado] of [['4,50', 4.5], ['0,850', 0.85], ['415,5', 415.5], ['2500,00', 2500],
    ['1.500,00', 1500], ['1.234.567,89', 1234567.89], ['1500', 1500], ['4.50', 4.5],
    ['10.000', 10000], ['3.000', 3000], ['1.000.000', 1000000], ['-10.000', -10000],
    ['0.850', 0.85], ['1.23', 1.23], ['1.2345', 1.2345], ['0.500', 0.5],
    ['', NaN], ['abc', NaN], ['12,5,7', NaN], ['-', NaN], ['1..2', NaN], ['12.34.567', NaN]]) {
    const obtido = await pagina.evaluate(x => parseNum(x), txt);
    t.conferir(`"${txt}"`, Number.isNaN(esperado) ? Number.isNaN(obtido) : eq(obtido, esperado), '→ ' + obtido);
  }

  // ---------- GMD e datas ----------
  t.secao('GMD e contagem de dias');
  const g = await pagina.evaluate(() => {
    animals = [{ id: 'a1', ident: 'A' }];
    weighings = [{ id: 'w1', animalId: 'a1', date: '2026-01-01', weight: 300 },
                 { id: 'w2', animalId: 'a1', date: '2026-03-02', weight: 360 },
                 { id: 'w3', animalId: 'a1', date: '2026-04-01', weight: 375 }];
    const ws = wOf('a1');
    return { total: gmdTotal(ws), recente: gmdRecent(ws), ordenado: ws.map(w => w.date).join(','),
      bissexto: daysBetween('2024-02-28', '2024-03-01'), comum: daysBetween('2026-02-28', '2026-03-01'),
      ano: daysBetween('2026-01-01', '2027-01-01'), fuso: daysBetween('2026-10-01', '2026-11-01') };
  });
  t.conferir('pesagens ficam em ordem de data', g.ordenado === '2026-01-01,2026-03-02,2026-04-01');
  t.conferir('GMD total = (375−300)/90', eq(g.total, 75 / 90), g.total.toFixed(6));
  t.conferir('GMD recente = (375−360)/30', eq(g.recente, 0.5));
  t.conferir('ano bissexto conta 2 dias', g.bissexto === 2);
  t.conferir('ano comum conta 1 dia', g.comum === 1);
  t.conferir('um ano = 365 dias', g.ano === 365);
  t.conferir('mês com troca de fuso = 31 dias', g.fuso === 31);

  // ---------- estoque ----------
  t.secao('estoque');
  const e = await pagina.evaluate(() => {
    items = [{ id: 'i1', name: 'Sal', unit: 'kg' }];
    moves = [{ id: 'm1', itemId: 'i1', type: 'entrada', date: '2026-01-01', qty: 100, unitCost: 4 },
             { id: 'm2', itemId: 'i1', type: 'entrada', date: '2026-02-01', qty: 50, unitCost: 5 },
             { id: 'm3', itemId: 'i1', type: 'saida', date: '2026-02-10', qty: 30 }];
    return { saldo: qtyOf('i1'), medio: avgCostOf('i1') };
  });
  t.conferir('saldo = 100 + 50 − 30', eq(e.saldo, 120), e.saldo + ' kg');
  t.conferir('custo médio ponderado', eq(e.medio, (100 * 4 + 50 * 5) / 150), 'R$ ' + e.medio.toFixed(4));

  // ---------- filtro de período ----------
  t.secao('filtro de período');
  const per = await pagina.evaluate(() => {
    const z = n => String(n).padStart(2, '0'), iso = (y, m, d) => `${y}-${z(m)}-${z(d)}`;
    const h = new Date(), y = h.getFullYear(), m = h.getMonth() + 1;
    const ant = new Date(y, m - 2, 15);
    return { atual: inPeriod(iso(y, m, 15), 'this-month'),
      anteriorNoAtual: inPeriod(iso(ant.getFullYear(), ant.getMonth() + 1, 15), 'this-month'),
      anterior: inPeriod(iso(ant.getFullYear(), ant.getMonth() + 1, 15), 'last-month'),
      esteAno: inPeriod(iso(y, 1, 1), 'this-year'), anoPassado: inPeriod(iso(y - 1, 6, 15), 'this-year'),
      tudo: inPeriod('1999-01-01', 'all') };
  });
  t.conferir('este mês inclui hoje', per.atual === true);
  t.conferir('este mês exclui o mês anterior', per.anteriorNoAtual === false);
  t.conferir('mês anterior funciona virando o ano', per.anterior === true);
  t.conferir('este ano inclui janeiro', per.esteAno === true);
  t.conferir('este ano exclui o ano passado', per.anoPassado === false);
  t.conferir('todo período inclui tudo', per.tudo === true);

  // ---------- rebanho ----------
  t.secao('estatísticas do rebanho');
  await pagina.evaluate(() => {
    animals = [{ id: 'a1', ident: '1' }, { id: 'a2', ident: '2' }, { id: 'a3', ident: '3', sold: true }];
    weighings = [{ id: 'w1', animalId: 'a1', date: '2026-01-01', weight: 300 },
                 { id: 'w2', animalId: 'a1', date: '2026-04-01', weight: 390 },
                 { id: 'w3', animalId: 'a2', date: '2026-04-01', weight: 410 },
                 { id: 'w4', animalId: 'a3', date: '2026-04-01', weight: 999 }];
    settings.yield = 52; tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();
  });
  const st = await pagina.evaluate(() => [...document.querySelectorAll('#bov-stats .stat-value')].map(x => x.textContent));
  t.conferir('conta só os ativos', st[0] === '2', st[0]);
  // PROPRIEDADE, E NÃO NÚMERO DECORADO.
  //
  // Aqui estavam "400 kg", "13,9 @" e "28 @" escritos à mão — os valores da
  // última balança. No dia em que os cartões passaram a mostrar o peso de HOJE
  // os três quebraram sem que nada estivesse errado, e um número decorado não
  // teria avisado se o vendido tivesse voltado para a conta.
  //
  // O que importa é a propriedade: o animal vendido não pode mudar NADA. Com
  // ele e sem ele na lista, os três cartões têm de sair idênticos.
  const semVendido = await pagina.evaluate(() => {
    animals = animals.filter(a => !a.sold);
    weighings = weighings.filter(w => w.animalId !== 'a3');
    render();
    return [...document.querySelectorAll('#bov-stats .stat-value')].map(x => x.textContent);
  });
  t.conferir('peso médio ignora vendidos', st[3] === semVendido[3], `${st[3]} vs ${semVendido[3]}`);
  t.conferir('média em @ ignora vendidos', st[4] === semVendido[4], `${st[4]} vs ${semVendido[4]}`);
  t.conferir('total em @ ignora vendidos', st[5] === semVendido[5], `${st[5]} vs ${semVendido[5]}`);
  // E a base declarada reproduz o número mostrado, na calculadora, com os
  // valores ARREDONDADOS que estão na tela — que é como o dono confere.
  const num = s => parseFloat(String(s).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
  const pm = num(st[3]), ma = num(st[4]), ta = num(st[5]);
  t.conferir('média em @ é o peso médio × rendimento ÷ 15',
    Math.abs(ma - pm * 0.52 / 15) < 0.08, `${ma} @ vs ${(pm * 0.52 / 15).toFixed(2)} @ (peso médio ${pm} kg, rend. 52%)`);
  t.conferir('total em @ é a média em @ × nº de animais',
    Math.abs(ta - ma * 2) < 1, `${ta} @ vs ${(ma * 2).toFixed(1)} @`);

  // ---------- mortalidade ----------
  // O que importa aqui: o animal morto tem de sair de TODOS os totais, não só
  // da contagem. Um morto que continua somando peso estraga peso médio,
  // arrobas e GMD médio — os números que decidem venda.
  t.secao('mortalidade');
  const comMorto = async morto => pagina.evaluate(m => {
    animals = [{ id: 'v1', ident: '1' }, { id: 'v2', ident: '2' }, { id: 'v3', ident: '3' }];
    if (m) Object.assign(animals[2], { dead: true, deadDate: '2026-08-10', deadCause: 'Picada de cobra' });
    weighings = [{ id: 'vw1', animalId: 'v1', date: '2026-04-01', weight: 300 },
                 { id: 'vw2', animalId: 'v2', date: '2026-04-01', weight: 400 },
                 { id: 'vw3', animalId: 'v3', date: '2026-04-01', weight: 800 }];
    settings.yield = 50; tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();
    return [...document.querySelectorAll('#bov-stats .stat-value')].map(x => x.textContent);
  }, morto);
  const vivos3 = await comMorto(false);
  const vivos2 = await comMorto(true);
  t.conferir('animal morto sai da contagem', vivos3[0] === '3' && vivos2[0] === '2', `${vivos3[0]} → ${vivos2[0]}`);
  t.conferir('sai do peso médio', vivos3[3] === '500 kg' && vivos2[3] === '350 kg', `${vivos3[3]} → ${vivos2[3]}`);
  t.conferir('sai do total em arrobas', vivos3[5] === '50 @' && vivos2[5] === '23 @', `${vivos3[5]} → ${vivos2[5]}`);
  t.conferir('e some da lista do rebanho',
    await pagina.evaluate(() => [...document.querySelectorAll('#animal-list .item-title')].map(e => e.textContent).join(',')) === '1,2');

  const mortes = await pagina.evaluate(() => {
    seg = 'mortes'; render();
    return {
      cartoes: [...document.querySelectorAll('#mortes-stats .stat-value')].map(x => x.textContent),
      perdas: [...document.querySelectorAll('#mortes-stats2 .stat-value')].map(x => x.textContent),
      linha: document.querySelector('#mortes-list .item-subtitle').textContent,
      peso: document.querySelector('#mortes-list .item-side .value').textContent,
      vazio: $('mortes-empty').hidden
    };
  });
  t.conferir('a aba conta a morte', mortes.cartoes[0] === '1', mortes.cartoes[0]);
  t.conferir('taxa = 1 morto ÷ (2 vivos + 1 morto)', mortes.cartoes[1] === '33,3%', mortes.cartoes[1]);
  t.conferir('mostra quantos restam no rebanho', mortes.cartoes[2] === '2', mortes.cartoes[2]);
  t.conferir('peso perdido é o último peso do morto', mortes.perdas[0] === '800 kg', mortes.perdas[0]);
  t.conferir('arrobas perdidas com o rendimento aplicado', mortes.perdas[1] === '26,7 @', mortes.perdas[1]);
  t.conferir('a linha traz data e causa', /10\/08\/26/.test(mortes.linha) && /cobra/i.test(mortes.linha), mortes.linha);
  t.conferir('e o peso do animal', mortes.peso === '800 kg', mortes.peso);
  t.conferir('aviso de lista vazia não aparece', mortes.vazio === true);

  const semMortes = await pagina.evaluate(() => {
    animals.forEach(a => { delete a.dead; delete a.deadDate; delete a.deadCause; });
    render();
    return { vazio: $('mortes-empty').hidden, taxa: document.querySelectorAll('#mortes-stats .stat-value')[1].textContent };
  });
  t.conferir('sem mortes a taxa é 0%', semMortes.taxa === '0,0%', semMortes.taxa);
  t.conferir('e a tela avisa que não há mortes', semMortes.vazio === false);

  // Vendido e morto não podem valer ao mesmo tempo: são saídas diferentes.
  const exclusivo = await pagina.evaluate(() => {
    openAnimal(animals[0]);
    $('an-dead').checked = true; $('an-dead').dispatchEvent(new Event('change'));
    $('an-sold').checked = true; $('an-sold').dispatchEvent(new Event('change'));
    const r = { depoisDeVender: $('an-dead').checked };
    $('an-dead').checked = true; $('an-dead').dispatchEvent(new Event('change'));
    r.depoisDeMorrer = $('an-sold').checked;
    closeAllM();
    return r;
  });
  t.conferir('marcar vendido desmarca morto', exclusivo.depoisDeVender === false);
  t.conferir('marcar morto desmarca vendido', exclusivo.depoisDeMorrer === false);
  await pagina.evaluate(() => { tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render(); });

  // ---------- ordenação ----------
  t.secao('ordenação do rebanho');
  await pagina.evaluate(() => {
    animals = [{ id: 'a1', ident: '292' }, { id: 'a2', ident: '300' }, { id: 'a3', ident: '9' }, { id: 'a4', ident: '295' }];
    weighings = [{ id: 'w1', animalId: 'a1', date: '2026-06-18', weight: 203 },
                 { id: 'w2', animalId: 'a2', date: '2026-06-18', weight: 181 },
                 { id: 'w3', animalId: 'a3', date: '2026-06-18', weight: 350 }];
    render();
  });
  const ordem = async v => { await pagina.selectOption('#bov-sort', v); await pagina.waitForTimeout(60);
    return pagina.evaluate(() => [...document.querySelectorAll('#animal-list .item-title')].map(e => e.textContent).join(',')); };
  t.conferir('brinco crescente é numérico (9 antes de 292)', await ordem('ident-asc') === '9,292,295,300');
  t.conferir('brinco decrescente', await ordem('ident-desc') === '300,295,292,9');
  t.conferir('mais pesado primeiro, sem pesagem por último', await ordem('peso-desc') === '9,292,300,295');
  t.conferir('mais leve primeiro, sem pesagem por último', await ordem('peso-asc') === '300,292,9,295');

  // Ordem por GMD: separa quem está pagando o pasto de quem não está.
  await pagina.evaluate(() => {
    weighings = [{ id: 'g1', animalId: 'a1', date: '2026-06-01', weight: 200 },
                 { id: 'g2', animalId: 'a1', date: '2026-08-30', weight: 290 },   // 1,000
                 { id: 'g3', animalId: 'a2', date: '2026-06-01', weight: 300 },
                 { id: 'g4', animalId: 'a2', date: '2026-08-30', weight: 345 },   // 0,500
                 { id: 'g5', animalId: 'a3', date: '2026-06-01', weight: 400 },
                 { id: 'g6', animalId: 'a3', date: '2026-08-30', weight: 580 },   // 2,000
                 { id: 'g7', animalId: 'a4', date: '2026-08-30', weight: 250 }];  // sem GMD
    render();
  });
  t.conferir('melhor GMD primeiro, sem GMD por último', await ordem('gmd-desc') === '9,292,300,295', await ordem('gmd-desc'));
  t.conferir('pior GMD primeiro, sem GMD por último', await ordem('gmd-asc') === '300,292,9,295', await ordem('gmd-asc'));
  const gmdsNaTela = await pagina.evaluate(() => [...document.querySelectorAll('#animal-list .item-side .aux')].map(e => e.textContent));
  t.conferir('a ordem bate com o GMD mostrado na linha',
    gmdsNaTela.join(' ') === 'GMD 0,50 GMD 1,00 GMD 2,00 ', gmdsNaTela.join(' | '));

  // Ordem por data da última pesagem: é como se enxerga quem ficou de fora do
  // dia de pesagem sem apagar nada para descobrir.
  await pagina.evaluate(() => {
    weighings = [{ id: 'd1', animalId: 'a1', date: '2026-08-13', weight: 227 },
                 { id: 'd2', animalId: 'a2', date: '2026-06-18', weight: 181 },
                 { id: 'd3', animalId: 'a3', date: '2026-08-13', weight: 350 }];
    render();
  });
  t.conferir('pesado mais recentemente primeiro, nunca pesado por último',
    await ordem('data-desc') === '9,292,300,295', await ordem('data-desc'));
  // Esta conferência cobrava o CONTRÁRIO do que o nome da ordem promete, e
  // passou assim por muitas publicações: ela foi escrita olhando o que o código
  // fazia, não o que o dono precisa. "Sem pesar há mais tempo" é a ordem com
  // que se procura quem ficou no pasto — e quem NUNCA subiu na balança é o caso
  // extremo dela, não o último da fila. A conferência da rodada de pesagem já
  // o põe na frente desde o começo; as duas telas tinham de dizer a mesma coisa.
  t.conferir('sem pesar há mais tempo: quem NUNCA foi pesado vem na frente',
    await ordem('data-asc') === '295,300,9,292', await ordem('data-asc'));
  await ordem('data-desc');
  const quando = await pagina.evaluate(() => [...document.querySelectorAll('#animal-list .item-quando')].map(e => e.textContent));
  t.conferir('cada linha mostra a data da última pesagem',
    quando[0] === 'última 13/08/26' && quando[quando.length - 1] === 'nunca pesado', quando.join(' | '));

  // ---------- financeiro ----------
  t.secao('financeiro');
  await pagina.evaluate(() => {
    bovT = [{ id: 't1', date: '2026-04-01', type: 'entrada', amount: 1000, category: 'Venda de gado' },
            { id: 't2', date: '2026-04-02', type: 'saida', amount: 250.5, category: 'Ração/insumos' },
            { id: 't3', date: '2026-04-03', type: 'saida', amount: 100.25, category: 'Ração/insumos' }];
    seg = 'financeiro'; $('bfin-period').value = 'all'; render();
  });
  const fin = await pagina.evaluate(() => ({
    saldo: document.querySelector('#bfin-balance .bc-value').textContent,
    classe: document.querySelector('#bfin-balance .bc-value').className,
    categorias: [...document.querySelectorAll('#bfin-cats .cb-line')].map(l => l.textContent).join(' | ')
  }));
  t.conferir('saldo = 1000 − 350,75', fin.saldo === 'R$ 649,25', fin.saldo);
  t.conferir('saldo positivo marcado como tal', fin.classe.includes('positive'));
  t.conferir('categoria soma as duas saídas', fin.categorias.includes('350,75'));

  // ---------- avisos de duplicidade ----------
  t.secao('aviso de duplicidade');
  const lancar = async (valor, aceitar) => {
    let msg = null;
    const h = async d => { msg = d.message(); await (aceitar ? d.accept() : d.dismiss()); };
    pagina.once('dialog', h);
    await pagina.evaluate(() => openTrans('bov'));
    await pagina.fill('#t-amount', String(valor));
    await pagina.fill('#t-date', '2026-08-11');
    await pagina.fill('#t-category', 'Ração/insumos');
    await pagina.click('#form-transaction button[type="submit"]');
    await pagina.waitForTimeout(120);
    pagina.removeListener('dialog', h);
    return msg;
  };
  await pagina.evaluate(() => { bovT = []; render(); });
  t.conferir('primeiro lançamento não avisa', await lancar(500, true) === null);
  t.conferir('lançamento igual avisa', /DUPLICIDADE/.test(await lancar(500, true) || ''));
  t.conferir('aceitando, grava', await pagina.evaluate(() => bovT.length) === 2);
  await lancar(500, false);
  t.conferir('cancelando, não grava', await pagina.evaluate(() => bovT.length) === 2);
  t.conferir('valor diferente não avisa', await lancar(777, true) === null);

  // ---------- registro apagado em outro aparelho ----------
  t.secao('registro apagado em outro aparelho durante a edição');
  const conflito = async (nome, preparar, abrir, botao) => {
    await pagina.evaluate(preparar); await pagina.evaluate(abrir); await pagina.waitForTimeout(80);
    await pagina.evaluate(() => { animals = []; weighings = []; bovT = []; items = []; moves = []; });
    const antes = errosJS.length;
    await pagina.click(botao); await pagina.waitForTimeout(120);
    const r = await pagina.evaluate(() => ({ fechou: [...document.querySelectorAll('.modal')].every(m => m.hidden), aviso: $('toast').textContent }));
    t.conferir(nome, errosJS.length === antes && r.fechou && /em outro aparelho/.test(r.aviso), r.aviso);
  };
  await conflito('animal', () => { animals = [{ id: 'a1', ident: 'BR001' }]; render(); }, () => openAnimal(animals[0]), '#form-animal button[type="submit"]');
  await conflito('pesagem', () => { animals = [{ id: 'a1', ident: 'B' }]; weighings = [{ id: 'w1', animalId: 'a1', date: '2026-08-01', weight: 400 }]; render(); }, () => openWeighing('a1', weighings[0]), '#form-weighing button[type="submit"]');
  await conflito('lançamento', () => { bovT = [{ id: 't1', date: '2026-08-01', type: 'saida', amount: 100 }]; render(); }, () => openTrans('bov', bovT[0]), '#form-transaction button[type="submit"]');
  await conflito('item', () => { items = [{ id: 'i1', name: 'Sal', unit: 'kg' }]; render(); }, () => openItem(items[0]), '#form-item button[type="submit"]');
  await conflito('movimentação', () => { items = [{ id: 'i1', name: 'Sal', unit: 'kg' }]; moves = [{ id: 'm1', itemId: 'i1', type: 'entrada', date: '2026-08-01', qty: 10 }]; render(); }, () => openMove('i1', 'entrada', moves[0]), '#form-move button[type="submit"]');

  // ---------- exportação CSV ----------
  t.secao('exportação CSV com dados que quebram planilha');
  const csvTexto = await pagina.evaluate(() => {
    let capturado = null; const orig = window.download; window.download = (n, c) => { capturado = c; };
    animals = [{ id: 'a1', ident: 'BR;001' }, { id: 'a2', ident: 'Aspas"X' }];
    weighings = [{ id: 'w1', animalId: 'a1', date: '2026-08-01', weight: 400, notes: 'linha1\nlinha2' },
                 { id: 'w2', animalId: 'a2', date: '2026-08-02', weight: 410, notes: 'com;ponto' }];
    $('menu-exp-pes').click(); window.download = orig; return capturado;
  });
  t.conferir('brinco com ";" entre aspas', csvTexto.includes('"BR;001"'));
  t.conferir('aspas internas duplicadas', csvTexto.includes('"Aspas""X"'));
  // Quebra de linha dentro do campo é CSV válido, mas parte o registro em duas
  // linhas do arquivo: "uma linha por pesagem" deixa de poder ser conferido, e
  // importador simples lê o pedaço de baixo como um registro novo. Vira ponto.
  t.conferir('observação com quebra de linha vira uma linha só',
    csvTexto.includes('linha1 · linha2') && !csvTexto.includes('linha1\nlinha2'),
    (csvTexto.split('\n').find(l => l.includes('linha1')) || '').slice(0, 80));
  t.conferir('e o arquivo tem exatamente uma linha por pesagem',
    csvTexto.split('\n').filter(Boolean).length === 3,
    csvTexto.split('\n').filter(Boolean).length + ' linhas (1 cabeçalho + 2)');
  t.conferir('observação com ";" entre aspas', csvTexto.includes('"com;ponto"'));

  // ---------- apagar tudo exige confirmação escrita ----------
  t.secao('apagar todos os dados');
  const apagar = async resposta => {
    await pagina.evaluate(() => { window._apagou = false; batchWrite = async () => { window._apagou = true; }; });
    const h = async d => { d.type() === 'confirm' ? await d.accept() : (resposta === null ? await d.dismiss() : await d.accept(resposta)); };
    pagina.on('dialog', h);
    await pagina.evaluate(() => $('menu-clear').click());
    await pagina.waitForTimeout(120); pagina.removeListener('dialog', h);
    return pagina.evaluate(() => window._apagou);
  };
  t.conferir('palavra errada não apaga', await apagar('errado') === false);
  t.conferir('cancelar não apaga', await apagar(null) === false);
  t.conferir('palavra correta apaga', await apagar('APAGAR') === true);

  // ---------- limpeza: manter só quem foi pesado num dia ----------
  // Rebanho de teste: 292 e 293 passaram pela balança em 13/08 e ficam; 294 e
  // 295 não passaram e saem; 296 nunca teve pesagem nenhuma e também sai.
  t.secao('limpeza do rebanho');
  const montarRebanho = () => pagina.evaluate(() => {
    animals = [{ id: 'k1', ident: '292' }, { id: 'k2', ident: '293' }, { id: 'k3', ident: '294' },
               { id: 'k4', ident: '295' }, { id: 'k5', ident: '296' }];
    weighings = [
      { id: 'kw1', animalId: 'k1', date: '2026-06-18', weight: 200 },
      { id: 'kw2', animalId: 'k1', date: '2026-08-13', weight: 255 },
      { id: 'kw3', animalId: 'k2', date: '2026-08-13', weight: 300 },
      { id: 'kw4', animalId: 'k3', date: '2026-06-18', weight: 280 },
      { id: 'kw5', animalId: 'k4', date: '2026-07-01', weight: 310 }
    ];
    window._ops = null; batchWrite = async ops => { window._ops = ops; };
    render(); $('menu-limpeza').click();
  });
  await montarRebanho();
  await pagina.waitForTimeout(120);
  // A tela abre listando os dias de pesagem, com o ultimo e o anterior ja marcados.
  const diasNaTela = await pagina.evaluate(() => [...document.querySelectorAll('#lm-dias .lm-dia')].map(l => ({
    data: l.querySelector('.d').textContent, n: l.querySelector('.n').textContent.trim(),
    marcado: l.querySelector('input').checked
  })));
  t.conferir('lista os dias de pesagem, do mais novo para o mais velho',
    diasNaTela.map(d => d.data).join(' ') === '13/08/26 01/07/26 18/06/26', diasNaTela.map(d => d.data).join(' '));
  t.conferir('mostra quantos animais em cada dia',
    diasNaTela[0].n.startsWith('2 animais') && diasNaTela[2].n.startsWith('2 animais'), diasNaTela.map(d => d.n).join(' | '));
  t.conferir('ja vem marcado o ultimo dia e o anterior',
    JSON.stringify(diasNaTela.map(d => d.marcado)) === '[true,true,false]', JSON.stringify(diasNaTela.map(d => d.marcado)));

  // A separacao por origem e o que explica um dia com mais animais do que
  // passaram no curral. As partes tem de fechar com o total, sempre — inclusive
  // com o mesmo animal gravado duas vezes no mesmo dia.
  const origens = await pagina.evaluate(() => {
    const antesW = weighings.slice(), antesA = animals.slice();
    animals = Array.from({ length: 10 }, (_, i) => ({ id: 'o' + i, ident: 'O' + i }));
    weighings = [];
    for (let i = 0; i < 3; i++) weighings.push({ id: 'oc' + i, animalId: 'o' + i, date: '2026-08-13', weight: 400 });
    for (let i = 3; i < 8; i++) weighings.push({ id: 'oe' + i, animalId: 'o' + i, date: '2026-08-13', weight: 300, notes: 'Peso de entrada' });
    for (let i = 8; i < 10; i++) weighings.push({ id: 'oi' + i, animalId: 'o' + i, date: '2026-08-13', weight: 320, notes: 'Importado' });
    const limpo = diasDePesagem()[0];
    // Sujeira real: o mesmo animal gravado duas vezes no mesmo dia.
    weighings.push({ id: 'od1', animalId: 'o3', date: '2026-08-13', weight: 305, notes: 'Peso de entrada' });
    weighings.push({ id: 'od2', animalId: 'o4', date: '2026-08-13', weight: 305, notes: 'Peso de entrada' });
    // E um animal de cadastro que depois passou mesmo pela balanca.
    weighings.push({ id: 'od3', animalId: 'o5', date: '2026-08-13', weight: 410 });
    const sujo = diasDePesagem()[0];
    // Devolve o rebanho de teste exatamente como estava e redesenha a tela.
    weighings = antesW; animals = antesA;
    renderDiasLimpeza(); renderLimpeza();
    return { limpo, sujo };
  });
  t.conferir('separa curral, cadastro e importacao',
    `${origens.limpo.curral}/${origens.limpo.entrada}/${origens.limpo.importado}` === '3/5/2',
    `${origens.limpo.curral}/${origens.limpo.entrada}/${origens.limpo.importado}`);
  t.conferir('as partes fecham com o total',
    origens.limpo.curral + origens.limpo.entrada + origens.limpo.importado === origens.limpo.total);
  t.conferir('pesagem repetida no mesmo dia nao infla a conta',
    origens.sujo.total === 10 && origens.sujo.curral + origens.sujo.entrada + origens.sujo.importado === 10,
    `total ${origens.sujo.total} · ${origens.sujo.curral}/${origens.sujo.entrada}/${origens.sujo.importado}`);
  t.conferir('quem passou pela balanca conta como curral, nao como cadastro',
    origens.sujo.curral === 4 && origens.sujo.entrada === 4,
    `curral ${origens.sujo.curral} · cadastro ${origens.sujo.entrada}`);
  t.conferir('nenhuma parte fica negativa',
    [origens.sujo.curral, origens.sujo.entrada, origens.sujo.importado].every(n => n >= 0));

  // Desmarca 01/07 para conferir so o dia de hoje.
  await pagina.uncheck('#lm-dias input[data-dia="2026-07-01"]');
  await pagina.waitForTimeout(120);
  const tela = await pagina.evaluate(() => ({
    numeros: [...document.querySelectorAll('#lm-resumo .lm-num .v')].map(e => e.textContent),
    saem: [...document.querySelectorAll('#lm-listas details')][0].querySelectorAll('.lm-linha .brinco'),
    brincosSaem: [...[...document.querySelectorAll('#lm-listas details')][0].querySelectorAll('.lm-linha .brinco')].map(e => e.textContent),
    brincosFicam: [...[...document.querySelectorAll('#lm-listas details')][1].querySelectorAll('.lm-linha .brinco')].map(e => e.textContent),
    botao: $('lm-confirm').textContent, desabilitado: $('lm-confirm').disabled
  }));
  t.conferir('conta certo quem fica e quem sai', JSON.stringify(tela.numeros) === '["2","3"]', JSON.stringify(tela.numeros));
  t.conferir('lista nominalmente quem vai ser apagado', JSON.stringify(tela.brincosSaem) === '["294","295","296"]', JSON.stringify(tela.brincosSaem));
  t.conferir('e também quem continua', JSON.stringify(tela.brincosFicam) === '["292","293"]', JSON.stringify(tela.brincosFicam));
  t.conferir('o botão diz o tamanho do estrago', /3 animais e 2 pesagens/.test(tela.botao), tela.botao);
  t.conferir('botão liberado quando há o que apagar', tela.desabilitado === false);

  // Marcar hoje + o dia anterior mantem os dois grupos: e o que foi pedido.
  await pagina.check('#lm-dias input[data-dia="2026-07-01"]');
  await pagina.waitForTimeout(120);
  const doisDias = await pagina.evaluate(() => ({
    numeros: [...document.querySelectorAll('#lm-resumo .lm-num .v')].map(e => e.textContent),
    ficam: [...[...document.querySelectorAll('#lm-listas details')][1].querySelectorAll('.lm-linha .brinco')].map(e => e.textContent)
  }));
  t.conferir('marcar dois dias soma os animais dos dois',
    JSON.stringify(doisDias.ficam) === '["292","293","295"]', JSON.stringify(doisDias.ficam));
  t.conferir('e a conta acompanha', JSON.stringify(doisDias.numeros) === '["3","2"]', JSON.stringify(doisDias.numeros));

  // Nenhum dia marcado apagaria o rebanho inteiro: o botão trava.
  await pagina.evaluate(() => { lmDias = new Set(); renderDiasLimpeza(); renderLimpeza(); });
  await pagina.waitForTimeout(120);
  t.conferir('sem dia marcado o botão trava', await pagina.evaluate(() => $('lm-confirm').disabled),
    await pagina.evaluate(() => $('lm-confirm').textContent));
  t.conferir('e o botão travado não mostra número de estrago',
    await pagina.evaluate(() => $('lm-confirm').textContent) === 'Marque os dias',
    await pagina.evaluate(() => $('lm-confirm').textContent));
  t.conferir('e a tela pede para marcar um dia',
    /Marque ao menos um dia/.test(await pagina.evaluate(() => $('lm-resumo').textContent)),
    await pagina.evaluate(() => $('lm-resumo').textContent.trim()));

  const limpar = async resposta => {
    await montarRebanho();
    await pagina.evaluate(() => { lmDias = new Set(['2026-08-13']); renderDiasLimpeza(); renderLimpeza(); });
    await pagina.waitForTimeout(120);
    const h = async d => { d.type() === 'confirm' ? await d.accept() : (resposta === null ? await d.dismiss() : await d.accept(resposta)); };
    pagina.on('dialog', h);
    await pagina.click('#lm-confirm'); await pagina.waitForTimeout(150);
    pagina.removeListener('dialog', h);
    return pagina.evaluate(() => ({
      ops: window._ops, brincos: animals.map(a => a.ident), pesagens: weighings.length
    }));
  };
  let res = await limpar('errado');
  t.conferir('palavra errada não apaga nada', res.ops === null && res.brincos.length === 5, res.brincos.join(','));
  res = await limpar(null);
  t.conferir('cancelar não apaga nada', res.ops === null && res.brincos.length === 5, res.brincos.join(','));

  res = await limpar('APAGAR');
  t.conferir('sobra só quem foi pesado no dia', JSON.stringify(res.brincos) === '["292","293"]', JSON.stringify(res.brincos));
  t.conferir('o histórico de quem ficou é preservado', res.pesagens === 3, res.pesagens + ' pesagem(ns)');
  t.conferir('a pesagem antiga do 292 continua lá',
    await pagina.evaluate(() => weighings.some(w => w.animalId === 'k1' && w.date === '2026-06-18')));
  const apagados = (res.ops || []).map(o => o.col + ':' + o.del);
  t.conferir('manda apagar as 2 pesagens dos que saíram',
    apagados.filter(x => x.startsWith('weighings')).length === 2, apagados.join(' '));
  t.conferir('manda apagar os 3 animais que saíram',
    apagados.filter(x => x.startsWith('animals')).length === 3, apagados.join(' '));
  t.conferir('não manda apagar nada de quem ficou',
    !apagados.some(x => ['animals:k1', 'animals:k2', 'weighings:kw1', 'weighings:kw2', 'weighings:kw3'].includes(x)), apagados.join(' '));
  t.conferir('a cópia local do aparelho também foi atualizada',
    await pagina.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('fjs-espelho') || '{}');
      const an = (e.dados || e).animals || [];
      return an.length === 2;
    }));

  // ---------- coerência entre as telas ----------
  // Um conjunto de dados só, e todas as telas têm de concordar. Cada tela
  // sozinha parece certa; o erro aparece quando se comparam duas.
  t.secao('coerência entre as telas');
  const coer = await pagina.evaluate(() => {
    const num = x => parseFloat(String(x).replace(/[^\d,-]/g, '').replace(',', '.'));
    animals = []; weighings = [];
    for (let i = 1; i <= 6; i++) {
      animals.push({ id: 'h' + i, ident: String(100 + i) });
      weighings.push({ id: 'hw' + i, animalId: 'h' + i, date: '2026-06-01', weight: 200 + i * 10 });
      weighings.push({ id: 'hx' + i, animalId: 'h' + i, date: '2026-08-13', weight: 260 + i * 10 });
    }
    for (let i = 1; i <= 3; i++) {   // no rebanho, mas fora do dia de pesagem
      animals.push({ id: 'n' + i, ident: String(200 + i) });
      weighings.push({ id: 'nw' + i, animalId: 'n' + i, date: '2026-06-01', weight: 300 + i });
    }
    animals.push({ id: 'z1', ident: '301' });   // sem pesagem nenhuma
    for (let i = 1; i <= 2; i++) {
      animals.push({ id: 's' + i, ident: String(400 + i), sold: true, soldDate: '2026-07-01', soldPrice: 5000 });
      weighings.push({ id: 'sw' + i, animalId: 's' + i, date: '2026-06-20', weight: 480 });
      animals.push({ id: 'm' + i, ident: String(500 + i), dead: true, deadDate: '2026-07-15', deadCause: 'Cobra' });
      weighings.push({ id: 'mw' + i, animalId: 'm' + i, date: '2026-06-20', weight: 380 });
    }
    settings.yield = 52; tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();

    const vivos = animals.filter(noRebanho);
    const ultimos = vivos.map(a => { const w = wOf(a.id); return w.length ? w[w.length - 1].weight : null; }).filter(Number.isFinite);
    const somaKg = ultimos.reduce((s, w) => s + w, 0);
    const cards = [...document.querySelectorAll('#bov-stats .stat-value')].map(x => x.textContent);
    const naLista = [...document.querySelectorAll('#animal-list .item-title')].map(e => e.textContent);
    seg = 'vendidas'; render();
    const nVendTela = document.querySelectorAll('#vendidas-list .list-item').length;
    seg = 'mortes'; render();
    const cm = [...document.querySelectorAll('#mortes-stats .stat-value')].map(x => x.textContent);
    const nMortosTela = document.querySelectorAll('#mortes-list .list-item').length;

    lmDias = new Set(['2026-08-13']);
    const sep = limpezaSeparar(lmDias);

    // Registro antigo com as duas marcas não pode contar duas vezes.
    animals.push({ id: 'x9', ident: '999', sold: true, dead: true, deadDate: '2026-07-02' });
    seg = 'vendidas'; render(); const vendSujo = document.querySelectorAll('#vendidas-list .list-item').length;
    seg = 'mortes'; render(); const mortoSujo = document.querySelectorAll('#mortes-list .list-item').length;
    animals = animals.filter(a => a.id !== 'x9');
    tab = 'bovinos'; seg = 'rebanho'; render();

    return {
      total: animals.length, vivos: vivos.length,
      nVend: animals.filter(a => a.sold).length, nMortos: animals.filter(a => a.dead).length,
      cardAnimais: num(cards[0]), cardGmd: num(cards[1]), cardPeso: num(cards[3]),
      cardMediaArroba: num(cards[4]), cardArroba: num(cards[5]),
      notaRebanho: document.getElementById('bov-gmd-nota').textContent,
      pesoEsperado: somaKg / ultimos.length, somaKg, arrobaEsperada: somaKg * 0.52 / 15,
      gmdEsperado: (() => { const g = vivos.map(a => gmdTotal(wOf(a.id))).filter(Number.isFinite); return g.reduce((s, x) => s + x, 0) / g.length; })(),
      naLista: naLista.length, temVendidoNaLista: naLista.some(b => b.startsWith('40')), temMortoNaLista: naLista.some(b => b.startsWith('50')),
      nVendTela, nMortosTela, taxa: num(cm[1]), noRebanhoNaMortalidade: num(cm[2]),
      sepFicam: sep.ficam.length, sepSaem: sep.saem.length, sepFora: sep.fora,
      sepSaemIdents: sep.saem.map(a => a.ident).sort().join(','),
      sepTemVendidoOuMorto: [...sep.saem, ...sep.ficam].some(a => a.sold || a.dead),
      diasFecham: diasDePesagem().every(d => d.curral + d.entrada + d.importado === d.total),
      vendSujo, mortoSujo
    };
  });
  t.conferir('rebanho + vendidos + mortos = total de animais',
    coer.vivos + coer.nVend + coer.nMortos === coer.total, `${coer.vivos}+${coer.nVend}+${coer.nMortos} vs ${coer.total}`);
  t.conferir('cartão Animais bate com o rebanho', coer.cardAnimais === coer.vivos, `${coer.cardAnimais} vs ${coer.vivos}`);
  t.conferir('lista do rebanho tem o mesmo tamanho do cartão', coer.naLista === coer.vivos, `${coer.naLista} vs ${coer.vivos}`);
  t.conferir('nenhum vendido na lista do rebanho', !coer.temVendidoNaLista);
  t.conferir('nenhum morto na lista do rebanho', !coer.temMortoNaLista);
  // OS CARTÕES MOSTRAM O PESO DE HOJE; A NOTA DECLARA O DA BALANÇA.
  //
  // Estas duas conferências reimplementavam a fórmula — somavam as últimas
  // pesagens e exigiam esse número no cartão. Reimplementação só pega erro de
  // digitação: concordaram com o cartão enquanto ele mostrava a balança e
  // quebraram quando ele passou a mostrar hoje, sem que nada estivesse errado.
  //
  // No lugar, três propriedades que não dependem de implementação:
  // 1. a nota declara a soma MEDIDA, e ela tem de ser a soma das pesagens;
  // 2. o total em @ sai do peso médio e do nº de animais que a própria tela
  //    mostra, na calculadora, com os valores arredondados que estão lá;
  // 3. com o rebanho ganhando peso, hoje não pode ser menor do que a balança.
  const kgNaNota = (() => {
    const m = /Na balança:\s*([\d.]+)\s*kg/.exec(coer.notaRebanho.replace(/\u00a0/g, ' '));
    return m ? parseFloat(m[1].replace(/\./g, '')) : null;
  })();
  t.conferir('a nota declara a soma MEDIDA na balança',
    kgNaNota != null && Math.abs(kgNaNota - coer.somaKg) < 1.5,
    `nota ${kgNaNota} kg vs pesagens ${coer.somaKg} kg · nota: ${coer.notaRebanho.slice(0, 150)}`);
  // O Nº DE CABEÇAS DA CONTA É O QUE A NOTA DECLARA, NÃO O CARTÃO "ANIMAIS".
  //
  // Os dois são diferentes de propósito e a primeira versão desta conferência
  // confundiu os dois: medido, 367 kg × 10 × 52% ÷ 15 = 127,2 @ contra 115 @
  // no cartão. Não era defeito — era o animal SEM PESAGEM, que não entra no
  // peso médio nem no total, e a própria tela já avisa isso na nota. Usar o
  // cartão "Animais" aqui seria exigir que o rebanho inteiro tivesse balança.
  const nProjetados = (() => {
    const m = /(\d+)\s+(?:animais projetados|animal projetado)/.exec(coer.notaRebanho);
    return m ? Number(m[1]) : coer.cardAnimais;
  })();
  t.conferir('total em @ = peso médio × cabeças pesadas × rendimento ÷ 15',
    Math.abs(coer.cardArroba - coer.cardPeso * nProjetados * 0.52 / 15) < 1,
    `${coer.cardArroba} @ vs ${(coer.cardPeso * nProjetados * 0.52 / 15).toFixed(1)} @`
    + ` (${coer.cardPeso} kg × ${nProjetados} × 52% ÷ 15)`);
  t.conferir('e as cabeças pesadas são as do cartão menos as sem pesagem',
    nProjetados <= coer.cardAnimais
      && (nProjetados === coer.cardAnimais || /sem pesagem/.test(coer.notaRebanho)),
    `${nProjetados} de ${coer.cardAnimais} · nota: ${coer.notaRebanho.slice(0, 200)}`);
  t.conferir('média em @ = peso médio × rendimento ÷ 15',
    Math.abs(coer.cardMediaArroba - coer.cardPeso * 0.52 / 15) < 0.08,
    `${coer.cardMediaArroba} @ vs ${(coer.cardPeso * 0.52 / 15).toFixed(2)} @`);
  t.conferir('rebanho ganhando: o peso de hoje não é menor que o da balança',
    coer.cardGmd <= 0 || coer.cardPeso >= coer.pesoEsperado - 0.6,
    `hoje ${coer.cardPeso} kg · balança ${coer.pesoEsperado.toFixed(1)} kg · GMD ${coer.cardGmd}`);
  // SE A NOTA DIZ "ESTIMATIVA DE HOJE", O CARTÃO NÃO PODE SER A BALANÇA.
  //
  // Esta é a conferência que faltava, e a falta dela deixou passar o teste de
  // mutação: devolvido o defeito — cartões mostrando o peso medido com a nota
  // ainda declarando "estimativa de hoje" —, TODAS as outras conferências
  // continuaram verdes, porque coerência interna não vê base declarada
  // errada. E base errada é pior do que base nenhuma: quem confere na
  // calculadora erra junto e confia.
  const diasVao = (() => {
    const m = /\((\d+)(?:\s+a\s+(\d+))?\s+dias?/.exec(coer.notaRebanho);
    return m ? Number(m[2] || m[1]) : null;
  })();
  const declaraHoje = /estimativa de hoje/.test(coer.notaRebanho);
  // O limiar tem de ser MAIOR do que o ruído do arredondamento, senão a
  // conferência passa pelo motivo errado: o peso médio sai arredondado ao
  // quilo, e multiplicado por N cabeças isso já dá N÷2 kg de folga sozinho.
  // Medido com a mutação aplicada: 2.673 contra 2.676 kg, 3 kg de diferença
  // que eram só arredondamento, e o limiar de 0,5 kg deu o defeito por bom.
  const ruidoDoArredondamento = nProjetados * 0.5 + 1;
  t.conferir('a nota declara "estimativa de hoje" e o cartão não é a balança',
    !declaraHoje || !diasVao || coer.cardGmd === 0 || kgNaNota == null
      || Math.abs(coer.cardPeso * nProjetados - kgNaNota) > ruidoDoArredondamento,
    `hoje ${coer.cardPeso} kg × ${nProjetados} = ${(coer.cardPeso * nProjetados).toFixed(0)} kg`
    + ` · balança declarada ${kgNaNota} kg · diferença ${Math.abs(coer.cardPeso * nProjetados - kgNaNota).toFixed(0)} kg`
    + ` · ruído do arredondamento ${ruidoDoArredondamento} kg · ${diasVao} dias · GMD ${coer.cardGmd}`);
  t.conferir('e anda no sentido do GMD',
    !declaraHoje || !diasVao || coer.cardGmd <= 0 || kgNaNota == null
      || coer.cardPeso * nProjetados > kgNaNota,
    `hoje ${(coer.cardPeso * nProjetados).toFixed(0)} kg · balança ${kgNaNota} kg · GMD ${coer.cardGmd}`);
  t.conferir('GMD médio confere', Math.abs(coer.cardGmd - coer.gmdEsperado) < 0.006,
    `${coer.cardGmd} vs ${coer.gmdEsperado.toFixed(3)}`);
  t.conferir('Vendidas lista todos os vendidos', coer.nVendTela === coer.nVend, `${coer.nVendTela} vs ${coer.nVend}`);
  t.conferir('Mortalidade lista todos os mortos', coer.nMortosTela === coer.nMortos, `${coer.nMortosTela} vs ${coer.nMortos}`);
  t.conferir('"no rebanho" da Mortalidade bate com o cartão do Rebanho',
    coer.noRebanhoNaMortalidade === coer.vivos, `${coer.noRebanhoNaMortalidade} vs ${coer.vivos}`);
  t.conferir('taxa de mortalidade confere',
    Math.abs(coer.taxa - (coer.nMortos / (coer.vivos + coer.nMortos)) * 100) < 0.06, coer.taxa + '%');
  t.conferir('LIMPEZA não toca em vendido nem em morto', coer.sepTemVendidoOuMorto === false);
  t.conferir('limpeza: ficam + saem = rebanho', coer.sepFicam + coer.sepSaem === coer.vivos,
    `${coer.sepFicam}+${coer.sepSaem} vs ${coer.vivos}`);
  t.conferir('limpeza avisa quantos ficaram de fora', coer.sepFora === coer.nVend + coer.nMortos, String(coer.sepFora));
  t.conferir('limpeza tira exatamente quem não foi pesado no dia',
    coer.sepSaemIdents === '201,202,203,301', coer.sepSaemIdents);
  t.conferir('todo dia de pesagem tem as partes fechando com o total', coer.diasFecham);
  t.conferir('animal com as duas marcas conta em UMA lista só',
    coer.vendSujo === coer.nVend && coer.mortoSujo === coer.nMortos + 1,
    `vendidas ${coer.vendSujo} · mortes ${coer.mortoSujo}`);

  // ---------- raça no cadastro ----------
  // Raça é dado de venda: comprador paga diferente por nelore e por cruzado, e
  // o que não é gravado no cadastro é o que some quando o lote é negociado.
  t.secao('raça do animal');
  await pagina.evaluate(() => { animals = []; weighings = []; render(); openAnimal(); });
  await pagina.fill('#an-ident', 'R1');
  await pagina.fill('#an-cat', 'Novilho');
  await pagina.fill('#an-raca', 'Nelore');
  await pagina.click('#form-animal button[type="submit"]'); await pagina.waitForTimeout(120);
  const raca = await pagina.evaluate(() => {
    tab = 'bovinos'; tab = 'bovinos'; seg = 'rebanho'; render();
    const lista = $('animal-list').innerText;
    openAnimal(animals[0]);
    const noForm = $('an-raca').value;
    closeAllM();
    let capturado = null; const orig = window.download; window.download = (n, c) => { capturado = c; };
    $('menu-exp-pes').click(); window.download = orig;
    const cab = capturado.split('\n')[0].split(';');
    const linha = capturado.split('\n')[1].split(';');
    return { guardado: animals[0].raca, noForm, lista,
      colunaRaca: cab.indexOf('raca'), valorNaColuna: linha[cab.indexOf('raca')] };
  });
  t.conferir('a raça digitada fica guardada no animal', raca.guardado === 'Nelore', String(raca.guardado));
  t.conferir('e volta preenchida ao reabrir o cadastro', raca.noForm === 'Nelore', raca.noForm);
  t.conferir('a lista mostra categoria e raça juntas',
    /Novilho · Nelore/.test(raca.lista), raca.lista.split('\n').slice(0, 3).join(' | '));
  t.conferir('a planilha exportada tem coluna de raça', raca.colunaRaca === 2, 'coluna ' + raca.colunaRaca);
  t.conferir('e a raça sai preenchida nela', raca.valorNaColuna === 'Nelore', raca.valorNaColuna);
  // Sem raça cadastrada nada muda de forma: nem separador solto, nem "undefined".
  const semRaca = await pagina.evaluate(() => {
    animals = [{ id: 'z1', ident: 'Z1', cat: 'Vaca' }]; weighings = []; render();
    return $('animal-list').innerText;
  });
  t.conferir('animal sem raça não ganha separador solto',
    /Vaca ·\s*\d+ pesag/.test(semRaca) && !/undefined|null/.test(semRaca),
    semRaca.split('\n').slice(0, 3).join(' | '));

  // ---------- tela do ícone da tela de início ----------
  // O iOS não troca o ícone de um atalho já criado, e nenhum código muda isso.
  // O que o app garante é que a receita esteja guardada aqui dentro, a um
  // toque, em vez de na cabeça de quem usa.
  t.secao('arrumar o ícone da tela de início');
  const ic = await pagina.evaluate(() => {
    localStorage.removeItem('fjs-icone-ok');
    $('menu-icone').click();
    const m = $('modal-icone');
    const img = m.querySelector('.ic-logo');
    return { abriu: !m.hidden, menuFechou: $('modal-menu').hidden,
      endereco: $('ic-endereco').textContent,
      logo: img.getAttribute('src'),
      texto: m.innerText.replace(/\s+/g, ' ') };
  });
  t.conferir('o menu abre a tela e sai da frente', ic.abriu && ic.menuFechou);
  // A URL agora leva versão — sem ela o navegador serve a logo velha do cache
  // e o arquivo novo nunca chega na tela. A conferência passa a cobrar o
  // ARQUIVO certo, deixando a versão de fora: prendê-la ao texto exato fazia
  // o conserto do cache ser lido como quebra.
  t.conferir('mostra o logo novo para comparar',
    ic.logo.split('?')[0] === 'icone-fazenda-js.png', ic.logo);
  t.conferir('e com versão na URL, senão o cache serve a logo velha',
    /\?v=/.test(ic.logo), ic.logo);
  t.conferir('a imagem do logo carrega de verdade',
    await pagina.evaluate(() => { const i = $('modal-icone').querySelector('.ic-logo');
      return i.complete && i.naturalWidth > 0; }));
  t.conferir('traz os três passos na ordem',
    /Remover app[\s\S]*Safari[\s\S]*Adicionar à Tela de Início/.test(ic.texto));
  t.conferir('avisa que nada se perde', /Nada seu se perde/.test(ic.texto));
  t.conferir('não promete que o aplicativo troca sozinho',
    /regra da Apple/.test(ic.texto) && !/atualiza sozinho|troca sozinho/.test(ic.texto));
  t.conferir('o endereço mostrado é o de onde o app está',
    ic.endereco === location_esperado(ic.endereco), ic.endereco);
  // "Já arrumei" precisa calar de vez — aviso que volta todo dia vira ruído e
  // acaba ignorado justamente quando importar.
  const calou = await pagina.evaluate(() => {
    $('icone-banner').hidden = false;
    $('ic-pronto').click();
    return { banner: $('icone-banner').hidden, modal: $('modal-icone').hidden,
      marcado: localStorage.getItem('fjs-icone-ok') };
  });
  t.conferir('"já arrumei" fecha tudo e não volta a avisar',
    calou.banner && calou.modal && calou.marcado === '1');
  // No navegador comum não existe atalho para arrumar: o aviso ali seria ruído.
  const soNoApp = await pagina.evaluate(() => ({
    instaladoAgora: precisaDaTela(), escondido: $('icone-banner').hidden }));
  t.conferir('no navegador o aviso não aparece',
    soNoApp.instaladoAgora === false && soNoApp.escondido);

  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
// O app roda em localhost no teste: ali ele mostra o endereço de produção, e é
// isso que precisa sair — mandar "localhost" para o celular não ajudaria ninguém.
function location_esperado() { return 'https://fazenda-e3652.web.app'; }
