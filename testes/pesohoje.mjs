// O PESO DE HOJE E O PESO DA BALANÇA — QUEM MOSTRA QUAL, E QUEM DECLARA.
//
// Defeito medido no aplicativo rodando, antes deste arquivo existir: a conta
// "quanto este animal pesa hoje" morava DENTRO de valorDoRebanho e em lugar
// nenhum mais. Resultado: só o cartão do dinheiro projetava, e todo o resto
// mostrava a balança sem dizer que era a balança.
//
//   · ficha do animal: "Peso atual 240 kg · ~8,0 @" para um animal pesado há
//     40 dias, com a linha da lista que a abriu dizendo "~260 kg hoje".
//     8,0 @ contra 8,67 @ no número que vira dinheiro — 8,3% a menos.
//   · cartões do Rebanho: "Peso médio 240 kg · Média em @ 8,0 @ · Total 80 @"
//     com o cartão do dinheiro, na MESMA tela, contando 2.600 kg e 86,7 @.
//   · relatório do contador: "Arrobas no rebanho 80,0 @ · rendimento 50%" —
//     base declarada que diz o rendimento e não diz a data.
//
// A REGRA, decidida pelo dono: na TELA, o peso de hoje, declarando o GMD usado
// e de quando é a balança. No ARQUIVO DO CONTADOR, o peso medido, com a data
// da pesagem na linha — documento leva fato, não estimativa.
//
// Estas conferências não reimplementam a projeção. Elas cobram propriedades:
// as telas concordam entre si, o relatório não se move, e cada um dos dois diz
// qual dos dois é.
import { servir, abrirApp, placar } from './apoio.mjs';

