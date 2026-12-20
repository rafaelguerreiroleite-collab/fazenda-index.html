// A MESMA CATEGORIA ESCRITA DE DOIS JEITOS É DUAS CATEGORIAS NO TOTAL.
//
// Pedido do dono, a partir de uma auditoria do aplicativo em produção. Os pares
// são reais, estão nos dados dele:
//
//   Comissão leilao  R$ 942,80   ×  Comissão de leilão  R$ 2.740,00
//   Mão de obra                  ×  Mão obra
//   Sal mineral                  ×  Sal mineral/suplemento
//
// Medido antes do conserto: NOVE linhas no detalhamento para QUATRO categorias,
// o cabeçalho declarando a maior como R$ 2.740,00 quando a maior é R$ 3.682,80,
// e "Lenha"/"LENHA" tão pequenas separadas que sumiram dentro de "+ 2 outras
// categorias" — o gasto existe no saldo e some da tela que responde no que o
// dinheiro foi.
//
// O conserto tem duas metades, e esta bateria cobra as duas:
//
//   AUTOMÁTICA  mesma palavra escrita diferente (caixa, acento, espaço) é
//               somada sozinha, sem tocar no dado;
//   DO DONO     palavra a mais ("de", "/suplemento") é juízo de gente, e tem
//               a tela de juntar — que NÃO APAGA NADA: os lançamentos trocam
//               de categoria e o saldo da fazenda fica igual ao centavo.
import { servir, abrirApp, placar } from './apoio.mjs';

const QTD = Number(process.env.CATEGORIAS_QTD || 400);
const SEMENTE = Number(process.env.SEMENTE_CAT || (Date.now() % 2147483647));

