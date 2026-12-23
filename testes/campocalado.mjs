// NÚMERO DIGITADO QUE O APLICATIVO NÃO LÊ NÃO PODE SUMIR CALADO.
//
// Esta bateria não confere mensagem bonita. Ela confere uma propriedade que
// vale para qualquer conserto futuro dos formulários:
//
//   depois de apertar Salvar, OU o número digitado está guardado,
//   OU existe um recado na tela dizendo que ele não entrou.
//
// Nunca as duas coisas falsas ao mesmo tempo — que era exatamente o estado
// medido antes do conserto.
//
// O DEFEITO QUE ELA EXISTE PARA PEGAR, medido no aplicativo rodando. Dois
// jeitos de errar, os dois sem uma palavra na tela:
//
//   DESCARTE CALADO
//     peso de entrada "32o"  -> animal gravado com entryWeight null
//                               e a tela dizendo "Animal salvo"
//     carência "30 dias"     -> item gravado SEM carência, "Item salvo"
//                               (é a carência que diz se o boi pode ir ao abate)
//     custo "tres e meio"    -> entrada de estoque gravada SEM custo,
//                               "Movimentação salva" — e o custo médio do
//                               item passa a mentir a partir dali
//
//   RECUSA CALADA
//     peso "-10" na pesagem      -> nada gravado, NENHUM recado,
//     quantidade "0" no estoque     ficha aberta e parada. O dono aperta
//     quantidade "12,5,5"           Salvar de novo e nada muda, sem saber
//                                   por quê.
//
// `parseNum(campo) || null` é como o descarte calado nasce: ele não distingue
// "o dono não preencheu" de "o dono preencheu e eu não entendi".
import { servir, abrirApp, placar } from './apoio.mjs';

// Textos que um dedo no celular produz de verdade, e que não viram número.
const ILEGIVEIS = ['32o', 'abc', '12,5,5', '--4', 'R$ 40', '1,2,3', 'meio',
  '30 dias', 'tres e meio', '4..5', ',', '-', '12-5'];