export default async function () {
  const t = placar('Peso de hoje na tela, peso medido no relatório');
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url, { fuso: 'America/Sao_Paulo' });

  // Dez animais com duas pesagens LIMPAS (mesma condição, 40 dias de intervalo
  // e 0,500 kg/dia medidos), última há 40 dias. Sem jejum misturado: é assim
  // que a fazenda pesa, e é o caso em que a projeção TEM de andar.
  const cenario = await pagina.evaluate(() => {
    const hoje = todayISO();
    const d = n => { const x = new Date(hoje + 'T12:00'); x.setDate(x.getDate() - n);
                     return x.toISOString().slice(0, 10); };
    animals = []; weighings = [];
    for (let i = 1; i <= 10; i++) {
      animals.push({ id: 'a' + i, ident: String(100 + i), cat: 'Novilha' });
      weighings.push({ id: 'w' + i + 'a', animalId: 'a' + i, date: d(80), weight: 220, jejum: false });
      weighings.push({ id: 'w' + i + 'b', animalId: 'a' + i, date: d(40), weight: 240, jejum: false });
    }
    bovT = []; avT = []; gerT = []; items = []; moves = []; rebmov = [];
    settings.yield = 50;
    recomputarLivros();
    tab = 'bovinos'; seg = 'rebanho'; detailAnimal = null;
    document.getElementById('bov-gmd-sim').value = '';
    render();

    const capturadas = [];
    const guardado = window.download;
    window.download = (nome, txt) => capturadas.push(txt);
    exportRelatorio('fazenda');
    window.download = guardado;
    const csvTxt = capturadas[0] || '';
    const linhaDo = alvo => csvTxt.split('\n').find(l => l.indexOf(';' + alvo + ';') >= 0) || '';
    const campos = alvo => linhaDo(alvo).split(';').map(x => x.replace(/^"|"$/g, ''));

    const cartao = rot => {
      const e = [...document.querySelectorAll('#bov-stats .stat-card')]
        .find(x => x.querySelector('.stat-label').textContent === rot);
      return e ? e.querySelector('.stat-value').textContent.trim() : null;
    };
    const linhaEl = document.querySelector('#animal-list [data-animal="a1"]');
    detailAnimal = 'a1'; render();
    const fichaMetric = [...document.querySelectorAll('#animal-header .metric')]
      .find(m => m.querySelector('.lbl').textContent.indexOf('Peso') === 0);
    const ficha = {
      rotulo: fichaMetric ? fichaMetric.querySelector('.lbl').textContent : null,
      peso: fichaMetric ? fichaMetric.querySelector('.val').textContent : null,
      texto: document.getElementById('animal-header').textContent.replace(/\s+/g, ' ')
    };
    detailAnimal = null; render();

    return {
      relPeso: campos('Peso total no rebanho')[5], relPesoDet: campos('Peso total no rebanho')[6],
      relArr: campos('Arrobas no rebanho')[5], relArrDet: campos('Arrobas no rebanho')[6],
      cartaoPeso: cartao('Peso médio'), cartaoTotal: cartao('Total do rebanho'),
      nota: document.getElementById('bov-gmd-nota').textContent,
      linhaPeso: linhaEl ? linhaEl.querySelector('.item-side .value').textContent : null,
      linhaQuando: linhaEl ? linhaEl.querySelector('.item-quando').textContent : null,
      ficha
    };
  });

  const num = v => Number(String(v).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));

  // ---------- 1. as telas falam do MESMO animal ----------
  t.secao('1. a linha da lista e a ficha do animal');
  t.conferir('mostram o mesmo peso',
    Math.abs(num(cenario.linhaPeso) - num(cenario.ficha.peso)) < 0.6,
    `lista ${cenario.linhaPeso} · ficha ${cenario.ficha.peso}`);
  t.conferir('e as duas marcam que é estimativa, não balança',
    /^~/.test(String(cenario.linhaPeso).trim()) && /est\./.test(String(cenario.ficha.rotulo)),
    `lista "${cenario.linhaPeso}" · ficha "${cenario.ficha.rotulo}"`);
  t.conferir('a linha declara o peso medido e a data da balança',
    /240 kg na balança/.test(cenario.linhaQuando) && /\d{2}\/\d{2}\/\d{2}/.test(cenario.linhaQuando),
    cenario.linhaQuando);
  // De quantos dias, com que GMD e de onde veio o GMD. Sem os três, o dono não
  // tem como refazer a conta na calculadora — e número que não se confere não
  // decide venda.
  t.conferir('a ficha declara a balança, os dias e o GMD usado',
    /balança de \d{2}\/\d{2}\/\d{2}/.test(cenario.ficha.texto)
      && /40 dias/.test(cenario.ficha.texto)
      && /GMD 0,500/.test(cenario.ficha.texto)
      && /Na balança: 240 kg/.test(cenario.ficha.texto),
    cenario.ficha.texto.slice(0, 260));
  // A conta na calculadora, com os números arredondados que estão na tela.
  t.conferir('240 kg + 40 dias × 0,500 = o peso que a ficha mostra',
    Math.abs(num(cenario.ficha.peso) - (240 + 40 * 0.5)) < 0.6,
    `${cenario.ficha.peso} vs 260 kg`);

  // ---------- 2. os cartões do Rebanho ----------
  t.secao('2. os cartões do Rebanho');
  t.conferir('o peso médio é o de hoje, e bate com a ficha',
    Math.abs(num(cenario.cartaoPeso) - num(cenario.ficha.peso)) < 0.6,
    `cartão ${cenario.cartaoPeso} · ficha ${cenario.ficha.peso}`);
  t.conferir('o total do rebanho é o peso médio × 10 × rendimento ÷ 15',
    Math.abs(num(cenario.cartaoTotal) - num(cenario.cartaoPeso) * 10 * 0.5 / 15) < 1,
    `${cenario.cartaoTotal} vs ${(num(cenario.cartaoPeso) * 10 * 0.5 / 15).toFixed(1)} @`);
  t.conferir('e a nota declara a balança embaixo deles',
    /estimativa de hoje/.test(cenario.nota) && /Na balança: 2\.400 kg/.test(cenario.nota),
    cenario.nota.slice(0, 240));

  // ---------- 3. o relatório do contador NÃO se move ----------
  //
  // É aqui que mora a regra que o dono escolheu: documento leva o que a
  // balança marcou. Se um dia o relatório passar a projetar junto com a tela,
  // estas três conferências caem — e é exatamente o que elas existem para
  // impedir, porque o número iria para fora da fazenda.
  t.secao('3. o arquivo do contador leva o peso medido');
  t.conferir('o peso total é a soma das balanças, e não a de hoje',
    num(cenario.relPeso) === 2400,
    `${cenario.relPeso} (balança 2.400 kg · hoje 2.600 kg)`);
  t.conferir('as arrobas também',
    Math.abs(num(cenario.relArr) - 80) < 0.1,
    `${cenario.relArr} (balança 80,0 @ · hoje 86,7 @)`);
  t.conferir('e cada linha diz que é medido e de quando',
    /sem projeção/.test(cenario.relPesoDet) && /\d{2}\/\d{2}\/\d{4}/.test(cenario.relPesoDet)
      && /sem projeção/.test(cenario.relArrDet),
    `${cenario.relPesoDet} | ${cenario.relArrDet}`);

  // ---------- 4. os dois lados discordam, e os dois dizem por quê ----------
  //
  // A propriedade que amarra tudo: tela e relatório TÊM de dar números
  // diferentes neste cenário (40 dias a 0,500 kg/dia são 200 kg de rebanho),
  // e nenhum dos dois pode estar calado sobre qual dos dois é.
  t.secao('4. discordam de propósito, e declaram');
  const totalTela = num(cenario.cartaoPeso) * 10;
  t.conferir('a tela está 200 kg à frente do relatório — os 40 dias × 0,500 × 10',
    Math.abs((totalTela - num(cenario.relPeso)) - 200) < 10,
    `tela ${totalTela} kg · relatório ${num(cenario.relPeso)} kg · diferença ${totalTela - num(cenario.relPeso)} kg`);
  t.conferir('nenhum dos dois fica sem base declarada',
    /estimativa de hoje/.test(cenario.nota) && /peso medido/.test(cenario.relPesoDet),
    `tela: ${/estimativa de hoje/.test(cenario.nota)} · relatório: ${/peso medido/.test(cenario.relPesoDet)}`);

  // ---------- 5. animal que saiu do rebanho não projeta ----------
  //
  // Projetar um boi morto é inventar arroba que não existe. A ficha dele
  // continua aberta para consulta, e tem de mostrar o que a balança marcou.
  t.secao('5. vendido e morto param no dia em que saíram');
  const parados = await pagina.evaluate(() => {
    const hoje = todayISO();
    const d = n => { const x = new Date(hoje + 'T12:00'); x.setDate(x.getDate() - n);
                     return x.toISOString().slice(0, 10); };
    animals.push({ id: 'mv', ident: '900', cat: 'Novilha', dead: true, deadDate: d(10), deadCause: 'cobra' });
    animals.push({ id: 'vv', ident: '901', cat: 'Novilha', sold: true, soldDate: d(10), soldWeight: 300 });
    ['mv', 'vv'].forEach(id => {
      weighings.push({ id: 'p' + id + 'a', animalId: id, date: d(80), weight: 220, jejum: false });
      weighings.push({ id: 'p' + id + 'b', animalId: id, date: d(40), weight: 240, jejum: false });
    });
    render();
    const ler = id => {
      detailAnimal = id; render();
      const m = [...document.querySelectorAll('#animal-header .metric')]
        .find(x => x.querySelector('.lbl').textContent.indexOf('Peso') === 0);
      const r = { rotulo: m ? m.querySelector('.lbl').textContent : null,
        peso: m ? m.querySelector('.val').textContent : null };
      detailAnimal = null; render();
      return r;
    };
    return { morto: ler('mv'), vendido: ler('vv'),
      vivo: (() => { const e = pesoHojeDoAnimal(animals[0], gmdMedidoDoRebanho()); return e ? e.peso : null; })() };
  });
  t.conferir('a ficha do morto mostra o peso da balança, sem projetar',
    Math.abs(num(parados.morto.peso) - 240) < 0.6 && !/est\./.test(String(parados.morto.rotulo)),
    `${parados.morto.rotulo} ${parados.morto.peso}`);
  t.conferir('a do vendido também',
    Math.abs(num(parados.vendido.peso) - 240) < 0.6 && !/est\./.test(String(parados.vendido.rotulo)),
    `${parados.vendido.rotulo} ${parados.vendido.peso}`);
  t.conferir('enquanto o animal no rebanho continua projetando',
    Math.abs(parados.vivo - 260) < 0.6, `${parados.vivo} kg`);

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.slice(0, 3).join(' | '));
  const falhas = t.fim(errosJS);
  await navegador.close();
  await s.fechar();
  return falhas;
}
