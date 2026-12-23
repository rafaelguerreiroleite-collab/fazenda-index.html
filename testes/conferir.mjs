// A CONFERÊNCIA DO QUE JÁ FOI LANÇADO.
//
// Pergunta do dono: "verificar o que já foi lançado, se precisa de correção".
//
// A correção da leitura ("10.000" é dez mil, não R$ 10,00) vale de agora em
// diante. O que foi lançado antes está salvo com o número que foi lido na
// hora, e nenhum código sabe hoje o que o dedo quis dizer então — quem sabe é
// o dono. Então a tela não pode nem corrigir sozinha nem calar: ela aponta, e
// ele decide.
//
// Esta bateria cobra as duas coisas que uma tela assim tem de acertar:
//
//   1. ACHAR o que caiu na armadilha, sem deixar passar;
//   2. NÃO acusar o que está certo — uma lista cheia de alarme falso é uma
//      lista que ninguém lê, e aí o erro de verdade passa no meio.
//
// E a correção: um toque, com o de→para escrito antes; carnê inteiro de uma
// vez; e o que foi gerado por outra coisa (compra de estoque, venda de animal)
// se conserta na origem, nunca pelo reflexo.
import { servir, abrirApp, placar } from './apoio.mjs';

const LINHAS = `(function () {
  const ler = sel => [...document.querySelectorAll(sel)].map(l => ({
    quem: l.querySelector('.cv-quem b').textContent,
    valor: l.querySelector('.cv-valor').textContent,
    botao: l.querySelector('button').textContent,
    grave: l.classList.contains('cv-grave')
  }));
  return { todas: ler('#cv-resultado .cv-linha'), graves: ler('#cv-resultado .cv-linha.cv-grave'),
    limpo: !!document.querySelector('#cv-limpo, .cv-limpo'),
    texto: $('cv-resultado').textContent.replace(/\\s+/g, ' ') };
})()`;

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url);
  await pagina.setViewportSize({ width: 390, height: 844 });
  pagina.on('dialog', d => d.accept().catch(() => {}));
  const t = placar('Conferir valores já lançados');

  // O cenário tem de ter as duas coisas lado a lado: o que caiu na armadilha e
  // o que está certo. Separar um do outro é o trabalho inteiro desta tela.
  await pagina.evaluate(() => {
    animals = [
      { id: 'a1', ident: '101', cat: 'Boi', entryDate: '2026-01-10', entryWeight: 300 },
      { id: 'a2', ident: '102', cat: 'Boi', sold: true, soldDate: '2026-05-20', soldPrice: 12 },
      { id: 'a3', ident: '103', cat: 'Boi', sold: true, soldDate: '2026-05-21', soldPrice: 9800 }
    ];
    weighings = [
      { id: 'w1', animalId: 'a1', date: '2026-03-01', weight: 410, jejum: false },
      { id: 'w2', animalId: 'a1', date: '2026-04-01', weight: 1.5, jejum: false },
      { id: 'w3', animalId: 'a3', date: '2026-04-01', weight: 480, jejum: false }
    ];
    bovT = [
      // caiu na armadilha: "12.345" lido como decimal
      { id: 't1', date: '2026-06-01', type: 'saida', amount: 12.345, category: 'Ração/insumos', notes: 'milho' },
      // caiu na armadilha: "10.000" lido como R$ 10,00
      { id: 't2', date: '2026-06-02', type: 'saida', amount: 10, category: 'Mão de obra', notes: 'vaqueiro' },
      // carnê inteiro torto: "3.750" em 3×
      { id: 't3', date: '2026-06-03', type: 'saida', amount: 1.25, category: 'Medicamentos/vacinas', grupo: 'g1', parcela: 1, parcelas: 3, venc: '2026-07-03' },
      { id: 't4', date: '2026-06-03', type: 'saida', amount: 1.25, category: 'Medicamentos/vacinas', grupo: 'g1', parcela: 2, parcelas: 3, venc: '2026-08-03' },
      { id: 't5', date: '2026-06-03', type: 'saida', amount: 1.25, category: 'Medicamentos/vacinas', grupo: 'g1', parcela: 3, parcelas: 3, venc: '2026-09-03' },
      // estes estão CERTOS e não podem aparecer na lista
      { id: 't6', date: '2026-06-04', type: 'saida', amount: 1250.5, category: 'Frete' },
      { id: 't7', date: '2026-06-05', type: 'entrada', amount: 98000, category: 'Venda de gado' },
      { id: 't8', date: '2026-06-06', type: 'saida', amount: 150, category: 'Combustível' },
      // reflexo de uma compra de estoque: não se conserta por aqui
      { id: 't9', date: '2026-06-07', type: 'saida', amount: 14, category: 'Ração/insumos', lock: 'stock' },
      // reflexo da venda do animal a2
      { id: 't10', date: '2026-05-20', type: 'entrada', amount: 12, category: 'Venda de gado', lock: 'animal' }
    ];
    avT = []; gerT = []; atividades = []; extraT = {}; recomputarLivros();
    items = [{ id: 'i1', name: 'Proteinado 30%', unit: 'kg' }, { id: 'i2', name: 'Sal mineral', unit: 'kg' }];
    moves = [
      // compra torta: o total não chega a R$ 100
      { id: 'm1', itemId: 'i1', date: '2026-06-07', type: 'entrada', qty: 40, unitCost: 0.35, linkTrans: 't9' },
      // compra CERTA de sal: preço unitário baixo de verdade, total alto
      { id: 'm2', itemId: 'i2', date: '2026-06-08', type: 'entrada', qty: 500, unitCost: 3.5 },
      // saída não tem valor: não entra na conferência
      { id: 'm3', itemId: 'i2', date: '2026-06-09', type: 'saida', qty: 30 }
    ];
    salvarEspelho(true); render();
  });

  await pagina.evaluate(() => { closeAllM(); renderConferir(); openM('modal-conferir'); });
  await pagina.waitForTimeout(150);
  const r = await pagina.evaluate(LINHAS);

  t.secao('acha o que caiu na armadilha');
  const tem = txt => r.todas.some(l => l.quem.indexOf(txt) >= 0);
  t.conferir('o centavo de três casas aparece', tem('milho'), r.todas.map(l => l.quem).join(' | '));
  // E aparece INTEIRO. "R$ 12,35" na coluna esconderia a terceira casa, que é
  // justamente o que esta linha está acusando: o dono abriria a ficha sem
  // saber o que procurar.
  t.conferir('e a coluna do valor mostra R$ 12,345, não R$ 12,35 ou R$ 12,34',
    /12,345/.test((r.todas.find(l => /milho/.test(l.quem)) || {}).valor || ''),
    (r.todas.find(l => /milho/.test(l.quem)) || {}).valor || '(sem linha)');
  t.conferir('o lançamento de R$ 10,00 aparece', tem('vaqueiro'));
  t.conferir('o carnê aparece', r.todas.some(l => /Medicamentos/.test(l.quem)));
  t.conferir('a compra de estoque de R$ 14 no total aparece', tem('Proteinado 30%'));
  t.conferir('a venda de animal por R$ 12 aparece', tem('Venda do animal 102'));
  t.conferir('a pesagem de 1,5 kg aparece', tem('Pesagem de 101'));

  t.secao('e não acusa o que está certo');
  const naoTem = txt => !r.todas.some(l => l.quem.indexOf(txt) >= 0);
  t.conferir('R$ 1.250,50 de frete fica fora', naoTem('Frete'), r.texto.slice(0, 120));
  t.conferir('a venda de R$ 98.000 fica fora', naoTem('Venda de gado'));
  t.conferir('R$ 150 de combustível fica fora', naoTem('Combustível'));
  t.conferir('a compra de sal — R$ 3,50/kg, R$ 1.750 no total — fica fora',
    naoTem('Sal mineral'), 'preço unitário baixo não é erro');
  t.conferir('a pesagem de 410 kg fica fora', naoTem('Pesagem de 103'));
  t.conferir('a venda de R$ 9.800 fica fora', naoTem('Venda do animal 103'));
  // O reflexo da compra e o da venda não podem virar uma segunda linha: duas
  // linhas para o mesmo erro faria o dono corrigir duas vezes — e dobrar.
  t.conferir('o lançamento gerado pelo estoque não vira linha própria',
    r.todas.filter(l => /Ração\/insumos/.test(l.quem)).length === 1,
    r.todas.filter(l => /Ração\/insumos/.test(l.quem)).map(l => l.quem).join(' | '));
  t.conferir('o lançamento gerado pela venda do animal também não',
    r.todas.filter(l => /Venda de gado/.test(l.quem)).length === 0);

  t.secao('separa o impossível do duvidoso');
  t.conferir('centavo de três casas é impossível, não "vale conferir"',
    r.graves.some(l => /milho/.test(l.quem)), r.graves.map(l => l.quem).join(' | '));
  t.conferir('bovino de 1,5 kg também', r.graves.some(l => /Pesagem de 101/.test(l.quem)));
  t.conferir('R$ 10,00 de mão de obra é só duvidoso',
    !r.graves.some(l => /vaqueiro/.test(l.quem)));
  t.conferir('a tela diz quanto procurou e por quê',
    /impossível/i.test(r.texto) && /conferir/i.test(r.texto), r.texto.slice(0, 90));

  t.secao('o que se conserta na origem não oferece atalho');
  const botao = txt => (r.todas.find(l => l.quem.indexOf(txt) >= 0) || {}).botao || '';
  t.conferir('a compra de estoque manda abrir a movimentação', /Abrir/.test(botao('Proteinado')), botao('Proteinado'));
  t.conferir('a venda do animal manda abrir o cadastro', /Abrir/.test(botao('Venda do animal 102')));
  t.conferir('a pesagem manda abrir a pesagem', /Abrir/.test(botao('Pesagem de 101')));
  t.conferir('o lançamento comum oferece o × 1.000', /1\.000/.test(botao('vaqueiro')), botao('vaqueiro'));
  t.conferir('e o carnê avisa que corrige as 3 parcelas de uma vez',
    /3 parcelas/.test(r.todas.find(l => /Medicamentos/.test(l.quem)).botao),
    r.todas.find(l => /Medicamentos/.test(l.quem)).botao);
  t.conferir('o carnê aparece numa linha só, não em três',
    r.todas.filter(l => /Medicamentos/.test(l.quem)).length === 1);

  t.secao('corrigir um lançamento');
  // Sem nuvem de propósito: a correção tem de passar pelo mesmo caminho seguro
  // de qualquer lançamento. Quem corrige um valor errado é bem capaz de estar
  // fazendo isso no celular, longe do sinal, olhando a lista.
  await pagina.evaluate(() => { db = null; pendentes = []; guardarFila(); });
  await pagina.click('[data-cv-mil="t2"]');
  await pagina.waitForTimeout(200);
  const depois = await pagina.evaluate(() => ({
    valor: bovT.find(x => x.id === 't2').amount,
    espelho: JSON.parse(localStorage.getItem('fjs-espelho')).bovT.find(x => x.id === 't2').amount,
    fila: (pendentes.find(p => p.id === 't2') || {}).obj
  }));
  t.conferir('R$ 10,00 virou R$ 10.000,00', depois.valor === 10000, String(depois.valor));
  t.conferir('a correção foi guardada no aparelho', depois.espelho === 10000, String(depois.espelho));
  t.conferir('e entrou na fila para subir, como todo o resto',
    depois.fila && depois.fila.amount === 10000, depois.fila ? String(depois.fila.amount) : 'sem op na fila');
  t.conferir('e a linha sai da lista na hora',
    !(await pagina.evaluate(LINHAS)).todas.some(l => /vaqueiro/.test(l.quem)));

  t.secao('corrigir um carnê inteiro');
  await pagina.click('[data-cv-mil="t3"]');
  await pagina.waitForTimeout(200);
  const carne = await pagina.evaluate(() => bovT.filter(x => x.grupo === 'g1').map(x => x.amount));
  t.conferir('as 3 parcelas foram multiplicadas, não só a primeira',
    carne.length === 3 && carne.every(v => v === 1250), carne.join(' · '));
  t.conferir('e o carnê continua somando 3× a parcela, sem sobra de centavo',
    Math.abs(carne.reduce((a, b) => a + b, 0) - 3750) < 1e-9, carne.reduce((a, b) => a + b, 0).toFixed(2));
  const naFila = await pagina.evaluate(() =>
    ['t3', 't4', 't5'].every(id => pendentes.some(p => p.id === id && p.obj.amount === 1250)));
  t.conferir('as 3 entraram na fila', naFila);

  t.secao('× 1.000 não cria centavo torto');
  // 0,07 × 1000 em ponto flutuante dá 70,00000000000001. Um centavo torto
  // dentro do lançamento é exatamente o tipo de sujeira que ninguém acha depois.
  const redondos = await pagina.evaluate(() =>
    [0.07, 1.25, 12.345, 0.01, 3.5, 999.999].map(v => vezesMil(v)));
  t.conferir('os valores saem redondos no centavo',
    redondos.every(v => Math.abs(v * 100 - Math.round(v * 100)) < 1e-9), redondos.join(' · '));
  t.conferir('e valem mil vezes mais', redondos[0] === 70 && redondos[1] === 1250
    && redondos[2] === 12345 && redondos[5] === 999999, redondos.join(' · '));

  t.secao('abrir conserta na origem');
  await pagina.click('[data-cv-abrir="pesagem"]');
  await pagina.waitForTimeout(200);
  const aberta = await pagina.evaluate(() => ({
    modal: !$('modal-weighing').hidden, peso: $('w-weight').value,
    conferir: $('modal-conferir').hidden
  }));
  t.conferir('tocar em Abrir leva à pesagem errada, já preenchida',
    aberta.modal && aberta.peso === '1,5', `modal ${aberta.modal} · peso ${aberta.peso}`);
  t.conferir('e a tela de conferência sai da frente', aberta.conferir === true);
  await pagina.evaluate(() => { $('w-weight').value = '415'; });
  await pagina.click('#form-weighing button[type="submit"]');
  await pagina.waitForTimeout(200);
  t.conferir('corrigida ali, a pesagem sai da conferência',
    await pagina.evaluate(() => { renderConferir(); return !$('cv-resultado').textContent.includes('Pesagem de 101'); }));

  t.secao('o menu avisa que tem o que conferir');
  const noMenu = await pagina.evaluate(() => {
    closeAllM();
    bovT = [{ id: 'z1', date: '2026-06-01', type: 'saida', amount: 12.345, category: 'Frete' },
            { id: 'z2', date: '2026-06-02', type: 'saida', amount: 40, category: 'Mão de obra' }];
    avT = []; gerT = []; recomputarLivros();
    animals = []; weighings = []; items = []; moves = [];
    $('btn-menu').click();
    const com = { rot: $('menu-conferir-rot').textContent, destaque: $('menu-conferir').classList.contains('cv-tem') };
    bovT = [{ id: 'z3', date: '2026-06-01', type: 'saida', amount: 1250, category: 'Frete' }];
    recomputarLivros(); rotuloConferir();
    const sem = { rot: $('menu-conferir-rot').textContent, destaque: $('menu-conferir').classList.contains('cv-tem') };
    closeAllM();
    return { com, sem };
  });
  t.conferir('com 2 valores suspeitos, o menu mostra o número',
    /\(2\)/.test(noMenu.com.rot) && noMenu.com.destaque, noMenu.com.rot);
  // Alarme em quem não tem nada a corrigir é alarme que ensina a ignorar.
  t.conferir('sem nada suspeito, o menu não alarma nada',
    !/\(/.test(noMenu.sem.rot) && !noMenu.sem.destaque, noMenu.sem.rot);

  t.secao('fazenda sem nada errado');
  const limpo = await pagina.evaluate(() => {
    bovT = [{ id: 'x1', date: '2026-06-01', type: 'saida', amount: 1250.5, category: 'Frete' }];
    avT = []; gerT = []; recomputarLivros();
    animals = [{ id: 'a1', ident: '101' }];
    weighings = [{ id: 'w1', animalId: 'a1', date: '2026-03-01', weight: 410 }];
    items = []; moves = [];
    renderConferir();
    return $('cv-resultado').textContent.replace(/\s+/g, ' ');
  });
  t.conferir('a tela diz claramente que está tudo certo',
    /Nada fora do lugar/.test(limpo), limpo.slice(0, 90));
  t.conferir('e diz quantos registros conferiu, para não parecer que não olhou',
    /1 lançamento/.test(limpo) && /1 pesagem/.test(limpo), limpo.slice(0, 160));
  t.conferir('sem nenhuma linha de alarme', (await pagina.evaluate(LINHAS)).todas.length === 0);

  // =======================================================================
  // O QUE ESTA TELA ERA CEGA PARA VER
  // =======================================================================
  //
  // MEDIDO NO APLICATIVO RODANDO, antes do conserto: uma fazenda com SEIS
  // números impossíveis ao mesmo tempo devolvia UM achado só.
  //
  //   entrada de −R$ 5.000 .................. não aparecia
  //   saída de −R$ 100 ...................... não aparecia
  //   venda de animal por −R$ 2.000 ......... não aparecia
  //   compra de estoque a −R$ 3,50/kg ....... não aparecia
  //   compra de gado por −R$ 50.000 ......... não aparecia
  //   pesagem de "4" kg guardada como texto . não aparecia
  //   pesagem de 4 kg guardada como número .. ACHADA (a única)
  //
  // Duas causas. A peneira exigia `v > 0` ANTES de testar, e por isso jogava
  // fora justamente o negativo e o zero. E o ramo da compra de estoque lia
  // `m.cost`, campo que o aplicativo NUNCA grava (o campo é `unitCost`): o
  // total dava sempre 0, 0 não passava na peneira, e o ramo inteiro era
  // código morto — enquanto o texto de ajuda da própria tela prometia que a
  // compra de estoque era conferida ali.
  //
  // A propriedade conferida não é a fórmula do suspeito: é que número que não
  // pode existir numa fazenda apareça NESTA tela, que é a tela criada para
  // achá-lo. E, do outro lado, que a fazenda certa continue dizendo que está
  // tudo certo — tela que acusa sempre é tela que o dono desliga.
  t.secao('números impossíveis: a tela tem de achar todos');

  const cego = await pagina.evaluate(`(function () {
    animals = [{ id: 'a1', ident: '101', cat: 'Boi', entryDate: '2026-06-01', entryWeight: 320,
                 sold: true, soldDate: '2026-10-01', soldWeight: 480, soldPrice: -2000 }];
    weighings = [{ id: 'w1', animalId: 'a1', date: '2026-06-01', weight: '4' },
                 { id: 'w2', animalId: 'a1', date: '2026-07-01', weight: 4 }];
    items = [{ id: 'i1', name: 'Sal mineral', unit: 'kg' }];
    moves = [{ id: 'mv1', itemId: 'i1', date: '2026-09-01', type: 'entrada', qty: 100, unitCost: -3.5 }];
    rebmov = [{ id: 'r1', tipo: 'compra', date: '2026-09-01', qtd: 10, valor: -50000 }];
    bovT = [
      { id: 'p1', date: '2026-10-01', type: 'entrada', amount: -5000, category: 'Venda de gado' },
      { id: 'p2', date: '2026-10-02', type: 'saida', amount: -100, category: 'Ração' },
      { id: 'p3', date: '2026-10-03', type: 'entrada', amount: 7000, category: 'Venda de gado' }
    ];
    avT = []; gerT = []; extraT = {}; atividades = [];
    recomputarLivros(); renderConferir();
    const a = valoresSuspeitos();
    return { tipos: a.map(x => x.o), quem: a.map(x => x.quem).join(' || '),
             tela: $('cv-resultado').textContent.replace(/\\s+/g, ' ') };
  })()`);

  const achou = tipo => cego.tipos.filter(x => x === tipo).length;
  t.conferir('o lançamento de entrada negativo aparece', achou('lancamento') >= 1, cego.quem);
  t.conferir('e o de saída negativo também (eram dois)', achou('lancamento') === 2, cego.tipos.join(','));
  t.conferir('a venda de animal por valor negativo aparece', achou('animal') === 1, cego.quem);
  t.conferir('a compra de estoque com preço negativo aparece', achou('move') === 1, cego.quem);
  t.conferir('a compra de gado por valor negativo aparece', achou('rebmov') === 1, cego.quem);
  t.conferir('as DUAS pesagens de 4 kg aparecem, a de número e a de texto',
    achou('pesagem') === 2, cego.tipos.join(','));
  // Não basta aparecer: o peso "4" guardado como texto É quatro quilos, e a
  // tela tem de dizer 4,0 kg. Chamá-lo de ilegível mandaria o dono procurar
  // um defeito de leitura onde o defeito é de digitação.
  t.conferir('e as duas dizem 4,0 kg — nenhuma sai como "peso ilegível"',
    (cego.quem.match(/4,0 kg/g) || []).length === 2 && !/peso ilegível/.test(cego.quem),
    cego.quem);
  t.conferir('nenhum dos seis ficou de fora', cego.tipos.length === 7,
    `${cego.tipos.length} achados: ${cego.tipos.join(',')}`);
  t.conferir('e o lançamento certo de R$ 7.000 NÃO foi acusado',
    !/7\.000/.test(cego.quem + cego.tela), cego.tela.slice(0, 200));

  // O ramo da compra de estoque era código morto; esta é a prova de que ele
  // voltou a andar, com o sintoma clássico da casa decimal perdida.
  t.secao('compra de estoque: o ramo que nunca disparava');

  const compra = await pagina.evaluate(`(function () {
    animals = []; weighings = []; rebmov = []; bovT = []; avT = []; gerT = [];
    extraT = {}; atividades = [];
    items = [{ id: 'i1', name: 'Sal mineral', unit: 'kg' }];
    moves = [
      { id: 'mv1', itemId: 'i1', date: '2026-09-01', type: 'entrada', qty: 10, unitCost: 0.35 },
      { id: 'mv2', itemId: 'i1', date: '2026-09-02', type: 'entrada', qty: 5, unitCost: 1.2345 },
      { id: 'mv3', itemId: 'i1', date: '2026-09-03', type: 'entrada', qty: 200, unitCost: 3.5 },
      { id: 'mv4', itemId: 'i1', date: '2026-09-04', type: 'saida', qty: 20 },
      // 100 × 1,15 dá 114.99999999999999 em JavaScript, com 14 casas. Compra
      // perfeitamente normal, e a peneira "mais de duas casas" a acusaria de
      // grave se o total não fosse arredondado para centavo antes de testar.
      { id: 'mv5', itemId: 'i1', date: '2026-09-05', type: 'entrada', qty: 100, unitCost: 1.15 }
    ];
    recomputarLivros(); renderConferir();
    const a = valoresSuspeitos();
    const linhas = [...document.querySelectorAll('#cv-resultado .cv-linha')].map(l => ({
      quem: l.querySelector('.cv-quem b').textContent,
      valor: l.querySelector('.cv-valor').textContent
    }));
    return { n: a.length, quem: a.map(x => x.quem).join(' || '), linhas,
             tela: $('cv-resultado').textContent.replace(/\\s+/g, ' ') };
  })()`);

  t.conferir('a compra de 10 kg a R$ 0,35 (total R$ 3,50) é achada',
    /0,35/.test(compra.quem), compra.quem || '(nenhum achado)');
  t.conferir('a compra a R$ 1,2345 o quilo é achada',
    /1,2345/.test(compra.quem), compra.quem || '(nenhum achado)');
  // Mostrar "R$ 1,23" esconderia exatamente o defeito que a tela aponta. A
  // conferência olha a COLUNA DO VALOR, não o texto inteiro: o preço também
  // aparece na descrição, e olhar a tela toda deixava passar o arredondamento
  // da coluna.
  const colunaDe = txt => {
    const l = compra.linhas.find(x => x.quem.indexOf(txt) >= 0);
    return l ? l.valor : '(linha não encontrada)';
  };
  // O TOTAL é dinheiro e tem duas casas: 5 × R$ 1,2345 são R$ 6,17 na conta
  // do banco. Quem tem quatro casas é o PREÇO, e é ele que a descrição mostra
  // inteiro — arredondar ali esconderia o defeito que a tela está apontando.
  t.conferir('a descrição mostra o preço com as quatro casas',
    /R\$ 1,2345/.test(colunaDe('1,2345') + ' ' + compra.quem), compra.quem);
  t.conferir('o total sai como dinheiro, com duas casas',
    /^R\$ ?6,17$/.test(colunaDe('1,2345').trim()), colunaDe('1,2345'));
  t.conferir('e nenhuma coluna solta lixo de ponto flutuante (R$ 6,172499...)',
    !compra.linhas.some(l => /\d{6,}/.test(l.valor)),
    compra.linhas.map(l => l.valor).join(' | '));
  t.conferir('a compra normal de 200 kg a R$ 3,50 NÃO é acusada',
    !/200,00/.test(compra.quem), compra.quem);
  t.conferir('e a saída de estoque, que não tem custo, também não',
    compra.n === 2, `${compra.n} achados: ${compra.quem}`);
  // Esta é a conferência que o lixo de ponto flutuante derruba.
  t.conferir('a compra de 100 kg a R$ 1,15 (total R$ 115) NÃO é acusada',
    !/100,00/.test(compra.quem), compra.quem);

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.join(' | '));

  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
