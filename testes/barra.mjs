// A BARRA DE BAIXO, E O QUE ELA NÃO PODE PERDER NO CAMINHO.
//
// A fileira de abas de Bovinos rolava de lado e escondia Financeiro e Custos
// fora da tela, sem pista nenhuma de que existiam — o dono mandou uma foto com
// "MORTALI..." cortado na borda. A barra põe cinco posições fixas no alcance
// do polegar, com PESAGEM no meio, porque é a que se usa de pé no curral.
//
// O risco de uma troca de navegação não é ela ficar feia: é alguma tela
// deixar de ter caminho. Esta bateria cobra que TODAS continuem alcançáveis, e
// que a barra e as abas de topo mexam no MESMO estado — duas navegações com
// dois estados é como elas passam a discordar sobre onde a pessoa está.
import { servir, abrirApp, placar } from './apoio.mjs';

const TELAS = ['rebanho', 'compras', 'vendidas', 'mortes', 'estoque', 'financeiro', 'custos'];

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url, { fuso: 'America/Sao_Paulo' });
  await pagina.setViewportSize({ width: 390, height: 844 });
  const t = placar('Barra de baixo');
  pagina.on('dialog', d => d.accept());

  const MONTAR = `
    animals = []; weighings = [];
    for (let i = 0; i < 8; i++) {
      animals.push({ id: 'a' + i, ident: String(600 + i), cat: 'Novilha' });
      weighings.push({ id: 'w' + i, animalId: 'a' + i, date: '2026-10-19', weight: 200 + i });
    }
    items = []; moves = [];
    bovT = [{ id: 'b1', date: '2026-11-02', type: 'saida', amount: 8038, category: 'Lenha' }];
    avT  = [{ id: 'v1', date: '2026-11-03', type: 'saida', amount: 30679, category: 'Insumos' }];
    gerT = [{ id: 'g1', date: '2026-11-04', type: 'entrada', amount: 500, category: 'Outros' }];
    atividades = [{ id: 'at1', nome: 'Soja' }];
    extraT = { at1: [{ id: 'e1', date: '2026-11-05', type: 'entrada', amount: 12000, category: 'Outros' }] };
    recomputarLivros();
    LS.s('fjs-regime', 'competencia');
    tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; detailItem = null;
    render();
  `;

  // ---------- 1. a barra existe e leva a algum lugar ----------
  t.secao('1. as cinco posições, e nenhuma leva a lugar nenhum');
  const posicoes = await pagina.evaluate(`(function () {
    ${MONTAR}
    return [...document.querySelectorAll('.barra [data-ir]')].map(b => b.dataset.ir);
  })()`);
  // Seis posições, por decisão do dono: o Resumo entrou e nada saiu para
  // "Mais". O custo aceito é o botão redondo não ficar no centro exato — e
  // está escrito aqui para ninguém "consertar" isso achando que foi descuido.
  t.conferir('a barra tem as seis posições, na ordem combinada',
    posicoes.join(',') === 'home,rebanho,financeiro,pesagem,estoque,mais',
    posicoes.join(','));

  const leva = await pagina.evaluate(`(function () {
    ${MONTAR}
    const fora = {};
    ['rebanho', 'estoque'].forEach(d => { irPara(d); fora[d] = tab + '/' + seg; });
    irPara('financeiro'); fora.financeiro = document.getElementById('modal-financeiro').hidden ? 'nada' : 'folha';
    closeAllM();
    irPara('mais'); fora.mais = document.getElementById('modal-mais').hidden ? 'nada' : 'folha';
    closeAllM();
    irPara('pesagem'); fora.pesagem = document.getElementById('weigh-mode').hidden ? 'nada' : 'modo pesagem';
    document.getElementById('weigh-mode').hidden = true;
    return fora;
  })()`);
  t.conferir('Rebanho e Estoque abrem a tela deles',
    leva.rebanho === 'bovinos/rebanho' && leva.estoque === 'bovinos/estoque',
    JSON.stringify(leva));
  t.conferir('Financeiro abre a folha de escolha, e não um livro escolhido por mim',
    leva.financeiro === 'folha', leva.financeiro);
  t.conferir('PESAGEM abre o Modo pesagem direto, sem passo no meio',
    leva.pesagem === 'modo pesagem', leva.pesagem);
  t.conferir('Mais abre a folha', leva.mais === 'folha', leva.mais);

  // ---------- 2. nenhuma tela ficou sem caminho ----------
  //
  // É o risco de verdade de trocar a navegação. As sete telas de Bovinos
  // existiam na fileira que rolava; agora estão repartidas entre a barra e a
  // folha "Mais", e nenhuma pode ter sumido no meio.
  t.secao('2. todas as telas continuam alcançáveis');
  const alcance = await pagina.evaluate(`(function () {
    ${MONTAR}
    const naBarra = [...document.querySelectorAll('.barra [data-ir]')].map(b => b.dataset.ir);
    openM('modal-mais');
    const emMais = [...document.querySelectorAll('#modal-mais [data-mais]')].map(b => b.dataset.mais);
    closeAllM();
    return { naBarra, emMais };
  })()`);
  const alcancaveis = new Set(alcance.naBarra.concat(alcance.emMais));
  TELAS.forEach(tela => {
    t.conferir(`${tela} tem caminho`, alcancaveis.has(tela),
      `barra: ${alcance.naBarra.join(',')} · mais: ${alcance.emMais.join(',')}`);
  });
  t.conferir('e o menu de ajustes e exportações não ficou órfão',
    alcance.emMais.indexOf('menu') >= 0, alcance.emMais.join(','));

  // ---------- 3. a folha do Financeiro mostra todos os livros ----------
  //
  // E a conferência que importa: o consolidado é a SOMA dos livros. Se as duas
  // contas discordarem na mesma folha, uma delas está mentindo e o dono escolhe
  // onde entrar pelo número errado.
  t.secao('3. a folha do Financeiro: todos os livros, e o total fecha');
  const folha = await pagina.evaluate(`(function () {
    ${MONTAR}
    abrirEscolhaFinanceiro();
    const itens = [...document.querySelectorAll('#fin-escolhas [data-fin]')].map(b => ({
      id: b.dataset.fin,
      nome: b.querySelector('.folha-nome').textContent.trim(),
      saldo: b.querySelector('.folha-saldo').textContent.trim(),
      classe: b.querySelector('.folha-saldo').className
    }));
    closeAllM();
    return itens;
  })()`);
  const dinheiro = txt => {
    const neg = txt.indexOf('-') >= 0;
    const v = parseFloat(txt.replace(/[^\d,]/g, '').replace(',', '.'));
    return neg ? -v : v;
  };
  t.conferir('aparece um livro para cada um que existe, mais o consolidado',
    folha.length === 5, folha.map(x => x.nome).join(' · '));
  t.conferir('a atividade criada pelo dono tem linha própria',
    folha.some(x => x.nome === 'Soja'), folha.map(x => x.nome).join(' · '));
  const livros = folha.filter(x => x.id.indexOf('livro:') === 0);
  const total = folha.find(x => x.id === 'fazenda');
  t.conferir('o consolidado é a SOMA dos livros, ao centavo',
    total && Math.abs(livros.reduce((s2, x) => s2 + dinheiro(x.saldo), 0) - dinheiro(total.saldo)) < 0.005,
    `${livros.map(x => x.saldo).join(' + ')} = ${total ? total.saldo : '—'}`);
  // A FOLHA TEM DE DIZER DE QUE PERÍODO SÃO OS QUATRO SALDOS — E SEGUI-LO.
  //
  // Medido no aplicativo rodando: com a aba Fazenda em "Este mês" mostrando
  // R$ 0,00, esta folha declarava R$ -256.280,22 para a mesma "Fazenda
  // inteira". R$ 256 mil entre o número que a folha promete e o que se vê um
  // toque depois, e nenhuma palavra sobre o período em lugar nenhum dela.
  //
  // A propriedade: mudar o período da tela MUDA os números da folha, e a folha
  // escreve qual período usou. Um dos dois sozinho não basta — seguir sem
  // declarar deixa o número sem base, e declarar sem seguir é base errada, que
  // é pior.
  const porPeriodo = await pagina.evaluate(`(function () {
    ${MONTAR}
    const ler = () => {
      abrirEscolhaFinanceiro();
      const base = document.querySelector('#fin-escolhas .folha-base');
      const total = [...document.querySelectorAll('#fin-escolhas [data-fin]')]
        .find(b => b.dataset.fin === 'fazenda');
      const r = { base: base ? base.textContent.trim() : null,
        total: total ? total.querySelector('.folha-saldo').textContent.trim() : null };
      closeAllM();
      return r;
    };
    tab = 'fazenda'; detailAnimal = null; render();
    document.getElementById('fz-period').value = 'all'; render();
    const tudo = ler();
    const saldoTela = () => {
      const v = document.querySelector('#fz-balance .bc-value');
      return v ? v.textContent.trim() : null;
    };
    const telaTudo = saldoTela();
    document.getElementById('fz-period').value = 'this-month'; render();
    const mes = ler();
    const telaMes = saldoTela();
    document.getElementById('fz-period').value = 'all'; render();
    return { tudo, mes, telaTudo, telaMes };
  })()`);
  t.conferir('a folha escreve de que período são os saldos',
    /todo período/.test(porPeriodo.tudo.base || '') && /este mês/.test(porPeriodo.mes.base || ''),
    `tudo: "${porPeriodo.tudo.base}" · mês: "${porPeriodo.mes.base}"`);
  t.conferir('e o consolidado da folha é o mesmo número da tela atrás dela',
    porPeriodo.tudo.total === porPeriodo.telaTudo && porPeriodo.mes.total === porPeriodo.telaMes,
    `tudo: folha ${porPeriodo.tudo.total} vs tela ${porPeriodo.telaTudo}`
    + ` · mês: folha ${porPeriodo.mes.total} vs tela ${porPeriodo.telaMes}`);
  t.conferir('trocar o período da tela move os números da folha',
    porPeriodo.tudo.total !== porPeriodo.mes.total,
    `todo período ${porPeriodo.tudo.total} · este mês ${porPeriodo.mes.total}`);

  // Zero não é lucro. Verde é lucro, vermelho é prejuízo, e um livro parado não
  // é nem um nem outro — a mesma regra do "—" em vez de zero nas outras telas.
  const zerado = folha.find(x => Math.abs(dinheiro(x.saldo)) < 0.005);
  t.conferir('livro parado em zero não é pintado de verde',
    !zerado || zerado.classe.indexOf('pos') < 0,
    zerado ? `${zerado.nome}: ${zerado.saldo} · ${zerado.classe}` : 'nenhum zerado neste cenário');

  // ---------- 4. a barra e as abas mexem no MESMO estado ----------
  t.secao('4. duas navegações, um estado só');
  const estado = await pagina.evaluate(`(function () {
    ${MONTAR}
    const fora = [];
    irPara('estoque');
    fora.push('barra->' + tab + '/' + seg + ' · acesa: ' +
      [...document.querySelectorAll('.barra-item.ativo')].map(b => b.dataset.ir).join(','));
    // agora pela aba de topo, que continua existindo
    document.querySelector('.tab[data-view="aviarios"]').click();
    fora.push('aba->' + tab + ' · acesa: ' +
      [...document.querySelectorAll('.barra-item.ativo')].map(b => b.dataset.ir).join(','));
    return fora;
  })()`);
  t.conferir('a barra acende a posição da tela que está na frente',
    /barra->bovinos\/estoque · acesa: estoque/.test(estado[0]), estado[0]);
  t.conferir('e acompanha quando a troca vem de fora dela',
    /aba->aviarios · acesa: financeiro/.test(estado[1]), estado[1]);

  // ---------- 5. no celular não sobra rolagem lateral ----------
  t.secao('5. no celular a fileira que rolava sai de vista');
  const visiveis = await pagina.evaluate(`(function () {
    ${MONTAR}
    // offsetParent é NULO em elemento position:fixed, mesmo com ele à vista —
    // a barra é fixa, e o conferidor dizia que ela não aparecia. Visível é
    // ocupar espaço na tela, que é o que o retângulo responde.
    const ve = sel => { const e = document.querySelector(sel);
      if (!e) return false;
      const r = e.getBoundingClientRect();
      return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; };
    return { tabs: ve('.tabs'), segs: ve('.seg-wrap'), barra: ve('.barra') };
  })()`);
  t.conferir('as abas de topo e os segmentos ficam escondidos no celular',
    !visiveis.tabs && !visiveis.segs, JSON.stringify(visiveis));
  t.conferir('e a barra aparece', visiveis.barra, JSON.stringify(visiveis));

  await pagina.setViewportSize({ width: 1024, height: 800 });
  const largo = await pagina.evaluate(`(function () {
    ${MONTAR}
    const ve = sel => { const e = document.querySelector(sel);
      if (!e) return false;
      const r = e.getBoundingClientRect();
      return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; };
    return { tabs: ve('.tabs'), segs: ve('.seg-wrap'), barra: ve('.barra') };
  })()`);
  t.conferir('na tela larga voltam as abas e a barra sai',
    largo.tabs && largo.segs && !largo.barra, JSON.stringify(largo));
  await pagina.setViewportSize({ width: 390, height: 844 });

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.slice(0, 3).join(' | '));
  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
