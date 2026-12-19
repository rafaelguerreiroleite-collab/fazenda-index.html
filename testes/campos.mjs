// TODO CAMPO TEM DE DIZER QUE É UM CAMPO, E QUAL DELES ESTÁ EM USO.
//
// Relato do dono, com a foto da tela do curral: "manter o retângulo branco em
// volta, que não parece que saiu da área". Com o fundo preto da identidade
// nova, o brinco e o peso ficaram com borda preta sobre preto — invisíveis —
// e o número aparecia solto, sem nada dizendo onde ele estava caindo.
//
// Ele então perguntou o que mais importa: "analisar se em mais algum campo tem
// esse mesmo defeito". Esta bateria é a resposta, e ela não olha dois campos:
// olha TODOS os do aplicativo, de uma vez, e continua olhando os que ainda
// nem foram escritos.
//
// Duas propriedades, as duas medidas no que o olho vê e não no que o código
// pretendia:
//
//   A CAIXA SE VÊ     a borda contrasta com o que está atrás dela, ou o
//                     preenchimento do campo contrasta com o fundo da tela;
//   O ATIVO SE DECLARA ao receber o foco, alguma coisa muda — borda, fundo,
//                     sombra ou contorno.
//
// Medido na primeira passada: 80 campos, o pior da caixa em 24 (borda clara
// sobre fundo off-white, que é campo normal) e UM sem marca de ativo — a data
// do Modo pesagem. Os dois do curral marcavam ZERO antes do conserto.
import { servir, abrirApp, placar } from './apoio.mjs';

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url, { fuso: 'America/Sao_Paulo' });
  await pagina.setViewportSize({ width: 390, height: 844 });
  const t = placar('Campos: a caixa se vê e o ativo se declara');

const campos = await pagina.evaluate(() => {
    const lum = c => { const v = (c.match(/\d+/g) || [0, 0, 0]).map(Number);
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const dist = (a, b) => Math.abs(lum(a) - lum(b));
    // o fundo real atrás do elemento
    const fundoDe = el => {
      let e = el.parentElement;
      while (e) {
        const c = getComputedStyle(e).backgroundColor;
        if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c;
        e = e.parentElement;
      }
      return 'rgb(255,255,255)';
    };
    // abre tudo o que é modal/overlay para os campos existirem na tela
    document.querySelectorAll('.modal, .setup-overlay, .weigh-overlay').forEach(m => { m.hidden = false; });
    document.querySelectorAll('details').forEach(d => { d.open = true; });
    // Todas as seções e painéis ativos: campo em painel inativo não aceita
    // foco, e medir o foco dele é medir nada.
    document.querySelectorAll('.view, #bov-rebanho, #bov-compras, #bov-vendidas, #bov-mortes, #bov-estoque, #bov-fin, #bov-custos')
      .forEach(e => e.classList.add('active'));

    const fora = [];
    document.querySelectorAll('input, textarea, select').forEach(el => {
      const t = (el.type || '').toLowerCase();
      if (['checkbox', 'radio', 'file', 'hidden', 'button', 'submit'].includes(t)) return;
      const st = getComputedStyle(el);
      if (st.display === 'none') return;
      const fundoCampo = st.backgroundColor;
      const fundoVolta = fundoDe(el);
      const borda = st.borderTopColor;
      const temBorda = parseFloat(st.borderTopWidth) > 0;
      // A CAIXA SE VÊ? ou a borda contrasta com o que há atrás, ou o
      // preenchimento do campo contrasta com o fundo da tela.
      // Sem corte cravado: devolve a MEDIDA de todos e eu ordeno pelos
      // piores. Corte no escuro é como 61 campos normais viraram alarme.
      const forcaBorda = temBorda ? dist(borda, fundoVolta) : 0;
      const forcaFundo = dist(fundoCampo, fundoVolta);
      // E A SEGUNDA METADE DO DEFEITO: com o campo ATIVO, muda alguma coisa?
      // Campo que não se destaca ao receber o que o dedo digita é campo em que
      // a pessoa digita no lugar errado sem perceber.
      el.focus();
      // Se o foco NÃO foi aceito (painel inativo, campo escondido), medir a
      // diferença é medir nada — e foi assim que 31 campos normais viraram
      // alarme na primeira passada.
      const pegouFoco = document.activeElement === el;
      const sf = getComputedStyle(el);
      const mudou = Math.round(Math.max(
        dist(sf.borderTopColor, borda),
        dist(sf.backgroundColor, fundoCampo),
        sf.boxShadow !== st.boxShadow ? 99 : 0,
        sf.outlineStyle !== 'none' && parseFloat(sf.outlineWidth) > 0 ? 99 : 0));
      el.blur();
      fora.push({ id: el.id || '(sem id)', tag: el.tagName.toLowerCase(),
        onde: (el.closest('.modal, .view, .weigh-overlay, .setup-overlay') || {}).id || '?',
        forca: Math.round(Math.max(forcaBorda, forcaFundo)), mudou, pegouFoco,
        borda, fundoCampo, fundoVolta });
    });
    return fora;
  });


  t.secao('todos os campos do aplicativo, de uma vez');
  const semCaixa = campos.filter(x => x.forca < 10);
  t.conferir(`nenhum campo com a caixa invisível — ${campos.length} medidos`,
    semCaixa.length === 0,
    semCaixa.slice(0, 4).map(x => `${x.onde}·${x.id} (${x.forca})`).join(' | '));

  const testaveis = campos.filter(x => x.pegouFoco);
  const mudos = testaveis.filter(x => x.mudou < 10);
  // Campo em painel inativo não aceita foco, e medir o foco dele é medir nada
  // — foi assim que 31 campos normais viraram alarme na primeira versão desta
  // varredura. Só entram na conta os que de fato receberam o foco.
  t.conferir(`todo campo se destaca ao ficar ativo — ${testaveis.length} testáveis`,
    mudos.length === 0,
    mudos.slice(0, 4).map(x => `${x.onde}·${x.id}`).join(' | '));
  t.conferir('a varredura alcançou quase todos os campos',
    testaveis.length >= campos.length - 3, `${testaveis.length} de ${campos.length}`);

  t.conferir('nenhum erro de JavaScript em todo o percurso',
    errosJS.length === 0, errosJS.slice(0, 3).join(' | '));
  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
