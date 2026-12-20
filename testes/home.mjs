// O RESUMO DE HOJE, E A REGRA QUE ELE NÃO PODE QUEBRAR.
//
// O aplicativo abria no Rebanho, que é tela de trabalho: para saber "como está
// a fazenda" era preciso visitar três abas e somar de cabeça. O Resumo junta
// os números que respondem isso de relance.
//
// A regra desta tela, e o que esta bateria existe para proteger: ELA NÃO
// CALCULA NADA. Todo número sai da função que já o produz na tela de origem.
// Resumo que refaz a conta é o jeito mais limpo de a capa discordar do miolo —
// e aí não há como saber qual das duas mente. As conferências abaixo comparam
// o que o Resumo mostra com o que a tela de origem mostra, não com uma fórmula
// reescrita aqui.
import { servir, abrirApp, placar } from './apoio.mjs';

const MONTAR = `
  const hoje = todayISO();
  const d = n => { const x = new Date(hoje + 'T12:00'); x.setDate(x.getDate() - n);
                   return x.toISOString().slice(0, 10); };
  animals = []; weighings = [];
  for (let i = 0; i < 12; i++) {
    animals.push({ id: 'a' + i, ident: String(600 + i), cat: i < 10 ? 'Novilha' : 'Boi' });
    weighings.push({ id: 'w1' + i, animalId: 'a' + i, date: d(90), weight: 190 + i * 2 });
    if (i % 3) weighings.push({ id: 'w2' + i, animalId: 'a' + i, date: d(30), weight: 215 + i * 3 });
  }
  // um lote parado, para a faixa de atenção ter o que dizer
  for (let i = 0; i < 3; i++) {
    animals.push({ id: 'p' + i, ident: String(900 + i), cat: 'Novilha' });
    weighings.push({ id: 'wp' + i, animalId: 'p' + i, date: d(120), weight: 205 });
  }
  items = []; moves = [];
  bovT = [{ id: 't1', date: d(5), type: 'saida', amount: 8038, category: 'Lenha' },
          { id: 't2', date: d(40), type: 'saida', amount: 1234.56, category: 'Sal mineral/suplemento',
            venc: d(10), pago: false }];
  avT = [{ id: 'v1', date: d(4), type: 'saida', amount: 30679, category: 'Insumos' }];
  gerT = []; atividades = []; extraT = {}; recomputarLivros();
  settings.yield = 50;
  custoParams = Object.assign({}, custoParams, { precoArroba: 400 });
  LS.s('fjs-regime', 'competencia');
  tab = 'home'; detailAnimal = null; detailItem = null;
  render();
`;