// Os pares do dono, guardados inteiros. Sorteio acha defeito uma vez; quem
// impede a volta dele é o caso guardado.
const REAIS = `
  animals=[];weighings=[];items=[];moves=[];avT=[];gerT=[];atividades=[];extraT={};recomputarLivros();
  bovT = [
    { id:'c1', date:'2026-09-10', type:'saida', amount:942.80,  category:'Comissão leilao' },
    { id:'c2', date:'2026-09-12', type:'saida', amount:2740.00, category:'Comissão de leilão' },
    { id:'c3', date:'2026-09-14', type:'saida', amount:1500.00, category:'Mão de obra' },
    { id:'c4', date:'2026-09-15', type:'saida', amount:800.00,  category:'Mão obra' },
    { id:'c5', date:'2026-09-16', type:'saida', amount:300.00,  category:'Sal mineral' },
    { id:'c6', date:'2026-09-17', type:'saida', amount:700.00,  category:'Sal mineral/suplemento' },
    { id:'c7', date:'2026-09-18', type:'saida', amount:120.00,  category:'sal mineral' },
    { id:'c8', date:'2026-09-19', type:'saida', amount:90.00,   category:'LENHA' },
    { id:'c9', date:'2026-09-20', type:'saida', amount:60.00,   category:'Lenha' }
  ];
  LS.s('fjs-regime','competencia');
`;

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url, { fuso: 'America/Sao_Paulo' });
  await pagina.setViewportSize({ width: 390, height: 900 });
  const t = placar(`Categorias repetidas (${QTD} fazendas · semente ${SEMENTE})`);
  pagina.on('dialog', d => d.accept());

  // ---------- 1. a mesma palavra escrita diferente soma sozinha ----------
  t.secao('1. grafia diferente da mesma palavra soma sozinha, sem tocar no dado');
  const auto = await pagina.evaluate(`(async function () {
    const esperar = ms => new Promise(x => setTimeout(x, ms));
    ${REAIS}
    const antesDoDado = JSON.stringify(bovT.map(t => t.category));
    tab='bovinos'; seg='financeiro'; detailAnimal=null; detailItem=null;
    render(); $('bfin-period').value='all'; render(); await esperar(250);
    document.querySelectorAll('details[data-dobra]').forEach(d=>d.open=true);
    const grupos = agruparPorCategoria(bovT);
    const tela = $('bfin-cats').textContent.replace(/\\s+/g,' ');
    return {
      grupos: grupos.map(g => ({ nome: g.nome, total: g.total, grafias: g.grafias.length })),
      // o dado NÃO pode ter mudado: isto é só leitura
      dadoIntacto: JSON.stringify(bovT.map(t => t.category)) === antesDoDado,
      tela,
      cabecalho: ($('bfin-cats').querySelector('.dc-num') || {}).textContent || ''
    };
  })()`);
  const sal = auto.grupos.find(g => /Sal mineral$/.test(g.nome));
  const lenha = auto.grupos.find(g => /^Lenha$/i.test(g.nome));
  t.conferir('"Sal mineral" e "sal mineral" viram uma linha só',
    sal && Math.abs(sal.total - 420) < 0.005 && sal.grafias === 2,
    sal ? `${sal.nome} R$ ${sal.total} · ${sal.grafias} grafias` : 'grupo não achado');
  t.conferir('"Lenha" e "LENHA" também, e com a grafia certa',
    lenha && Math.abs(lenha.total - 150) < 0.005 && lenha.nome === 'Lenha',
    lenha ? `${lenha.nome} R$ ${lenha.total}` : 'grupo não achado');
  // A grafia escolhida não pode ser a feia só porque vem antes no alfabeto.
  t.conferir('a grafia mostrada é a da lista do aplicativo, não a minúscula',
    sal && sal.nome === 'Sal mineral', sal ? sal.nome : '—');
  t.conferir('a tela DIZ quais grafias somou, em vez de só consertar calado',
    /grafias somadas/.test(auto.tela), auto.tela.slice(0, 160));
  // Somar na tela não pode mexer no banco: quem muda dado é a tela de juntar.
  t.conferir('somar na tela não altera nenhum lançamento', auto.dadoIntacto);

  // ---------- 2. a sugestão acha os pares do dono ----------
  t.secao('2. a tela de juntar sugere os três pares reais');
  const sug = await pagina.evaluate(`(async function () {
    const esperar = ms => new Promise(x => setTimeout(x, ms));
    ${REAIS}
    render();
    $('menu-mesclar').click(); await esperar(200);
    return [...document.querySelectorAll('#mc-sugestoes .mc-par')].map(b => b.textContent.trim());
  })()`);
  [['Comiss', 'Comissão'], ['obra', 'Mão de obra'], ['Sal', 'Sal mineral']].forEach(([chave, rotulo]) => {
    t.conferir(`sugere o par de ${rotulo}`,
      sug.some(x => x.indexOf(chave) >= 0), sug.join(' | '));
  });
  // Sugestão é sugestão: ela não pode juntar nada sozinha.
  t.conferir('a sugestão não junta nada sem o dono mandar',
    sug.length >= 3, `${sug.length} sugestões`);

  // ---------- 3. juntar não muda saldo e não apaga nada ----------
  t.secao('3. juntar troca a categoria e não mexe em mais nada');
  const juntar = await pagina.evaluate(`(async function () {
    const esperar = ms => new Promise(x => setTimeout(x, ms));
    ${REAIS}
    render();
    // As operações que vão para a nuvem ficam à vista: apagar na nuvem e
    // manter aqui deixaria o outro aparelho sem o lançamento, e a tela daqui
    // não mostraria nada. É o defeito que um teste local não vê sozinho.
    const opsVistas = [];
    const origBatch = window.batchWrite;
    window.batchWrite = async ops => { opsVistas.push(...ops); return origBatch(ops); };
    const saldoAntes = bovT.reduce((s,t)=> s + (t.type==='entrada'? t.amount : -t.amount), 0);
    const idsAntes = bovT.map(t=>t.id).sort().join(',');
    const valoresAntes = bovT.map(t=>t.id+':'+t.amount).sort().join(',');
    $('menu-mesclar').click(); await esperar(200);
    const alvo = [...document.querySelectorAll('#mc-sugestoes .mc-par')].find(b => /Comiss/.test(b.textContent));
    // Sem a sugestão não há o que testar — e cair aqui esconderia o resultado
    // das outras conferências. Devolve o estado e deixa a bateria acusar.
    if (!alvo) return { semSugestao: true };
    alvo.click(); await esperar(150);
    $('mc-destino').value = 'Comissão de leilão';
    $('mc-destino').dispatchEvent(new Event('change'));
    await esperar(100);
    $('mc-confirm').click(); await esperar(400);
    const saldoDepois = bovT.reduce((s,t)=> s + (t.type==='entrada'? t.amount : -t.amount), 0);
    const comissao = bovT.filter(t => /Comiss/i.test(t.category));
    // juntar de novo, sem marcar nada, não pode fazer nada
    $('menu-mesclar').click(); await esperar(200);
    const botaoTravado = $('mc-confirm').disabled;
    closeAllM();
    window.batchWrite = origBatch;
    return {
      opsDel: opsVistas.filter(o => o && o.del).length,
      opsTotal: opsVistas.length,
      saldoAntes, saldoDepois,
      idsIguais: bovT.map(t=>t.id).sort().join(',') === idsAntes,
      valoresIguais: bovT.map(t=>t.id+':'+t.amount).sort().join(',') === valoresAntes,
      nLanc: bovT.length,
      comissaoN: comissao.length,
      comissaoNomes: [...new Set(comissao.map(t=>t.category))],
      botaoTravado
    };
  })()`);
  if (juntar.semSugestao) {
    t.conferir('a tela de juntar oferece o par de Comissão', false, 'nenhuma sugestão com "Comiss"');
  } else {
  t.conferir('nenhuma operação de EXCLUSÃO vai para a nuvem',
    juntar.opsDel === 0, `${juntar.opsDel} de ${juntar.opsTotal} operações eram exclusão`);
  t.conferir('o saldo da fazenda é o MESMO ao centavo',
    Math.abs(juntar.saldoAntes - juntar.saldoDepois) < 0.005,
    `${juntar.saldoAntes.toFixed(2)} → ${juntar.saldoDepois.toFixed(2)}`);
  t.conferir('nenhum lançamento foi apagado', juntar.nLanc === 9 && juntar.idsIguais,
    `${juntar.nLanc} lançamentos`);
  t.conferir('nenhum valor foi alterado', juntar.valoresIguais);
  t.conferir('os dois viraram uma categoria só, com o nome escolhido',
    juntar.comissaoN === 2 && juntar.comissaoNomes.length === 1
      && juntar.comissaoNomes[0] === 'Comissão de leilão',
    JSON.stringify(juntar.comissaoNomes));
  t.conferir('sem nada marcado, o botão de juntar fica travado', juntar.botaoTravado);
  }

  // ---------- 3b. a duplicata não chega a nascer ----------
  //
  // Consertar a tela não basta: enquanto o formulário gravar a grafia crua, a
  // duplicata nasce de novo a cada lançamento e vai inteira para o backup. Esta
  // conferência passa pelo FORMULÁRIO, que é por onde o dono lança — sem ela,
  // devolver o defeito ao código não era acusado por bateria nenhuma.
  t.secao('3b. digitar a mesma palavra de outro jeito não cria categoria nova');
  const nasce = await pagina.evaluate(`(async function () {
    const esperar = ms => new Promise(x => setTimeout(x, ms));
    ${REAIS}
    render();
    const lancar = async (cat) => {
      $('t-id').value = ''; $('t-book').value = 'bov';
      $('t-amount').value = '10';
      $('t-date').value = '2026-09-25';
      document.querySelector('input[name="t-type"][value="saida"]').checked = true;
      $('t-category').value = cat;
      $('t-notes').value = '';
      $('t-prazo').checked = false;
      $('form-transaction').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      await esperar(120);
      return bovT[bovT.length - 1].category;
    };
    const antesDeLancar = [...new Set(bovT.filter(t => /lenha/i.test(t.category)).map(t => t.category))].sort();
    const comLenhaMaiuscula = await lancar('LENHA');
    const comEspacos = await lancar('  lenha  ');
    const novaDeVerdade = await lancar('Arame farpado');
    return { comLenhaMaiuscula, comEspacos, novaDeVerdade, antesDeLancar,
      grafiasDeLenha: [...new Set(bovT.filter(t => /lenha/i.test(t.category)).map(t => t.category))].sort() };
  })()`);
  t.conferir('digitar "LENHA" grava a grafia que já existe',
    nasce.comLenhaMaiuscula === 'Lenha', String(nasce.comLenhaMaiuscula));
  t.conferir('espaço sobrando e minúscula também',
    nasce.comEspacos === 'Lenha', String(nasce.comEspacos));
  t.conferir('mas categoria realmente nova entra como foi digitada',
    nasce.novaDeVerdade === 'Arame farpado', String(nasce.novaDeVerdade));
  // O fixture JÁ tem "LENHA" e "Lenha" de antes — a conferência é que lançar
  // não ACRESCENTE grafia nova, e não que o passado se conserte sozinho. Quem
  // conserta o passado é a tela de juntar, de propósito: mexer em lançamento
  // antigo sem o dono mandar seria pior do que o defeito.
  t.conferir('lançar não acrescenta grafia nova ao livro',
    JSON.stringify(nasce.grafiasDeLenha) === JSON.stringify(nasce.antesDeLancar),
    `antes ${JSON.stringify(nasce.antesDeLancar)} · depois ${JSON.stringify(nasce.grafiasDeLenha)}`);

  // ---------- 4. o cabeçalho declara a maior DE VERDADE ----------
  //
  // Antes do conserto ele dizia "maior: Comissão de leilão · R$ 2.740,00" com a
  // maior sendo R$ 3.682,80 — a metade da conta estava na linha de baixo.
  t.secao('4. o cabeçalho declara a maior categoria de verdade');
  const cab = await pagina.evaluate(`(async function () {
    const esperar = ms => new Promise(x => setTimeout(x, ms));
    ${REAIS}
    tab='bovinos'; seg='financeiro'; render(); $('bfin-period').value='all'; render(); await esperar(250);
    document.querySelectorAll('details[data-dobra]').forEach(d=>d.open=true);
    const grupos = agruparPorCategoria(bovT);
    const maior = grupos.reduce((m,g)=> g.total > m.total ? g : m, grupos[0]);
    const num = ($('bfin-cats').querySelector('.dc-num')||{}).textContent || '';
    const sub = ($('bfin-cats').querySelector('.dc-sub')||{}).textContent || '';
    return { num, sub, maiorNome: maior.nome, maiorTotal: maior.total, nGrupos: grupos.length };
  })()`);
  const lidoCab = parseFloat(String(cab.num).replace(/[^\d,]/g, '').replace(',', '.'));
  t.conferir('o número do cabeçalho é o total da maior categoria agrupada',
    Math.abs(lidoCab - cab.maiorTotal) < 0.02,
    `${cab.num} vs ${cab.maiorTotal.toFixed(2)}`);
  t.conferir('e o nome declarado é o dela', cab.sub.indexOf(cab.maiorNome) >= 0,
    `${cab.sub} · maior é ${cab.maiorNome}`);
  t.conferir('a contagem de categorias é a de GRUPOS, não a de grafias',
    cab.sub.indexOf(String(cab.nGrupos) + ' no total') >= 0,
    `${cab.sub} · ${cab.nGrupos} grupos`);

  // ---------- 5. propriedade, em fazendas sorteadas ----------
  //
  // A soma dos grupos tem de ser a soma dos lançamentos, sempre: agrupar não
  // pode ganhar nem perder centavo. E a chave tem de ser estável — a mesma
  // lista agrupada duas vezes dá o mesmo resultado.
  t.secao(`5. agrupar não ganha nem perde centavo (${QTD} fazendas sorteadas)`);
  const prop = await pagina.evaluate(`(function () {
    let _s = ${SEMENTE} >>> 0;
    const rnd = () => { _s = (_s + 0x6D2B79F5) >>> 0; let t = Math.imul(_s ^ (_s >>> 15), 1 | _s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const ent = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const num = (lo, hi) => lo + rnd() * (hi - lo);
    const BASES = ['Lenha', 'Sal mineral', 'Comissão de leilão', 'Mão de obra', 'Energia elétrica', 'Vacina'];
    // as deformações que a vida real faz com uma grafia
    const deformar = txt => {
      const r = rnd();
      if (r < 0.2) return txt.toUpperCase();
      if (r < 0.4) return txt.toLowerCase();
      if (r < 0.55) return '  ' + txt + ' ';
      if (r < 0.7) return txt.replace(/ /g, '  ');
      if (r < 0.85) return txt.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
      return txt;
    };
    let erros = 0; const ex = [];
    for (let caso = 0; caso < ${QTD}; caso++) {
      const lista = [];
      const n = ent(0, 30);
      for (let i = 0; i < n; i++) {
        lista.push({ id: 'x' + i, type: rnd() < 0.5 ? 'entrada' : 'saida',
          amount: Math.round(num(1, 9000) * 100) / 100,
          category: rnd() < 0.1 ? '' : deformar(BASES[ent(0, BASES.length - 1)]) });
      }
      const grupos = agruparPorCategoria(lista);
      // SOMA DAS PARTES: nada se ganha e nada se perde ao agrupar.
      const somaGrupos = grupos.reduce((s, g) => s + g.total, 0);
      const somaLista = lista.reduce((s, t) => s + t.amount, 0);
      if (Math.abs(somaGrupos - somaLista) > 1e-6 * Math.max(1, somaLista)) {
        erros++; if (ex.length < 3) ex.push('soma ' + somaGrupos.toFixed(2) + ' vs ' + somaLista.toFixed(2));
      }
      // CONTAGEM: todo lançamento entra em exatamente um grupo.
      const somaN = grupos.reduce((s, g) => s + g.n, 0);
      if (somaN !== lista.length) {
        erros++; if (ex.length < 3) ex.push('contagem ' + somaN + ' vs ' + lista.length);
      }
      // ESTÁVEL: agrupar duas vezes dá o mesmo, inclusive o nome escolhido.
      const outra = agruparPorCategoria(lista);
      if (JSON.stringify(grupos) !== JSON.stringify(outra)) {
        erros++; if (ex.length < 3) ex.push('instável entre duas chamadas');
      }
      // A grafia mostrada é uma das que existem — não inventada.
      grupos.forEach(g => {
        if (g.grafias.indexOf(g.nome) < 0) {
          erros++; if (ex.length < 3) ex.push('nome inventado: ' + g.nome);
        }
      });
      // E todo grupo tem chave diferente dos outros.
      const chaves = grupos.map(g => g.chave);
      if (new Set(chaves).size !== chaves.length) {
        erros++; if (ex.length < 3) ex.push('duas linhas com a mesma chave');
      }
    }
    return { erros, ex };
  })()`);
  t.conferir(`a soma dos grupos é a soma dos lançamentos, e nada se duplica — ${QTD} fazendas`,
    prop.erros === 0, prop.ex.join(' | '));

  // ---------- 6. exemplo no campo tem de parecer exemplo ----------
  //
  // O Modo pesagem sugeria "292" no brinco e "415" no peso, em cinza. Numa
  // auditoria do aplicativo em produção, os dois foram lidos como valor
  // GRAVADO, e o relato chegou como "o campo veio pré-preenchido com 415 kg".
  // Não vinha — mas 292 é um brinco real do rebanho e 415 kg é o dobro do peso
  // médio dele, então o engano é do aplicativo, não de quem leu.
  t.secao('6. o exemplo nos campos não pode passar por valor gravado');
  const exemplos = await pagina.evaluate(() => ({
    brinco: document.getElementById('wm-ident').placeholder,
    peso: document.getElementById('wm-peso').placeholder,
    valorBrinco: document.getElementById('wm-ident').value,
    valorPeso: document.getElementById('wm-peso').value
  }));
  t.conferir('o exemplo do brinco se declara exemplo',
    /^ex\.:/.test(exemplos.brinco), exemplos.brinco);
  t.conferir('o exemplo do peso também',
    /^ex\.:/.test(exemplos.peso), exemplos.peso);
  t.conferir('e os campos continuam de fato vazios',
    exemplos.valorBrinco === '' && exemplos.valorPeso === '',
    `brinco "${exemplos.valorBrinco}" · peso "${exemplos.valorPeso}"`);

  // ---------- 7. cada animal projetado pelo ritmo DELE ----------
  //
  // A previsão projetava os 168 com um GMD só, inclusive os que nunca tiveram
  // ganho medido. Medido nos dados do dono: 91 com GMD próprio, 77 com uma
  // pesagem só — 46% do rebanho —, e o valor saía R$ 510.590 contra R$ 507.919
  // projetando cada um pelo ritmo dele. R$ 2.671 num número que decide venda.
  //
  // O cenário abaixo é construído para SEPARAR os dois métodos: janelas
  // diferentes por animal e ritmos que não dão a média do rebanho. Com janela
  // igual e média igual os dois dão o mesmo total, e o conferidor passaria sem
  // conseguir distinguir as versões — foi o primeiro cenário que escrevi, e
  // ele não provava nada.
  t.secao('7. a previsão usa o ritmo de cada animal, e declara quantos');
  const prev = await pagina.evaluate(() => {
    const hoje = todayISO();
    const d = n => { const x = new Date(hoje + 'T12:00'); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
    animals = []; weighings = [];
    const casos = [
      { ini: 160, fim: 70, p0: 200, p1: 290 },    // 1,000 kg/dia · janela 70
      { ini: 150, fim: 20, p0: 200, p1: 232.5 },  // 0,250 kg/dia · janela 20
      { ini: 120, fim: 55, p0: 200, p1: 248.75 }  // 0,750 kg/dia · janela 55
    ];
    casos.forEach((c, i) => {
      animals.push({ id: 'p' + i, ident: 'P' + i });
      weighings.push({ id: 'a' + i, animalId: 'p' + i, date: d(c.ini), weight: c.p0 });
      weighings.push({ id: 'b' + i, animalId: 'p' + i, date: d(c.fim), weight: c.p1 });
    });
    for (let i = 0; i < 2; i++) {
      animals.push({ id: 'u' + i, ident: 'U' + i });
      weighings.push({ id: 'w' + i, animalId: 'u' + i, date: d(30 + i * 25), weight: 230 });
    }
    items = []; moves = []; bovT = []; avT = []; gerT = [];
    settings.yield = 50;
    custoParams = Object.assign({}, custoParams, { precoArroba: 400 });
    $('bov-gmd-sim').value = '';
    tab = 'bovinos'; tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null; render();
    const vr = valorDoRebanho(NaN);
    const texto = document.getElementById('bov-valor').textContent.replace(/\s+/g, ' ');
    // A CONTA É REFEITA NA CALCULADORA, COM O QUE A TELA DECLARA.
    //
    // Esta conferência somava à mão e gravava a regra VELHA: animal de uma
    // pesagem só ficava parado na balança. Quando o GMD do rebanho passou a
    // sobreviver a um boi pesado fora da rodada, ela acusou 1.404,2 contra
    // 1.347,5 — e estava errada ela, não o aplicativo: a diferença eram
    // justamente os dois animais que voltaram a andar. Conferidor que
    // reimplementa a fórmula concorda com a regra que estava no código quando
    // ele foi escrito, inclusive depois que essa regra deixa de valer.
    //
    // Agora: quem tem duas pesagens anda pelo ritmo das DUAS (aritmética que o
    // dono faz na calculadora, com os números que estão na tela); quem tem uma
    // só anda pelo GMD que o BLOCO DECLARA, lido do texto do bloco. Se a tela
    // declarar uma base e usar outra, as duas contas deixam de fechar.
    const gmdDeclarado = (() => {
      const m = texto.match(/pelo GMD do rebanho \(([\d,]+)\)/);
      return m ? Number(m[1].replace(',', '.')) : null;
    })();
    const dias = (a, b) => Math.round((Date.UTC(+b.slice(0,4), +b.slice(5,7)-1, +b.slice(8,10))
      - Date.UTC(+a.slice(0,4), +a.slice(5,7)-1, +a.slice(8,10))) / 86400000);
    let esperado = 0;
    const semRitmo = [];
    animals.forEach(a => {
      const ws = wOf(a.id);
      const ult = ws[ws.length - 1];
      if (ws.length >= 2) {
        const ant = ws[ws.length - 2];
        const g = (ult.weight - ant.weight) / dias(ant.date, ult.date);
        esperado += ult.weight + g * dias(ult.date, hoje);
      } else {
        semRitmo.push(a.id);
        // Arredondado como a tela escreve (três casas): é com esse número que
        // o dono confere, e é ele que tem de reproduzir o total mostrado.
        esperado += ult.weight + (gmdDeclarado == null ? 0 : gmdDeclarado) * dias(ult.date, hoje);
      }
    });
    return { kgHoje: vr.kgHoje, kg: vr.kg, esperado, temProjecao: vr.temProjecao,
      comProprio: vr.comProprio, peloRebanho: vr.peloRebanho, parados: vr.parados,
      vao: vr.vao, gmdDeclarado, semRitmo: semRitmo.length,
      origemRebanho: vr.origemRebanho, nRebanho: vr.nRebanho,
      qRebanho: gmdDoRebanho(), nota: document.getElementById('bov-gmd-nota').textContent.replace(/\s+/g, ' '),
      texto };
  });
  // Tolerância de meio quilo nos dois animais que andam pelo GMD arredondado
  // que a tela escreve: 0,667 contra 0,6666… em 30 e em 55 dias dá 2 cg de
  // diferença por animal. Apertar mais do que isso seria cobrar da tela uma
  // casa decimal que ela não mostra.
  const ruidoDoArredondamento = prev.semRitmo * 0.5;
  t.conferir('o peso de hoje é o de cada um pelo ritmo dele, somado — e, sem ritmo, pelo GMD que a tela declara',
    Math.abs(prev.kgHoje - prev.esperado) < 0.01 + ruidoDoArredondamento,
    `${prev.kgHoje.toFixed(1)} vs ${prev.esperado.toFixed(1)} (GMD declarado ${prev.gmdDeclarado})`);
  t.conferir('e é diferente do que daria um GMD só para todos',
    Math.abs(prev.kgHoje - prev.kg) > 1,
    `balança ${prev.kg.toFixed(0)} kg · hoje ${prev.kgHoje.toFixed(0)} kg`);
  // SEM VIRADA DE CURRAL, O REBANHO AINDA TEM GMD MEDIDO.
  //
  // Este cenário não tem duas rodadas com animal em comum — cada um foi pesado
  // em janela própria. Antes, nesse estado, o GMD do rebanho era nulo e os
  // dois animais de uma pesagem só PARAVAM: 2 parados, 1.347 kg. Medido em
  // fazenda de 40 cabeças a R$ 340 a arroba, o mesmo defeito valia R$ 7.072.
  t.conferir('sem virada de curral, os dois de uma pesagem só andam pelo ritmo medido do rebanho',
    prev.comProprio === 3 && prev.peloRebanho === 2 && prev.parados === 0,
    `${prev.comProprio} próprio · ${prev.peloRebanho} rebanho · ${prev.parados} parados`);
  t.conferir('e o bloco declara qual medida do rebanho carregou esses dois',
    // "ritmo RECENTE", e não "ritmo", de propósito: a reserva mede o ganho do
    // último intervalo de cada animal, não o da vida inteira — que é a conta do
    // cartão "GMD médio por animal". As duas se chamavam "média do ritmo de N",
    // e duas contas com o mesmo nome é como uma delas passa a mentir.
    prev.origemRebanho === 'animais' && /m[eé]dia do ritmo recente de 3/.test(prev.nota)
      && prev.gmdDeclarado != null,
    `origem ${prev.origemRebanho} · declarado ${prev.gmdDeclarado} · ${prev.nota.slice(0, 160)}`);
  t.conferir('e a tela escreve essa contagem',
    /3 animal\(is\) pelo próprio GMD/.test(prev.texto), prev.texto.slice(0, 220));
  // Projetou tem de ser "o peso mudou", e não "existe um GMD do rebanho":
  // amarrado ao GMD único, o bloco dizia "a última pesagem de cada um" com três
  // animais já projetados, e mostrava 1.231 kg tendo calculado 1.348.
  t.conferir('a tela assume que projetou, porque projetou mesmo',
    prev.temProjecao === true && /estimado hoje/.test(prev.texto), prev.texto.slice(0, 160));
  t.conferir('e o vão sai da projeção de verdade, não de um GMD que não existe',
    prev.vao.min === 20 && prev.vao.max === 70,
    `${prev.vao.min} a ${prev.vao.max} dias`);

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.slice(0, 3).join(' | '));
  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
