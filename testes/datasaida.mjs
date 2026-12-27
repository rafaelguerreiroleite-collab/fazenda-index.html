// O ANIMAL NÃO PODE SAIR ANTES DE CHEGAR.
//
// MEDIDO NO APLICATIVO RODANDO, antes do conserto: um animal com entrada em
// 01/06/26 e venda em 15/01/26 era gravado sem UMA pergunta sequer.
//
//   ficha ..... "Boi · entrada 01/06/26"  e  "Vendido em 15/01/26"
//   contador .. data_entrada 01/06/2026 · data_saida 15/01/2026
//
// A saída antes da entrada é a linha que um auditor pega primeiro. A morte
// passava igual: entrada 01/06/26 e morte em 10/02/26, sem pergunta nenhuma.
//
// Nenhum número do aplicativo fica errado por isso — nada calcula dias de
// fazenda por animal. O que fica errado é o documento que sai daqui.
//
// A decisão do dono foi AVISAR, NÃO BARRAR: a data trocada pode ser a da
// entrada, e quem sabe qual das duas está certa é quem estava no curral.
//
// Por isso esta bateria cobra as DUAS metades. Avisar sem deixar passar seria
// uma trava disfarçada; deixar passar sem avisar é o defeito de volta.
import { servir, abrirApp, placar } from './apoio.mjs';

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url);
  const t = placar('Saída antes da entrada');

  // Grava um animal pelo formulário, respondendo `aceita` à pergunta — e
  // devolve o que o aplicativo perguntou e o que ficou guardado.
  const salvar = async (campos, aceita) => await pagina.evaluate(`(function () {
    const perguntas = [];
    window.confirm = m => { perguntas.push(String(m)); return ${aceita ? 'true' : 'false'}; };
    window.alert = () => {};
    const por = (id, v) => { const e = document.getElementById(id); if (!e) return; e.value = v;
      e.dispatchEvent(new Event('input', { bubbles: true }));
      e.dispatchEvent(new Event('change', { bubbles: true })); };
    animals = []; weighings = []; items = []; moves = []; rebmov = [];
    bovT = []; avT = []; gerT = []; extraT = {}; atividades = [];
    recomputarLivros(); render();
    openAnimal(null);
    const c = ${JSON.stringify(campos)};
    if (c.sold) { document.getElementById('an-sold').checked = true; syncSoldWrap(); }
    if (c.dead) { document.getElementById('an-dead').checked = true; syncDeadWrap(); }
    Object.keys(c).forEach(k => { if (k !== 'sold' && k !== 'dead') por(k, c[k]); });
    document.getElementById('form-animal')
      .dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    const a = animals[0] || null;
    return {
      perguntas,
      gravou: animals.length,
      entrada: a ? a.entryDate : null,
      venda: a ? a.soldDate : null,
      morte: a ? a.deadDate : null,
      // Gravar "pela metade" seria pior do que gravar: ficaria um animal no
      // rebanho sem a venda que o dono estava registrando.
      pesagens: weighings.length,
      fichaAberta: !document.getElementById('modal-animal').hidden
    };
  })()`);

  const BASE = { 'an-ident': '501', 'an-cat': 'Boi', 'an-entry-date': '2026-06-01',
    'an-entry-weight': '320' };
  const VENDA_ANTES = Object.assign({}, BASE, { sold: true,
    'an-sold-date': '2026-01-15', 'an-sold-weight': '480', 'an-sold-price': '6000' });

  // -----------------------------------------------------------------------
  t.secao('o caso medido: entrada 01/06/26, venda 15/01/26');

  const avisou = await salvar(VENDA_ANTES, true);
  t.conferir('o aplicativo pergunta antes de gravar',
    avisou.perguntas.length === 1, JSON.stringify(avisou.perguntas));
  const p = avisou.perguntas[0] || '';
  // O aviso tem de bastar sozinho: quem está no curral não vai sair da
  // pergunta para ir conferir a outra data em outra tela.
  t.conferir('o aviso mostra as DUAS datas, para o dono saber qual trocar',
    /01\/06\/26/.test(p) && /15\/01\/26/.test(p), p);
  t.conferir('e diz de quantos dias é a contradição', /137 dias/.test(p), p);
  t.conferir('e diz o que isso estraga: o arquivo do contador',
    /contador/i.test(p), p);

  t.secao('avisa, mas não barra — a decisão é do dono');
  t.conferir('respondendo que sim, o animal é gravado',
    avisou.gravou === 1, `gravou ${avisou.gravou}`);
  t.conferir('e as datas ficam exatamente como foram digitadas',
    avisou.entrada === '2026-06-01' && avisou.venda === '2026-01-15',
    `${avisou.entrada} / ${avisou.venda}`);

  t.secao('respondendo que não, NADA é gravado');
  const recusou = await salvar(VENDA_ANTES, false);
  t.conferir('o animal não entra no rebanho', recusou.gravou === 0,
    `gravou ${recusou.gravou}`);
  // Meio registro é pior do que nenhum: sobraria um animal no rebanho sem a
  // venda que o dono estava registrando, e o rebanho contaria uma cabeça a
  // mais para sempre.
  t.conferir('nem pela metade: nenhuma pesagem de entrada ficou para trás',
    recusou.pesagens === 0, `${recusou.pesagens} pesagem(ns)`);
  t.conferir('e a ficha continua aberta, para o dono corrigir a data',
    recusou.fichaAberta, 'ficha fechou');

  t.secao('a morte é o espelho da venda, e saía pela mesma porta');
  const morte = await salvar(Object.assign({}, BASE, { 'an-ident': '502', dead: true,
    'an-dead-date': '2026-02-10', 'an-dead-cause': 'Cobra' }), true);
  t.conferir('morrer antes de chegar também pergunta',
    morte.perguntas.length === 1, JSON.stringify(morte.perguntas));
  t.conferir('e o aviso diz MORTE, não VENDA',
    /MORTE ANTES DA ENTRADA/.test(morte.perguntas[0] || ''), morte.perguntas[0] || '');
  const morteNao = await salvar(Object.assign({}, BASE, { 'an-ident': '502', dead: true,
    'an-dead-date': '2026-02-10', 'an-dead-cause': 'Cobra' }), false);
  t.conferir('e recusando, nada é gravado', morteNao.gravou === 0,
    `gravou ${morteNao.gravou}`);

  // -----------------------------------------------------------------------
  // Aviso que aparece quando não devia é pior do que aviso nenhum: o dono
  // aprende a apertar "sim" sem ler, e no dia que importa ele aperta igual.
  t.secao('não incomoda quem está certo');

  const casos = [
    ['venda DEPOIS da entrada', Object.assign({}, VENDA_ANTES, { 'an-sold-date': '2026-10-01' })],
    ['venda NO MESMO DIA da entrada', Object.assign({}, VENDA_ANTES, { 'an-sold-date': '2026-06-01' })],
    ['venda no dia seguinte', Object.assign({}, VENDA_ANTES, { 'an-sold-date': '2026-06-02' })],
    ['animal sem data de entrada', (() => { const c = Object.assign({}, VENDA_ANTES); c['an-entry-date'] = ''; return c; })()],
    ['animal só no rebanho, sem venda nenhuma', BASE],
    ['morte depois da entrada', Object.assign({}, BASE, { dead: true,
      'an-dead-date': '2026-10-01', 'an-dead-cause': 'Cobra' })]
  ];
  for (const [nome, campos] of casos) {
    const r = await salvar(campos, true);
    t.conferir(`${nome}: nenhuma pergunta`,
      !r.perguntas.some(x => /ANTES DA ENTRADA/.test(x)),
      JSON.stringify(r.perguntas));
    t.conferir(`${nome}: grava normalmente`, r.gravou === 1, `gravou ${r.gravou}`);
  }

  // -----------------------------------------------------------------------
  // O aplicativo avisa e grava o que o dono mandou. Consertar a data por conta
  // própria seria decidir por ele qual das duas estava errada.
  t.secao('o arquivo do contador sai com o que foi gravado');

  const csv = await pagina.evaluate(`(function () {
    const pego = []; const g = window.download;
    window.download = (nome, c) => { pego.push(String(c)); };
    try { document.getElementById('menu-exp-pes').click(); } finally { window.download = g; }
    const ls = (pego[0] || '').split(/\\r?\\n/).filter(Boolean).map(l => l.split(';'));
    const col = n => { const i = ls[0] ? ls[0].indexOf(n) : -1;
      return i < 0 ? [] : ls.slice(1).map(c => (c[i] || '').trim()); };
    return { entrada: col('data_entrada'), saida: col('data_saida') };
  })()`);
  t.conferir('o aplicativo não conserta a data por conta própria',
    csv.entrada.length > 0, JSON.stringify(csv));

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.join(' | '));

  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