const numero = txt => {
  const neg = String(txt).indexOf('-') >= 0;
  const v = parseFloat(String(txt).replace(/[^\d,]/g, '').replace(',', '.'));
  return neg ? -v : v;
};

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url, { fuso: 'America/Sao_Paulo' });
  await pagina.setViewportSize({ width: 390, height: 844 });
  const t = placar('Resumo de hoje');
  pagina.on('dialog', d => d.accept());

  // ---------- 1. o aplicativo abre nele ----------
  t.secao('1. é a tela que abre');
  const abre = await pagina.evaluate(`(function () {
    ${MONTAR}
    return { aba: tab, visivel: document.getElementById('view-home').classList.contains('active') };
  })()`);
  t.conferir('o aplicativo abre no Resumo', abre.aba === 'home' && abre.visivel,
    JSON.stringify(abre));

  // ---------- 2. o Resumo não inventa número ----------
  //
  // Cada cartão é comparado com a FUNÇÃO que produz o mesmo número na tela de
  // origem. Se o Resumo recalculasse por conta própria, estas conferências
  // seriam as primeiras a acusar.
  t.secao('2. cada número do Resumo é o da tela de origem');
  const confere = await pagina.evaluate(`(function () {
    ${MONTAR}
    const cartoes = {};
    document.querySelectorAll('#home-cards .stat-card').forEach(c => {
      cartoes[c.querySelector('.stat-label').textContent.trim()] = {
        valor: c.querySelector('.stat-value').textContent.trim(),
        apoio: (c.querySelector('.stat-delta') || {}).textContent || ''
      };
    });
    const vr = valorDoRebanho(NaN);
    return {
      cartoes,
      vivos: animals.filter(noRebanho).length,
      arrobas: vr ? (vr.temProjecao ? vr.arrobasHoje : vr.arrobas) : null,
      valor: vr ? (vr.temProjecao ? vr.valorHoje : vr.valor) : null,
      gmdRebanho: gmdMedidoDoRebanho(),
      // O MESMO número, lido da OUTRA tela. Conferir contra a função é
      // conferir o código contra ele mesmo: a conferência antiga comparava o
      // cartão com gmdMedidoDoRebanho() e passava verde enquanto a aba
      // Rebanho mostrava 0,75 kg/dia e o Resumo de hoje mostrava "—" para o
      // mesmo rebanho no mesmo segundo. Quem pega isso é ler as duas telas.
      noRebanhoTab: (() => {
        const antes = [tab, seg];
        tab = 'bovinos'; seg = 'rebanho'; render();
        const c2 = [...document.querySelectorAll('#bov-stats .stat-card')]
          .find(x => /GMD/i.test(x.querySelector('.stat-label').textContent));
        const v = c2 ? c2.querySelector('.stat-value').textContent.trim() : null;
        tab = antes[0]; seg = antes[1]; render();
        return v;
      })()
    };
  })()`);
  t.conferir('o cartão de animais conta os mesmos que o Rebanho',
    Number(confere.cartoes['Animais'].valor) === confere.vivos,
    `${confere.cartoes['Animais'].valor} vs ${confere.vivos}`);
  t.conferir('o peso estimado é o mesmo que o bloco "Quanto vale o rebanho"',
    Math.abs(numero(confere.cartoes['Peso estimado'].valor) - confere.arrobas) < 1,
    `${confere.cartoes['Peso estimado'].valor} vs ${confere.arrobas.toFixed(1)} @`);
  t.conferir('e o valor em reais também',
    Math.abs(numero(confere.cartoes['Peso estimado'].apoio) - confere.valor) < 2,
    `${confere.cartoes['Peso estimado'].apoio} vs ${confere.valor.toFixed(0)}`);
  const cGmd = confere.cartoes['GMD do rebanho'];
  t.conferir('o Resumo de hoje e a aba Rebanho mostram o MESMO GMD',
    !!cGmd && cGmd.valor === confere.noRebanhoTab,
    `Resumo ${cGmd ? cGmd.valor : 'sem cartão'} vs Rebanho ${confere.noRebanhoTab}`);
  t.conferir('e o cartão declara de qual medida esse GMD saiu',
    !!cGmd && /virada de pesagem|m[eé]dia do ritmo|faltam duas pesagens/.test(cGmd.apoio),
    cGmd ? cGmd.apoio : 'sem cartão');

  // ---------- 3. "—" quando não dá para saber ----------
  //
  // Zero é uma afirmação. Sem preço da arroba o rebanho não vale R$ 0; o
  // aplicativo simplesmente não sabe quanto vale, e tem de dizer isso.
  t.secao('3. o que não dá para saber sai como "—"');
  const semBase = await pagina.evaluate(`(function () {
    ${MONTAR}
    custoParams = Object.assign({}, custoParams, { precoArroba: null });
    // uma pesagem só: não há GMD de rebanho para medir
    weighings = weighings.filter(w => w.id.indexOf('w1') === 0);
    render();
    const c = {};
    document.querySelectorAll('#home-cards .stat-card').forEach(x => {
      c[x.querySelector('.stat-label').textContent.trim()] = {
        valor: x.querySelector('.stat-value').textContent.trim(),
        apoio: (x.querySelector('.stat-delta') || {}).textContent || '' };
    });
    return c;
  })()`);
  t.conferir('sem GMD medido, o cartão mostra "—" e não zero',
    semBase['GMD do rebanho'].valor === '—', semBase['GMD do rebanho'].valor);
  t.conferir('e diz por que não sabe, em vez de pôr uma data do lado do traço',
    /faltam duas pesagens/.test(semBase['GMD do rebanho'].apoio),
    semBase['GMD do rebanho'].apoio);
  t.conferir('sem preço da arroba, o valor não vira R$ 0 — a tela pede o preço',
    /informe o preço/.test(semBase['Peso estimado'].apoio),
    semBase['Peso estimado'].apoio);

  // ---------- 4. a faixa de atenção só quando há o que atender ----------
  //
  // Faixa que aparece sempre vira moldura e ninguém lê — e aí ela não avisa
  // quando precisa avisar.
  t.secao('4. a faixa preta só aparece quando há pendência');
  const faixa = await pagina.evaluate(`(function () {
    ${MONTAR}
    const com = { escondida: document.getElementById('home-atencao').hidden,
                  texto: document.getElementById('home-atencao').textContent.replace(/\\s+/g, ' ') };
    // fazenda em dia: todos pesados ontem, nenhuma conta vencida
    const hoje2 = todayISO();
    const ont = new Date(hoje2 + 'T12:00'); ont.setDate(ont.getDate() - 1);
    const ontem = ont.toISOString().slice(0, 10);
    const anteontem = new Date(Date.parse(ontem + 'T12:00') - 20 * 86400000).toISOString().slice(0, 10);
    weighings = [];
    animals.forEach((a, i) => {
      weighings.push({ id: 'z1' + i, animalId: a.id, date: anteontem, weight: 200 });
      weighings.push({ id: 'z2' + i, animalId: a.id, date: ontem, weight: 210 });
    });
    bovT = [{ id: 'ok1', date: ontem, type: 'saida', amount: 100, category: 'Lenha' }];
    avT = []; render();
    return { com, semNada: { escondida: document.getElementById('home-atencao').hidden } };
  })()`);
  t.conferir('com pendência, a faixa aparece e DIZ qual é',
    !faixa.com.escondida && /vencida|sem pesar|uma pesagem só/.test(faixa.com.texto),
    faixa.com.texto.slice(0, 150));
  t.conferir('com a fazenda em dia, a faixa não aparece',
    faixa.semNada.escondida === true, JSON.stringify(faixa.semNada));

  // ---------- 5. a lista de maiores GMD é de ritmo MEDIDO ----------
  //
  // Mostrar aqui um animal cujo GMD veio da média do rebanho seria oferecer
  // para a decisão de venda um número que não é dele.
  t.secao('5. maiores GMD: só quem tem ritmo próprio');
  const lista = await pagina.evaluate(`(function () {
    ${MONTAR}
    const linhas = [...document.querySelectorAll('#home-gmd [data-animal]')].map(e => ({
      id: e.dataset.animal,
      gmd: parseFloat(e.querySelector('.hg-gmd').textContent.replace(',', '.'))
    }));
    const proprio = id => {
      const a = animals.find(x => x.id === id);
      return gmdDoAnimal(a, null).origem === 'proprio';
    };
    return { linhas, todosProprios: linhas.every(l => proprio(l.id)),
      ordenada: linhas.every((l, i) => i === 0 || linhas[i - 1].gmd >= l.gmd) };
  })()`);
  t.conferir('todo animal da lista tem GMD medido na própria balança',
    lista.todosProprios, JSON.stringify(lista.linhas));
  t.conferir('e a lista vem do maior para o menor',
    lista.ordenada, lista.linhas.map(l => l.gmd).join(' · '));

  // ---------- 6. o financeiro do mês bate com os livros ----------
  t.secao('6. o financeiro do mês bate com cada livro');
  const fin = await pagina.evaluate(`(function () {
    ${MONTAR}
    const regime = regimeAtual();
    const mes = todayISO().slice(0, 7);
    const esperado = {};
    LIVROS.forEach(b => {
      if (!arrLivro(b).length) return;
      esperado[(NOME_LIVRO[b] || b).toLowerCase()] = arrLivro(b).reduce((s2, x) => {
        const q = dataDoRegime(x, regime);
        if (!q || q.slice(0, 7) !== mes || !Number.isFinite(x.amount)) return s2;
        return s2 + (x.type === 'entrada' ? x.amount : -x.amount);
      }, 0);
    });
    const naTela = {};
    document.querySelectorAll('#home-fin .hf-linha').forEach(l => {
      const nome = l.children[0].textContent.replace('Saldo ', '').trim();
      naTela[nome] = l.children[1].textContent.trim();
    });
    return { esperado, naTela };
  })()`);
  Object.keys(fin.esperado).forEach(livro => {
    t.conferir(`o saldo de ${livro} é o do livro`,
      fin.naTela[livro] !== undefined
        && Math.abs(numero(fin.naTela[livro]) - fin.esperado[livro]) < 0.02,
      `${fin.naTela[livro]} vs ${fin.esperado[livro].toFixed(2)}`);
  });

  // ---------- 7. a fazenda vazia não mente ----------
  t.secao('7. fazenda sem nada lançado');
  const vazia = await pagina.evaluate(`(function () {
    animals = []; weighings = []; items = []; moves = [];
    bovT = []; avT = []; gerT = []; atividades = []; extraT = {}; recomputarLivros();
    tab = 'home'; render();
    const c = [...document.querySelectorAll('#home-cards .stat-value')].map(x => x.textContent.trim());
    return { cartoes: c, vazio: !document.getElementById('home-vazio').hidden,
      faixa: document.getElementById('home-atencao').hidden,
      erro: document.getElementById('view-home').textContent.length > 0 };
  })()`);
  t.conferir('a tela desenha sem quebrar', vazia.erro, JSON.stringify(vazia.cartoes));
  t.conferir('e convida a pesar, em vez de mostrar uma parede de zeros',
    vazia.vazio && vazia.faixa, JSON.stringify(vazia));

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.slice(0, 3).join(' | '));
  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