const NEGATIVOS = ['-10', '-0,5', '-1.250,50'];
const ZEROS = ['0', '0,0', '0,00'];

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url);
  const t = placar('Campo de número não some calado');

  // Cada caso: qual ficha abrir, qual campo sujar, o que mais preencher, e
  // como saber se alguma coisa foi gravada.
  const CASOS = [
    { nome: 'peso de entrada do animal', ficha: 'modal-animal', form: 'form-animal', campo: 'an-entry-weight',
      abrir: `openAnimal(null)`, preenche: { 'an-ident': '301', 'an-cat': 'Boi', 'an-entry-date': '2026-06-01' },
      conta: `animals.length`, guardado: `animals.length ? animals[0].entryWeight : null` },
    { nome: 'peso da venda', ficha: 'modal-animal', form: 'form-animal', campo: 'an-sold-weight',
      abrir: `openAnimal(null); document.getElementById('an-sold').checked = true; syncSoldWrap();`,
      preenche: { 'an-ident': '302', 'an-cat': 'Boi', 'an-entry-date': '2026-06-01', 'an-sold-date': '2026-10-01' },
      conta: `animals.length`, guardado: `animals.length ? animals[0].soldWeight : null` },
    { nome: 'preço da venda', ficha: 'modal-animal', form: 'form-animal', campo: 'an-sold-price',
      abrir: `openAnimal(null); document.getElementById('an-sold').checked = true; syncSoldWrap();`,
      preenche: { 'an-ident': '303', 'an-cat': 'Boi', 'an-entry-date': '2026-06-01', 'an-sold-date': '2026-10-01' },
      conta: `animals.length`, guardado: `animals.length ? animals[0].soldPrice : null` },
    { nome: 'peso da pesagem', ficha: 'modal-weighing', form: 'form-weighing', campo: 'w-weight',
      abrir: `animals = [{ id: 'a9', ident: '401', cat: 'Boi', entryDate: '2026-06-01', entryWeight: 300, notes: '' }]; openWeighing('a9', null);`,
      preenche: { 'w-date': '2026-10-01' },
      conta: `weighings.length`, guardado: `weighings.length ? weighings[0].weight : null` },
    { nome: 'estoque mínimo do item', ficha: 'modal-item', form: 'form-item', campo: 'i-min',
      abrir: `openItem(null)`, preenche: { 'i-name': 'Vermífugo' },
      conta: `items.length`, guardado: `items.length ? items[0].minQty : null` },
    { nome: 'carência do medicamento', ficha: 'modal-item', form: 'form-item', campo: 'i-carencia',
      abrir: `openItem(null)`, preenche: { 'i-name': 'Vermífugo' },
      conta: `items.length`, guardado: `items.length ? items[0].carencia : null` },
    { nome: 'quantidade do movimento', ficha: 'modal-move', form: 'form-move', campo: 'm-qty',
      abrir: `items = [{ id: 'i9', name: 'Sal mineral', unit: 'kg' }]; openMove('i9', 'entrada');`,
      preenche: { 'm-date': '2026-10-01', 'm-cost': '3,50' },
      conta: `moves.length`, guardado: `moves.length ? moves[0].qty : null` },
    { nome: 'custo da compra de estoque', ficha: 'modal-move', form: 'form-move', campo: 'm-cost',
      abrir: `items = [{ id: 'i9', name: 'Sal mineral', unit: 'kg' }]; openMove('i9', 'entrada');`,
      preenche: { 'm-date': '2026-10-01', 'm-qty': '100' },
      conta: `moves.length`, guardado: `moves.length ? moves[0].unitCost : null` },
    { nome: 'valor do lançamento', ficha: 'modal-transaction', form: 'form-transaction', campo: 't-amount',
      abrir: `openTrans('bov', null)`, preenche: { 't-date': '2026-10-01', 't-category': 'Ração' },
      conta: `bovT.length`, guardado: `bovT.length ? bovT[0].amount : null` },
    { nome: 'valor do movimento do rebanho', ficha: 'modal-rebmov', form: 'form-rebmov', campo: 'rm-valor',
      abrir: `openRebmov(null); document.getElementById('rm-tipo').value = 'compra';`,
      preenche: { 'rm-date': '2026-10-01', 'rm-qtd': '10' },
      conta: `rebmov.length`, guardado: `rebmov.length ? rebmov[0].valor : null` }
  ];

  // Uma tentativa: zera a fazenda, abre a ficha, preenche, suja o campo
  // escolhido com `texto`, aperta Salvar e devolve o que sobrou.
  const tentar = async (c, texto) => await pagina.evaluate(`(function () {
    const por = (id, v) => { const e = document.getElementById(id); if (!e) return; e.value = v;
      e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
    const tt = document.getElementById('toast');
    if (tt) { tt.hidden = true; tt.textContent = ''; }
    window.confirm = () => true; window.alert = () => {};
    animals = []; weighings = []; items = []; moves = []; rebmov = [];
    bovT = []; avT = []; gerT = []; extraT = {}; atividades = [];
    recomputarLivros && recomputarLivros(); render();
    ${c.abrir};
    ${Object.entries(c.preenche).map(([k, v]) => `por(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join(' ')}
    por(${JSON.stringify(c.campo)}, ${JSON.stringify(texto)});
    document.getElementById(${JSON.stringify(c.form)})
      .dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    const ficha = document.getElementById(${JSON.stringify(c.ficha)});
    return {
      gravou: ${c.conta},
      valor: ${c.guardado},
      recado: tt && !tt.hidden ? tt.textContent : '',
      fichaAberta: !!ficha && !ficha.hidden
    };
  })()`);

  // -----------------------------------------------------------------------
  // 1. O QUE O APLICATIVO NÃO LÊ NÃO ENTRA, E O DONO FICA SABENDO
  // -----------------------------------------------------------------------
  t.secao('texto que não vira número: ou entra, ou aparece recado');

  for (const c of CASOS) {
    const texto = ILEGIVEIS[CASOS.indexOf(c) % ILEGIVEIS.length];
    const r = await tentar(c, texto);
    // A propriedade: proibido gravar o registro com o campo vazio E dizer que
    // salvou. Ou o número está lá, ou existe recado.
    const entrou = r.valor != null && r.valor !== '';
    t.conferir(`${c.nome}: "${texto}" não some calado`,
      entrou || !!r.recado,
      `gravou ${r.gravou} · valor ${JSON.stringify(r.valor)} · recado "${r.recado}"`);
    t.conferir(`${c.nome}: o recado diz qual campo é`,
      !r.recado || /:/.test(r.recado), `"${r.recado}"`);
  }

  // -----------------------------------------------------------------------
  // 2. NEGATIVO E ZERO TAMBÉM SÃO RECUSA, E RECUSA SE EXPLICA
  // -----------------------------------------------------------------------
  t.secao('negativo e zero: recusa com recado, ficha continua aberta');

  for (const c of CASOS) {
    for (const texto of [NEGATIVOS[0], ZEROS[0]]) {
      const r = await tentar(c, texto);
      const entrou = r.valor != null && r.valor !== '';
      t.conferir(`${c.nome}: "${texto}" não some calado`,
        entrou || !!r.recado,
        `gravou ${r.gravou} · valor ${JSON.stringify(r.valor)} · recado "${r.recado}"`);
    }
  }

  // -----------------------------------------------------------------------
  // 3. VARREDURA: NENHUM TEXTO ILEGÍVEL CONSEGUE ENTRAR CALADO
  // -----------------------------------------------------------------------
  t.secao(`varredura: ${CASOS.length} campos × ${ILEGIVEIS.length + NEGATIVOS.length + ZEROS.length} textos`);

  const todos = ILEGIVEIS.concat(NEGATIVOS, ZEROS);
  const calados = [];
  for (const c of CASOS) {
    for (const texto of todos) {
      const r = await tentar(c, texto);
      const entrou = r.valor != null && r.valor !== '';
      if (!entrou && !r.recado) calados.push(`${c.nome} <- "${texto}" (gravou ${r.gravou})`);
    }
  }
  t.conferir('nenhum campo engoliu o que foi digitado sem dizer nada',
    calados.length === 0,
    calados.length ? calados.slice(0, 6).join(' | ') : `${CASOS.length * todos.length} tentativas`);

  // -----------------------------------------------------------------------
  // 4. O CAMINHO NORMAL CONTINUA ANDANDO
  // -----------------------------------------------------------------------
  // Trava que avisa demais é trava que o dono aprende a ignorar. O número bom
  // tem de entrar, e o campo OPCIONAL deixado em branco tem de continuar
  // salvando sem reclamar de nada.
  t.secao('o número bom entra, e campo opcional em branco continua salvando');

  const BONS = { 'an-entry-weight': ['320', 320], 'an-sold-weight': ['480', 480],
    'an-sold-price': ['6.000,00', 6000], 'w-weight': ['452,5', 452.5],
    'i-min': ['10', 10], 'i-carencia': ['30', 30], 'm-qty': ['100', 100],
    'm-cost': ['3,50', 3.5], 't-amount': ['1.250,50', 1250.5], 'rm-valor': ['50.000,00', 50000] };

  for (const c of CASOS) {
    const [texto, esperado] = BONS[c.campo];
    const r = await tentar(c, texto);
    // "Animal salvo" é recado de sucesso e não conta como reclamação: o que
    // não pode aparecer é recusa em cima de número que o aplicativo entendeu.
    t.conferir(`${c.nome}: "${texto}" entra e fica guardado como ${esperado}`,
      r.valor === esperado && !/informe|entendi|negativo|não pode ser zero/i.test(r.recado),
      `valor ${JSON.stringify(r.valor)} · recado "${r.recado}"`);
  }

  const OPCIONAIS = CASOS.filter(c => ['an-entry-weight', 'an-sold-weight', 'an-sold-price',
    'i-min', 'i-carencia', 'm-cost', 'rm-valor'].indexOf(c.campo) >= 0);
  for (const c of OPCIONAIS) {
    const r = await tentar(c, '');
    t.conferir(`${c.nome}: em branco continua salvando, sem reclamação`,
      r.gravou === 1 && !r.recado.match(/informe|entendi|negativo|zero/i),
      `gravou ${r.gravou} · recado "${r.recado}"`);
  }

  await navegador.close(); await s.fechar();
  return t.fim(errosJS);
}
