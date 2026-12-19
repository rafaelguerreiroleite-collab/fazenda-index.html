// Varredura por propriedades: em vez de repetir o mesmo caso, sorteia milhares
// de entradas diferentes para cada função e confere regras que TÊM de valer
// sempre. Um caso escrito à mão acha o erro que eu imaginei; o sorteio acha o
// que eu não imaginei — que é justamente o que derruba a conta no dia do uso.
import { servir, abrirApp, placar } from './apoio.mjs';

const N = Number(process.env.VARREDURA || 4000);
// Semente diferente a cada corrida: repetir a MESMA sequência mais vezes
// explora sempre o mesmo terreno. A semente é impressa, então qualquer falha
// se reproduz com SEMENTE=<n> node testes/varredura-solo.mjs
const SEMENTE = Number(process.env.SEMENTE || (Date.now() % 2147483647));

export default async function () {
  const s = await servir();
  const { navegador, pagina, errosJS } = await abrirApp(s.url);
  const t = placar(`Varredura por propriedades (${N.toLocaleString('pt-BR')} sorteios por regra · semente ${SEMENTE})`);

  const r = await pagina.evaluate(({ n, semente }) => {
    // Sorteio com semente: quando uma regra quebra, o caso é reproduzível.
    let seed = semente;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const ent = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const dec = (a, b, c = 2) => Number((a + rnd() * (b - a)).toFixed(c));
    const dataAleatoria = () => {
      const d = new Date(2020, 0, 1 + ent(0, 3000));
      const p = x => String(x).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    };
    // Texto que o usuário pode digitar e que, mal tratado, quebra um arquivo
    // exportado — ou pior, inventa estrutura dentro dele. Cada um destes já
    // derrubou algum gerador na vida real.
    const HOSTIS = [
      'Lote 3',
      'com ; ponto e vírgula',
      'com , vírgula',
      'com "aspas" no meio',
      'barra \\ invertida',
      'duas\nlinhas',
      'linha\r\ncom retorno',
      'END:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:falso',
      '=HYPERLINK("http://x")',
      'acentuação çãõé para forçar a dobra em octetos e não em letras, com texto bem comprido para passar de setenta e cinco',
      '',
      '\t tabulação'
    ];
    const falhas = {};
    const regra = (nome, ok, caso) => {
      if (!ok && !falhas[nome]) falhas[nome] = caso;
      if (!falhas[nome]) falhas[nome] = null;
    };

    for (let i = 0; i < n; i++) {
      // --- número digitado: escrever e reler tem de devolver o mesmo número ---
      const x = dec(-99999, 99999, ent(0, 3));
      regra('número digitado volta igual ao gravado',
        Math.abs(parseNum(numParaCampo(x)) - x) < 1e-9, `${x} → ${numParaCampo(x)} → ${parseNum(numParaCampo(x))}`);

      // --- contagem de dias ---
      const d1 = dataAleatoria(), d2 = dataAleatoria();
      const ida = daysBetween(d1, d2), volta = daysBetween(d2, d1);
      regra('dias de A para B é o oposto de B para A', ida === -volta, `${d1}→${d2}: ${ida} vs ${volta}`);
      regra('dias é sempre inteiro', Number.isInteger(ida), `${d1}→${d2}: ${ida}`);
      regra('mesmo dia dá zero', daysBetween(d1, d1) === 0, d1);

      // --- GMD ---
      const p1 = dec(20, 900, 1), p2 = dec(20, 900, 1);
      const a1 = { date: d1, weight: p1 }, a2 = { date: d2, weight: p2 };
      const g = gmdBetween(a1, a2);
      if (Number.isFinite(g) && ida > 0) {
        regra('GMD tem o sinal do ganho', (p2 > p1) === (g > 0) || p2 === p1, `${p1}→${p2} em ${ida}d = ${g}`);
        regra('GMD × dias devolve o ganho', Math.abs(g * ida - (p2 - p1)) < 1e-6, `${g}×${ida} vs ${p2 - p1}`);
      }
      regra('sem intervalo não inventa GMD', !(daysBetween(d1, d1) === 0 && gmdBetween(a1, { date: d1, weight: p2 }) !== null), d1);

      // --- arrobas ---
      const kg = dec(20, 900, 1), rend = ent(40, 65);
      const arr = arrobasDe(kg, rend);
      regra('arroba cresce com o peso', arrobasDe(kg + 1, rend) > arr, `${kg}kg ${rend}%`);
      regra('arroba é o peso de carcaça dividido por 15',
        Math.abs(arr * 15 - kg * rend / 100) < 1e-9, `${kg}kg ${rend}% = ${arr}@`);
      regra('dobrar o peso dobra a arroba',
        Math.abs(arrobasDe(kg * 2, rend) - arr * 2) < 1e-9, `${kg}kg`);

      // --- estoque ---
      const iid = 'v' + i;
      const nEnt = ent(0, 5), nSai = ent(0, 5);
      const mv = [];
      let somaEnt = 0, somaSai = 0, custoTotal = 0, qtdComCusto = 0;
      let menorCusto = Infinity, maiorCusto = -Infinity;
      for (let k = 0; k < nEnt; k++) {
        const q = dec(0.1, 500, 2), c = rnd() < 0.25 ? 0 : dec(0.01, 200, 2);
        mv.push({ id: `e${i}_${k}`, itemId: iid, type: 'entrada', date: dataAleatoria(), qty: q, unitCost: c });
        somaEnt += q;
        if (c > 0) { custoTotal += q * c; qtdComCusto += q; menorCusto = Math.min(menorCusto, c); maiorCusto = Math.max(maiorCusto, c); }
      }
      for (let k = 0; k < nSai; k++) {
        const q = dec(0.1, 200, 2);
        mv.push({ id: `s${i}_${k}`, itemId: iid, type: 'saida', date: dataAleatoria(), qty: q });
        somaSai += q;
      }
      moves = mv;
      regra('saldo do estoque = entradas − saídas',
        Math.abs(qtyOf(iid) - (somaEnt - somaSai)) < 1e-6, `${qtyOf(iid)} vs ${somaEnt - somaSai}`);
      const med = avgCostOf(iid);
      if (qtdComCusto > 0) {
        // O custo médio passou a ser MÓVEL — o custo do que está em estoque, e
        // não a média de tudo o que já se comprou na vida. Esta regra cobrava a
        // conta antiga porque foi escrita lendo o código; a propriedade que
        // vale para as duas, e que não depende de implementação nenhuma, é a de
        // baixo: média ponderada de preços fica SEMPRE entre o menor e o maior
        // preço pago. Foi ela que pegou o defeito do conserto, antes de ele sair
        // daqui — a média estava subindo acima do preço mais caro quando o
        // saldo tinha ficado negativo no meio do caminho.
        regra('custo médio fica entre o mais barato e o mais caro',
          med >= menorCusto - 1e-9 && med <= maiorCusto + 1e-9, `${med} fora de [${menorCusto}, ${maiorCusto}]`);
      } else {
        regra('sem compra com preço não há custo médio', med === null, String(med));
      }

      // --- brinco ---
      const base = String(ent(1, 9999));
      const sujo = '  ' + base + ' ';
      regra('espaço em volta do brinco não muda o brinco', chaveBrinco(sujo) === chaveBrinco(base), `"${sujo}"`);

      // --- CSV: o que sai tem de poder voltar ---
      const txt = ['', 'a', 'x;y', 'com "aspas"', 'linha1\nlinha2', base][ent(0, 5)];
      const saida = csv(txt);
      const precisaAspas = /[";]/.test(txt);
      regra('CSV protege o que quebraria a planilha', !precisaAspas || (saida.startsWith('"') && saida.endsWith('"')), `"${txt}" → ${saida}`);
      regra('CSV dobra as aspas de dentro',
        !txt.includes('"') || saida.slice(1, -1).includes('""'), `"${txt}" → ${saida}`);
      // Nenhum campo pode carregar quebra de linha: ela parte o registro em
      // duas linhas do arquivo e "uma linha por lançamento" deixa de valer.
      regra('CSV nunca deixa quebra de linha dentro de um campo',
        !/[\r\n]/.test(saida), `"${txt}" → ${saida}`);
      // Round-trip: desfazendo as aspas, tem de voltar exatamente o texto
      // digitado (só com a quebra de linha virada ponto). É a única forma de
      // garantir que o escape não come nem inventa caractere.
      const devolvido = saida.startsWith('"') ? saida.slice(1, -1).replace(/""/g, '"') : saida;
      regra('CSV devolve exatamente o texto digitado',
        devolvido === txt.replace(/\s*[\r\n]+\s*/g, ' · '), `"${txt}" → ${saida}`);

      // --- rebanho: as três listas somam o total, sempre ---
      const nA = ent(0, 12);
      animals = Array.from({ length: nA }, (_, k) => {
        const dado = rnd();
        const a = { id: `a${i}_${k}`, ident: String(ent(1, 999)) };
        if (dado < 0.2) a.sold = true;
        else if (dado < 0.4) { a.dead = true; a.deadDate = dataAleatoria(); }
        return a;
      });
      weighings = [];
      animals.forEach((a, k) => { if (rnd() < 0.7) weighings.push({ id: `w${i}_${k}`, animalId: a.id, date: dataAleatoria(), weight: dec(20, 900, 1) }); });
      const vivos = animals.filter(noRebanho).length;
      const vend = animals.filter(a => a.sold && !a.dead).length;
      const mortos = animals.filter(a => a.dead).length;
      regra('rebanho + vendidos + mortos = total de animais',
        vivos + vend + mortos === animals.length, `${vivos}+${vend}+${mortos} vs ${animals.length}`);

      // --- limpeza: nunca perde nem inventa animal, e nunca toca em quem já saiu ---
      const dias = new Set(weighings.filter(() => rnd() < 0.5).map(w => w.date));
      const sep = limpezaSeparar(dias);
      regra('limpeza: ficam + saem = rebanho',
        sep.ficam.length + sep.saem.length === vivos, `${sep.ficam.length}+${sep.saem.length} vs ${vivos}`);
      regra('limpeza nunca apaga vendido nem morto',
        ![...sep.saem, ...sep.ficam].some(a => a.sold || a.dead), sep.saem.map(a => a.ident).join(','));
      regra('limpeza: quem fica tem pesagem no dia marcado',
        sep.ficam.every(a => wOf(a.id).some(w => dias.has(w.date))), '');

      // --- dias de pesagem: as partes fecham com o total ---
      regra('dias de pesagem: curral + cadastro + importados = total',
        diasDePesagem().every(d => d.curral + d.entrada + d.importado === d.total), '');
      regra('dias de pesagem: nenhuma parte negativa',
        diasDePesagem().every(d => d.curral >= 0 && d.entrada >= 0 && d.importado >= 0), '');

      // --- período: "todo período" nunca exclui nada ---
      regra('todo período aceita qualquer data', inPeriod(dataAleatoria(), 'all') === true, '');

      // --- mês e ano escolhidos a dedo ---
      // Comparação por texto, sem montar Date: é o que tira fuso, virada de mês
      // e 29 de fevereiro do caminho. Estas regras existem para que ninguém
      // "melhore" isso mais tarde voltando a usar Date e reintroduzindo o erro.
      const dEsc = dataAleatoria();
      const mesDela = dEsc.slice(0, 7), anoDela = dEsc.slice(0, 4);
      regra('o mês da própria data sempre aceita a data',
        inPeriod(dEsc, mesDela) === true, `${dEsc} em ${mesDela}`);
      regra('o ano da própria data sempre aceita a data',
        inPeriod(dEsc, anoDela) === true, `${dEsc} em ${anoDela}`);
      regra('mês escolhido recusa data de outro mês',
        inPeriod(dEsc, mesDela) && !inPeriod(dEsc, mesDela.slice(0, 5) + (mesDela.slice(5) === '12' ? '11' : '12')),
        `${dEsc} vs ${mesDela}`);
      regra('ano escolhido recusa data de outro ano',
        !inPeriod(dEsc, String(Number(anoDela) + 1)), `${dEsc} vs ${Number(anoDela) + 1}`);
      regra('mês escolhido está contido no ano dele',
        !inPeriod(dEsc, mesDela) || inPeriod(dEsc, anoDela), `${dEsc}`);
      regra('mês e ano escolhidos estão contidos em todo período',
        inPeriod(dEsc, 'all') === true, dEsc);
      // Um período escolhido nunca pode aceitar MAIS que "todo período", e a
      // soma dos doze meses de um ano tem de dar o ano inteiro.
      const dozeMeses = Array.from({ length: 12 }, (_, k) =>
        `${anoDela}-${String(k + 1).padStart(2, '0')}`);
      regra('a data cai em exatamente um dos doze meses do ano dela',
        dozeMeses.filter(m => inPeriod(dEsc, m)).length === 1,
        `${dEsc}: ${dozeMeses.filter(m => inPeriod(dEsc, m)).join(',')}`);
      regra('data vazia não entra em mês nem ano escolhido',
        !inPeriod('', mesDela) && !inPeriod(null, anoDela), '');

      // --- alarme de pesagem: nunca alarma um ganho normal ---
      const gOk = dec(0.2, 1.8, 3), pesoOk = dec(150, 600, 1), diasOk = ent(30, 300);
      regra('ganho normal não dispara alarme',
        pesagemSuspeita('x', pesoOk, gOk, { date: '2026-01-01', weight: pesoOk - gOk * diasOk }, diasOk) === null,
        `${gOk} kg/dia em ${diasOk}d`);

      // --- texto feio no campo de número: nunca pode virar número ---
      const lixo = ['', ' ', '-', ',', '.', 'abc', '1,2,3', '1..2', 'R$ 5', '5%', 'e10', 'Infinity',
        'NaN', '--5', '1e309', '0x10', '١٢٣', '5 5', '\n', '\t7'][ent(0, 18)];
      const lido = parseNum(lixo);
      regra('texto inválido nunca vira número',
        Number.isNaN(lido) || Number.isFinite(lido), `"${lixo}" → ${lido}`);
      regra('nenhum campo produz infinito', lido !== Infinity && lido !== -Infinity, `"${lixo}" → ${lido}`);

      // --- o que a tela mostra nunca pode ser "NaN" ---
      const qq = [NaN, Infinity, -Infinity, null, undefined, 0, -0, 1e15, -1e15, dec(-1e6, 1e6, 2)][ent(0, 9)];
      regra('a tela nunca escreve NaN nem Infinity',
        !/NaN|Infinity/.test(fmtN(qq, 2) + fmtRS(qq) + fmtN(qq, 0)), `${qq} → ${fmtN(qq, 2)} / ${fmtRS(qq)}`);

      // --- viradas de mês, ano e bissexto ---
      const viradas = [['2024-02-28', '2024-03-01', 2], ['2025-02-28', '2025-03-01', 1],
        ['2026-12-31', '2027-01-01', 1], ['2026-01-31', '2026-02-01', 1],
        ['2024-02-29', '2024-03-01', 1], ['2026-10-17', '2026-10-18', 1]][ent(0, 5)];
      regra('viradas de mês, ano e 29 de fevereiro contam certo',
        daysBetween(viradas[0], viradas[1]) === viradas[2],
        `${viradas[0]}→${viradas[1]}: ${daysBetween(viradas[0], viradas[1])} (esperado ${viradas[2]})`);

      // --- período: um filtro mais estreito nunca aceita o que o largo recusa ---
      const dq = dataAleatoria();
      regra('este mês está contido em este ano',
        !inPeriod(dq, 'this-month') || inPeriod(dq, 'this-year'), dq);
      regra('todo período contém qualquer filtro',
        !(inPeriod(dq, 'this-month') || inPeriod(dq, 'this-year') || inPeriod(dq, 'last-month')) || inPeriod(dq, 'all'), dq);

      // --- ordenar o rebanho nunca perde nem duplica animal ---
      // Esta regra redesenha a tela inteira 8 vezes por sorteio. Em 500 mil
      // sorteios seriam 4 milhões de redesenhos — mais de uma hora de máquina
      // para confirmar uma propriedade estrutural que já se estabelece em
      // alguns milhares de rebanhos sorteados. As regras de conta, que são as
      // que decidem dinheiro, seguem no número cheio.
      if (i < Math.min(n, 5000)) {
        const antes = animals.filter(noRebanho).map(a => a.id).sort().join(',');
        for (const modo of ['ident-asc', 'ident-desc', 'peso-desc', 'peso-asc', 'gmd-desc', 'gmd-asc', 'data-desc', 'data-asc']) {
          bovSort = modo; seg = 'rebanho'; tab = 'bovinos'; detailAnimal = null; render();
          const depois = [...document.querySelectorAll('#animal-list .list-item')].map(e => e.dataset.animal).sort().join(',');
          regra('nenhuma ordenação perde ou duplica animal', depois === antes, `${modo}: ${depois} vs ${antes}`);
        }
      }

      // --- contas a pagar ---
      const cts = [];
      let emAbertoSoma = 0;
      for (let k = 0; k < ent(0, 6); k++) {
        const aberto = rnd() < 0.6, val = dec(1, 9999, 2);
        const c = { id: `c${i}_${k}`, date: dataAleatoria(), type: rnd() < 0.85 ? 'saida' : 'entrada',
          amount: val, category: 'C' + k };
        if (aberto) { c.venc = dataAleatoria(); c.pago = rnd() < 0.4; }
        if (c.venc && !c.pago && c.type === 'saida') emAbertoSoma += val;
        cts.push(c);
      }
      const ap = contasAPagar(cts);
      regra('a pagar soma exatamente o que está em aberto',
        Math.abs(ap.reduce((s, x) => s + x.amount, 0) - emAbertoSoma) < 1e-6,
        `${ap.reduce((s, x) => s + x.amount, 0)} vs ${emAbertoSoma}`);
      regra('conta já paga nunca entra em a pagar', !ap.some(x => x.pago), '');
      regra('entrada de dinheiro nunca entra em a pagar', !ap.some(x => x.type === 'entrada'), '');
      regra('conta sem vencimento nunca entra em a pagar', !ap.some(x => !x.venc), '');
      regra('a pagar sai em ordem de vencimento',
        ap.every((x, k) => k === 0 || ap[k - 1].venc <= x.venc), ap.map(x => x.venc).join(' '));
      regra('dias até o vencimento batem com a data',
        ap.every(x => x.dias === daysBetween(todayISO(), x.venc)), '');

      // --- parcelamento: centavo não some nem sobra ---
      const totalP = dec(0.01, 999999, 2), nP = ent(1, 36);
      const vs = parcelasDe(totalP, nP);
      regra('as parcelas somam o total exato',
        Math.abs(vs.reduce((a, b) => a + b, 0) - totalP) < 1e-9,
        `${totalP} em ${nP}× soma ${vs.reduce((a, b) => a + b, 0)}`);
      regra('sai o número de parcelas pedido', vs.length === nP, `${vs.length} vs ${nP}`);
      regra('nenhuma parcela negativa', vs.every(v => v >= 0), `${totalP} em ${nP}×`);
      // Comparação exata, não por tolerância: erro de ponto flutuante cresce
      // com o valor, e uma folga fixa reprovaria R$ 294.605,96 sendo correto.
      regra('cada parcela é múltiplo exato de um centavo',
        vs.every(v => v === Math.round(v * 100) / 100), `${totalP} em ${nP}×: ${vs[0]}`);
      // A conta que vale é em centavos inteiros, onde não existe erro de float.
      regra('as parcelas somam o total exato, em centavos inteiros',
        vs.reduce((a, b) => a + Math.round(b * 100), 0) === Math.round(totalP * 100),
        `${totalP} em ${nP}×`);
      regra('as parcelas diferem no máximo um centavo entre si',
        Math.max(...vs.map(v => Math.round(v * 100))) - Math.min(...vs.map(v => Math.round(v * 100))) <= 1,
        `${totalP} em ${nP}×: ${Math.min(...vs)}–${Math.max(...vs)}`);

      // --- vencimentos: sempre data válida, sempre para a frente ---
      const vBase = dataAleatoria(), kP = ent(0, 35);
      const vRes = vencimentoParcela(vBase, kP);
      regra('vencimento da parcela é uma data válida',
        /^\d{4}-\d{2}-\d{2}$/.test(vRes) && !Number.isNaN(new Date(vRes + 'T12:00').getTime()), `${vBase}+${kP} → ${vRes}`);
      regra('vencimento nunca anda para trás',
        daysBetween(vBase, vRes) >= 0, `${vBase}+${kP} → ${vRes}`);
      regra('parcela seguinte vence depois da anterior',
        kP === 0 || vencimentoParcela(vBase, kP) > vencimentoParcela(vBase, kP - 1),
        `${vencimentoParcela(vBase, kP - 1)} → ${vRes}`);
      regra('o dia do vencimento nunca passa do dia escolhido',
        Number(vRes.slice(8)) <= Number(vBase.slice(8)), `${vBase} → ${vRes}`);

      // --- aba Fazenda: a soma das duas atividades tem de fechar sempre ---
      const fazerLivro = (pref) => {
        const arr = [];
        for (let k = 0; k < ent(0, 8); k++) {
          const t = { id: `${pref}${i}_${k}`, date: dataAleatoria(),
            type: rnd() < 0.35 ? 'entrada' : 'saida', amount: dec(0.01, 99999, 2),
            category: ['Venda de gado', 'Ração/insumos', 'Benfeitorias', 'Equipamentos',
              'Mão de obra', 'Pagamento Seara', 'Energia elétrica', '', 'Categoria nova'][ent(0, 8)] };
          if (t.type === 'saida' && rnd() < 0.4) {
            t.venc = dataAleatoria();
            t.pago = rnd() < 0.4;
            // Paga sem pagoEm existe: é lançamento de antes de o campo existir.
            if (t.pago && rnd() < 0.7) t.pagoEm = dataAleatoria();
          }
          // Dado que o formulário de hoje não produz mas o BANCO pode conter:
          // backup antigo restaurado, edição interrompida, corrida entre dois
          // aparelhos. Se o regime tropeça nisso, o valor some da tela sem
          // deixar rastro — e some justamente de quem confia no total.
          if (t.type === 'entrada' && rnd() < 0.15) { t.venc = dataAleatoria(); t.pago = rnd() < 0.5; }
          // Observação com o que quebra arquivo de verdade. Sem isto o sorteio
          // só produzia texto limpo, e as regras de escape — do CSV e do
          // calendário — passavam sem nunca terem sido postas à prova.
          if (rnd() < 0.45) t.notes = HOSTIS[ent(0, HOSTIS.length - 1)];
          arr.push(t);
        }
        return arr;
      };
      bovT = fazerLivro('fb');
      avT = fazerLivro('fa');
      gerT = fazerLivro('fg');   // custo da fazenda toda
      const periodo = ['this-month', 'last-month', 'this-year', 'all'][ent(0, 3)];
      const R = resumoFazenda(periodo);

      const soPeriodo = l => l.filter(t => inPeriod(t.date, periodo));
      const somaT = (l, tp) => soPeriodo(l).filter(t => t.type === tp).reduce((s, t) => s + t.amount, 0);
      const recEsperada = somaT(bovT, 'entrada') + somaT(avT, 'entrada') + somaT(gerT, 'entrada');
      const cusEsperado = somaT(bovT, 'saida') + somaT(avT, 'saida') + somaT(gerT, 'saida');
      regra('Fazenda: receitas = as dos dois livros somadas',
        Math.abs(R.receitas - recEsperada) < 1e-6, `${R.receitas} vs ${recEsperada}`);
      regra('Fazenda: custos = os dos dois livros somados',
        Math.abs(R.custos - cusEsperado) < 1e-6, `${R.custos} vs ${cusEsperado}`);
      regra('Fazenda: saldo = receitas menos custos',
        Math.abs(R.saldo - (R.receitas - R.custos)) < 1e-9, `${R.saldo}`);
      regra('Fazenda: as três atividades sempre aparecem',
        R.atividades.length === 3 && R.atividades.map(a => a.nome).join(',') === 'Bovinos,Aviários,Geral',
        R.atividades.map(a => a.nome).join(','));
      regra('Fazenda: os saldos por atividade somam o saldo da fazenda',
        Math.abs(R.atividades.reduce((s, a) => s + a.saldo, 0) - R.saldo) < 1e-6,
        `${R.atividades.map(a => a.saldo).join(' + ')} vs ${R.saldo}`);
      regra('Fazenda: cada atividade fecha entrada menos saída',
        R.atividades.every(a => Math.abs(a.saldo - (a.entrada - a.saida)) < 1e-9), '');
      regra('Fazenda: os lançamentos por atividade somam o total do período',
        R.atividades.reduce((s, a) => s + a.n, 0) === R.n,
        `${R.atividades.map(a => a.n).join('+')} vs ${R.n}`);
      regra('Fazenda: cada lançamento cai em exatamente uma natureza',
        Math.abs(Object.values(R.classes).reduce((s, v) => s + v, 0) - R.movimento) < 1e-6,
        `${Object.values(R.classes).reduce((s, v) => s + v, 0)} vs ${R.movimento}`);
      regra('Fazenda: nenhuma natureza fora de Receita, Custeio ou Investimento',
        Object.keys(R.classes).every(c => ['Receita', 'Custeio', 'Investimento'].includes(c)),
        Object.keys(R.classes).join(','));
      regra('Fazenda: as categorias somam o movimento do período',
        Math.abs(R.categorias.reduce((s, g) => s + g.total, 0) - R.movimento) < 1e-6,
        `${R.categorias.reduce((s, g) => s + g.total, 0)} vs ${R.movimento}`);
      regra('Fazenda: categorias em ordem decrescente de valor',
        R.categorias.every((c, k) => k === 0 || R.categorias[k - 1].total >= c.total), '');
      regra('Fazenda: a pagar soma as contas em aberto dos TRÊS livros',
        Math.abs(R.aPagarTotal - [bovT, avT, gerT].reduce((s, l) =>
          s + contasAPagar(l).reduce((x, t) => x + t.amount, 0), 0)) < 1e-6, String(R.aPagarTotal));
      regra('Fazenda: a pagar ignora o filtro de período (dívida não vence por filtro)',
        R.contas.every(x => x.t.venc && !x.t.pago && x.t.type === 'saida'), '');
      regra('Fazenda: nada de NaN em nenhum número',
        [R.receitas, R.custos, R.saldo, R.aPagarTotal, R.movimento].every(Number.isFinite)
          && R.atividades.every(a => Number.isFinite(a.saldo)),
        JSON.stringify({ r: R.receitas, c: R.custos, s: R.saldo }));
      regra('Fazenda: receitas e custos nunca negativos',
        R.receitas >= 0 && R.custos >= 0, `${R.receitas} / ${R.custos}`);
      // Um período mais largo nunca pode mover menos dinheiro que um estreito.
      const largo = resumoFazenda('all');
      // --- regime de caixa: o mesmo dinheiro, contado pela data do pagamento ---
      // Estas regras existem porque "sumiu do total" é o erro mais caro e mais
      // silencioso possível: nada quebra na tela, o número só fica menor.
      const todosT = [...bovT, ...avT, ...gerT];
      const Ccx = resumoFazenda('all', 'caixa');
      const Ccp = resumoFazenda('all', 'competencia');

      // Desde que existe recebimento a prazo, o caixa deixa de fora os DOIS
      // sentidos: conta que ainda não foi paga e venda que ainda não foi
      // recebida. O que não mudou — e é o que estas regras guardam — é que
      // nada pode sumir SEM MOTIVO, e que o motivo tem de estar visível numa
      // tela. Dinheiro que some do total sem reaparecer em lugar nenhum é o
      // erro mais caro e mais silencioso que este aplicativo pode cometer.
      regra('caixa: só fica de fora o que ainda não passou pela conta',
        todosT.every(t => dataDoRegime(t, 'caixa') !== null || pendente(t)),
        'um lançamento sumiu do caixa sem estar pendente');
      regra('caixa: o que ele deixa de fora aparece em A pagar ou A receber',
        todosT.filter(t => dataDoRegime(t, 'caixa') === null)
          .every(t => emAberto(t) || aReceber(t)),
        'dinheiro invisível: fora do caixa e fora das duas listas');
      // A identidade do lado da receita, espelhando a da dívida: o que o caixa
      // não conta de receita é exatamente o que ainda está para receber.
      regra('caixa: a receita que falta é exatamente a que está para receber',
        Math.abs((Ccp.receitas - Ccx.receitas) - Ccp.aReceberTotal) < 1e-6,
        `diferença ${Ccp.receitas - Ccx.receitas} vs a receber ${Ccp.aReceberTotal}`);
      regra('caixa: nunca conta mais receita que a competência',
        Ccx.receitas <= Ccp.receitas + 1e-9, `${Ccx.receitas} vs ${Ccp.receitas}`);
      regra('competência: toda linha conta na data do próprio lançamento',
        todosT.every(t => dataDoRegime(t, 'competencia') === t.date), '');
      regra('caixa: à vista conta na mesma data dos dois jeitos',
        todosT.filter(t => !t.venc).every(t => dataDoRegime(t, 'caixa') === t.date), '');
      // Vale para os dois sentidos: a venda recebida com atraso entra no caixa
      // no dia em que o dinheiro caiu, não no dia da venda.
      regra('caixa: liquidado usa a data em que o dinheiro passou',
        todosT.filter(t => t.venc && t.pago && t.pagoEm)
          .every(t => dataDoRegime(t, 'caixa') === t.pagoEm), '');
      regra('caixa: conta paga sem data de pagamento cai no vencimento',
        todosT.filter(t => t.venc && t.pago && !t.pagoEm)
          .every(t => dataDoRegime(t, 'caixa') === t.venc), '');
      // A identidade que fecha tudo: em todo o período, o que o caixa deixa de
      // fora é EXATAMENTE a dívida em aberto. Nem um centavo a mais nem a menos.
      regra('caixa: o que falta para a competência é exatamente o que se deve',
        Math.abs((Ccp.custos - Ccx.custos) - Ccp.aPagarTotal) < 1e-6,
        `diferença ${Ccp.custos - Ccx.custos} vs a pagar ${Ccp.aPagarTotal}`);
      regra('caixa: em todo o período nunca conta mais custo que a competência',
        Ccx.custos <= Ccp.custos + 1e-9, `${Ccx.custos} vs ${Ccp.custos}`);
      regra('caixa: em todo o período nunca conta mais lançamentos',
        Ccx.n <= Ccp.n, `${Ccx.n} vs ${Ccp.n}`);
      regra('a dívida em aberto é a mesma nos dois regimes',
        Math.abs(Ccx.aPagarTotal - Ccp.aPagarTotal) < 1e-9,
        `${Ccx.aPagarTotal} vs ${Ccp.aPagarTotal}`);
      regra('caixa: os saldos por atividade somam o saldo da fazenda',
        Math.abs(Ccx.atividades.reduce((s, a) => s + a.saldo, 0) - Ccx.saldo) < 1e-6, '');
      regra('caixa: as categorias somam o movimento',
        Math.abs(Ccx.categorias.reduce((s, g) => s + g.total, 0) - Ccx.movimento) < 1e-6, '');
      regra('caixa: nada de NaN em nenhum número',
        [Ccx.receitas, Ccx.custos, Ccx.saldo, Ccx.movimento, Ccx.aPagarTotal].every(Number.isFinite), '');
      regra('caixa: receitas e custos nunca negativos',
        Ccx.receitas >= 0 && Ccx.custos >= 0, `${Ccx.receitas} / ${Ccx.custos}`);
      // Num período estreito o caixa PODE ser maior que a competência (compra de
      // março paga em abril), então a soma dos meses é que tem de fechar.
      const Ccx2 = resumoFazenda(periodo, 'caixa');
      regra('caixa: um filtro estreito nunca soma mais que todo o período',
        Ccx2.custos <= Ccx.custos + 1e-6 && Ccx2.receitas <= Ccx.receitas + 1e-6,
        `${Ccx2.custos} vs ${Ccx.custos}`);
      regra('nenhuma conta em aberto carrega data de pagamento',
        todosT.every(t => !(emAberto(t) && t.pagoEm)),
        'conta ainda devida com pagoEm preenchido');
      regra('caixa: regime desconhecido cai na competência, não em branco',
        Math.abs(resumoFazenda('all', 'qualquer-coisa').custos - Ccp.custos) < 1e-9, '');

      // --- agenda de pagamentos: o regime que enxerga o futuro ---
      // A propriedade que o define, e que nenhum dos outros dois tem: NADA
      // desaparece. Por caixa a parcela em aberto some; aqui ela só muda de
      // mês. Se esta regra cair, o regime que existe justamente para mostrar o
      // que vem pela frente estaria escondendo alguma coisa.
      const Cvc = resumoFazenda('all', 'vencimento');
      regra('agenda: nenhum lançamento fica sem data — nada some',
        todosT.every(t => !!dataDoRegime(t, 'vencimento')), 'um lançamento ficou sem data na agenda');
      regra('agenda: em todo o período conta exatamente o mesmo que a competência',
        Math.abs(Cvc.custos - Ccp.custos) < 1e-6 && Math.abs(Cvc.receitas - Ccp.receitas) < 1e-6
          && Cvc.n === Ccp.n,
        `${Cvc.custos}/${Cvc.receitas}/${Cvc.n} vs ${Ccp.custos}/${Ccp.receitas}/${Ccp.n}`);
      regra('agenda: quem tem vencimento cai no vencimento, pago ou não',
        todosT.filter(t => t.venc).every(t => dataDoRegime(t, 'vencimento') === t.venc),
        'uma parcela caiu fora do mês em que vence');
      regra('agenda: quem não tem vencimento cai na data do lançamento',
        todosT.filter(t => !t.venc).every(t => dataDoRegime(t, 'vencimento') === t.date), '');
      // A data do PAGAMENTO não pode mandar aqui: a conta de outubro paga com
      // atraso continua sendo a conta de outubro. Quem quer o extrato usa o caixa.
      regra('agenda: pagar com atraso não muda o mês da conta',
        todosT.filter(t => t.venc && t.pago && t.pagoEm && t.pagoEm !== t.venc)
          .every(t => dataDoRegime(t, 'vencimento') === t.venc), '');
      regra('agenda: a dívida em aberto continua a mesma',
        Math.abs(Cvc.aPagarTotal - Ccp.aPagarTotal) < 1e-9,
        `${Cvc.aPagarTotal} vs ${Ccp.aPagarTotal}`);
      regra('agenda: os saldos por atividade somam o saldo da fazenda',
        Math.abs(Cvc.atividades.reduce((s, a) => s + a.saldo, 0) - Cvc.saldo) < 1e-6, '');
      regra('agenda: as categorias somam o movimento',
        Math.abs(Cvc.categorias.reduce((s, g) => s + g.total, 0) - Cvc.movimento) < 1e-6, '');
      regra('agenda: nada de NaN em nenhum número',
        [Cvc.receitas, Cvc.custos, Cvc.saldo, Cvc.movimento, Cvc.aPagarTotal].every(Number.isFinite), '');
      regra('agenda: receitas e custos nunca negativos',
        Cvc.receitas >= 0 && Cvc.custos >= 0, `${Cvc.receitas} / ${Cvc.custos}`);
      regra('agenda: um filtro estreito nunca soma mais que todo o período',
        resumoFazenda(periodo, 'vencimento').custos <= Cvc.custos + 1e-6, '');
      // Todo mês oferecido pelo seletor tem de ter lançamento NO REGIME EM USO,
      // senão escolhê-lo abre uma tela vazia sem explicação — foi o beco que
      // as opções fixas produziam.
      regra('as opções de mês nunca levam a uma tela vazia',
        ['competencia', 'caixa', 'vencimento'].every(rg =>
          periodosComLancamento(todosT, rg).meses.every(m =>
            todosT.some(t => { const d = dataDoRegime(t, rg); return d && d.slice(0, 7) === m; }))),
        'um mês oferecido não tem lançamento no regime');
      // --- agenda no calendário: o arquivo tem de sair válido SEMPRE ---
      // Um .ics torto não avisa: o Calendário recusa o arquivo inteiro e a
      // pessoa fica achando que exportou. Como o texto vem das observações e
      // categorias que o usuário digita, é sorteio que descobre o caractere
      // que quebra. Redesenhar não é preciso, mas montar o arquivo a cada
      // sorteio é caro — por isso vai numa fatia, como a ordenação do rebanho.
      if (i < Math.min(n, 3000)) {
        // Cada sorteio começa sem memória do anterior: senão as contas da volta
        // passada entrariam aqui como cancelamento e a contagem não fecharia.
        localStorage.removeItem('fjs-ics-enviados');
        const abertas = contasParaAgenda();
        const ics = agendaICS(abertas);
        const semDobra = ics.replace(/\r\n /g, '');
        const ls = semDobra.split('\r\n');
        regra('calendário: o arquivo abre e fecha como calendário',
          ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.trimEnd().endsWith('END:VCALENDAR'), '');
        regra('calendário: um evento para cada conta em aberto, nem mais nem menos',
          ls.filter(l => l === 'BEGIN:VEVENT').length === abertas.length
            && ls.filter(l => l === 'END:VEVENT').length === abertas.length,
          `${ls.filter(l => l === 'BEGIN:VEVENT').length} eventos vs ${abertas.length} contas`);
        regra('calendário: nenhuma linha passa de 75 octetos',
          ics.split('\r\n').every(l => new TextEncoder().encode(l).length <= 75), '');
        regra('calendário: nenhum acento sai partido pela dobra',
          !/�/.test(ics), '');
        regra('calendário: nenhuma quebra de linha solta no meio do arquivo',
          !/[^\r]\n/.test(ics), '');
        // Cada evento precisa do seu identificador, e dois eventos não podem
        // dividir o mesmo: no calendário, um apagaria o outro.
        const uids = ls.filter(l => l.startsWith('UID:'));
        regra('calendário: cada evento tem identificador próprio, sem repetir',
          uids.length === abertas.length && new Set(uids).size === uids.length,
          `${uids.length} uids, ${new Set(uids).size} distintos`);
        regra('calendário: todo identificador é do domínio da fazenda',
          uids.every(l => l.endsWith('@fazendajs')), '');
        // O que o usuário digita não pode virar estrutura do arquivo.
        regra('calendário: texto digitado nunca vira linha de estrutura',
          ls.filter(l => l === 'BEGIN:VEVENT' || l === 'BEGIN:VALARM'
            || l === 'END:VEVENT' || l === 'END:VALARM').length
            === abertas.length * 6, '');
        regra('calendário: o dia do evento é o dia do vencimento',
          abertas.every(x => ls.includes('DTSTART;VALUE=DATE:' + x.c.venc.replace(/-/g, ''))), '');
        // Data que não existe no calendário derruba o arquivo inteiro num
        // leitor rigoroso — e leva junto todas as outras contas.
        regra('calendário: toda data escrita é um dia que existe',
          ls.filter(l => /^DT(START|END);VALUE=DATE:/.test(l)).every(l => {
            const v = l.split(':')[1];
            const y = +v.slice(0, 4), m = +v.slice(4, 6), d = +v.slice(6, 8);
            const dt = new Date(y, m - 1, d);
            return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
          }), 'uma data escrita não existe no calendário');
        regra('calendário: o fim é sempre um dia depois do começo',
          ls.filter(l => l.startsWith('DTSTART;VALUE=DATE:')).every((l, k) => {
            const ini = l.split(':')[1];
            const fim = ls.filter(x => x.startsWith('DTEND;VALUE=DATE:'))[k].split(':')[1];
            const dia = v => new Date(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8));
            return Math.round((dia(fim) - dia(ini)) / 86400000) === 1;
          }), 'começo e fim não distam exatamente um dia');
        regra('calendário: conta paga e compra à vista nunca entram',
          abertas.every(x => x.c.type === 'saida' && !!x.c.venc && !x.c.pago), '');

        // Pagar tem de CALAR o alarme. O arquivo novo não traz a conta paga, e
        // só isso o calendário do aparelho não tem como adivinhar: é preciso
        // devolver o evento marcado como cancelado — e sem alarme nenhum.
        abertas.forEach(x => {
          const orig = [...bovT, ...avT, ...gerT].find(t => t.id === x.c.id);
          if (orig) { orig.pago = true; orig.pagoEm = orig.venc; }
        });
        const ics2 = agendaICS(contasParaAgenda());
        const ls2 = ics2.replace(/\r\n /g, '').split('\r\n');
        regra('calendário: toda conta paga volta como cancelamento',
          ls2.filter(l => l === 'STATUS:CANCELLED').length === abertas.length,
          `${ls2.filter(l => l === 'STATUS:CANCELLED').length} vs ${abertas.length}`);
        regra('calendário: cancelamento não leva alarme junto',
          ls2.filter(l => l === 'BEGIN:VALARM').length === 0, '');
        regra('calendário: o cancelamento usa o mesmo identificador do lembrete',
          uids.every(u => ls2.includes(u)), '');
        regra('calendário: cancelar não deixa nada pendente na segunda vez',
          !agendaICS(contasParaAgenda()).includes('STATUS:CANCELLED'), '');
      }

      regra('e todo mês com lançamento é oferecido — nenhum fica escondido',
        ['competencia', 'caixa', 'vencimento'].every(rg => {
          const ofer = new Set(periodosComLancamento(todosT, rg).meses);
          return todosT.every(t => { const d = dataDoRegime(t, rg); return !d || ofer.has(d.slice(0, 7)); });
        }), 'um mês com lançamento ficou fora do seletor');

      // --- busca por palavra ---
      // Ela ESCONDE lançamento e MUDA o saldo. As propriedades que a prendem:
      // nunca inventa, nunca some com tudo sem motivo, e o que ela mostra
      // somado com o que ela escondeu fecha o total sem busca.
      const termoSorteado = ['', 'a', 'racao', 'Ração', 'VACINA', '2026', ';', '   ',
        'zzz-nao-existe', 'a e', '1', 'ç'][ent(0, 11)];
      const regimeB = ['competencia', 'caixa', 'vencimento'][ent(0, 2)];
      const semBusca = resumoFazenda(periodo, regimeB);
      const comBusca = resumoFazenda(periodo, regimeB, termoSorteado);
      regra('busca: nunca mostra mais do que existe sem ela',
        comBusca.n <= semBusca.n, `${comBusca.n} vs ${semBusca.n}`);
      regra('busca: termo vazio ou só espaço não filtra nada',
        !(/^\s*$/.test(termoSorteado)) || comBusca.n === semBusca.n,
        `"${termoSorteado}": ${comBusca.n} vs ${semBusca.n}`);
      regra('busca: custo e receita nunca passam do total sem busca',
        comBusca.custos <= semBusca.custos + 1e-6
          && comBusca.receitas <= semBusca.receitas + 1e-6,
        `${comBusca.custos}/${comBusca.receitas} vs ${semBusca.custos}/${semBusca.receitas}`);
      regra('busca: nada de NaN em nenhum número',
        [comBusca.receitas, comBusca.custos, comBusca.saldo, comBusca.movimento]
          .every(Number.isFinite), JSON.stringify(comBusca).slice(0, 100));
      regra('busca: o saldo continua sendo receitas menos custos',
        Math.abs(comBusca.saldo - (comBusca.receitas - comBusca.custos)) < 1e-6, '');
      regra('busca: as atividades continuam somando o saldo',
        Math.abs(comBusca.atividades.reduce((s2, a) => s2 + a.saldo, 0) - comBusca.saldo) < 1e-6, '');
      regra('busca: as categorias continuam somando o movimento',
        Math.abs(comBusca.categorias.reduce((s2, g) => s2 + g.total, 0) - comBusca.movimento) < 1e-6, '');
      // A soma fecha: o que casou mais o que não casou é o total sem busca.
      // Se esta cair, algum lançamento está sendo contado duas vezes ou nenhuma.
      const naoCasou = LIVROS.flatMap(b2 => arrLivro(b2)
        .filter(t2 => { const d = dataDoRegime(t2, regimeB); return d && inPeriod(d, periodo); })
        .filter(t2 => !casaBusca(t2, termoSorteado, NOME_LIVRO[b2])));
      regra('busca: o que ela mostra mais o que ela escondeu é o total',
        comBusca.n + naoCasou.length === semBusca.n,
        `${comBusca.n} + ${naoCasou.length} vs ${semBusca.n}`);
      // Acento não pode decidir se acha ou não: quem digita no curral não põe til.
      const comTil = { id: 'bt', date: '2026-01-01', type: 'saida', amount: 1,
        category: 'Ração e manutenção', notes: 'irrigação' };
      regra('busca: acento no texto não impede de achar sem acento',
        casaBusca(comTil, 'racao', 'Bovinos') && casaBusca(comTil, 'RAÇÃO', 'Bovinos')
          && casaBusca(comTil, 'irrigacao', 'Bovinos'), '');
      regra('busca: palavra que não existe não acha nada',
        !casaBusca(comTil, 'tratorzinho', 'Bovinos'), '');
      // O aviso de período promete "+N lançamentos" e um toque que os traz. Com
      // busca ativa, o que ele conta tem de ser o que vai APARECER — e o que
      // aparece é o que também casa com a busca. Contando tudo, ele prometia
      // mais do que entregava.
      const foraDoPeriodo = LIVROS.flatMap(b2 => arrLivro(b2)
        .map(t2 => ({ t: t2, livro: NOME_LIVRO[b2], quando: dataDoRegime(t2, regimeB) }))
        .filter(x => x.quando && !inPeriod(x.quando, periodo)));
      const prometidos = foraDoPeriodo.filter(x => casaBusca(x.t, termoSorteado, x.livro));
      const aoAbrirTudo = resumoFazenda('all', regimeB, termoSorteado).n;
      regra('busca: o aviso de período promete o que abrir o período entrega',
        comBusca.n + prometidos.length === aoAbrirTudo,
        `${comBusca.n} + ${prometidos.length} vs ${aoAbrirTudo}`);
      regra('busca: o aviso nunca promete mais do que existe',
        prometidos.length <= foraDoPeriodo.length, '');
      // O caminho barato (categoria e observação) e o caminho completo têm de
      // concordar SEMPRE: se o atalho deixasse passar algo diferente, a busca
      // daria resultados distintos conforme onde a palavra estivesse.
      const umaConta = LIVROS.flatMap(b2 => arrLivro(b2))[0];
      if (umaConta) {
        const completo = (termo2, livro2) => {
          const ps = termo2 ? semAcento(termo2).split(/\s+/).filter(Boolean) : [];
          if (!ps.length) return true;
          const alvo = textoDoLancamento(umaConta, livro2);
          return ps.every(q => alvo.includes(q));
        };
        regra('busca: o atalho e o caminho completo dão a mesma resposta',
          casaBusca(umaConta, termoSorteado, 'Bovinos') === completo(termoSorteado, 'Bovinos'),
          `"${termoSorteado}"`);
      }

      regra('Fazenda: todo período nunca movimenta menos que um filtro estreito',
        largo.movimento >= R.movimento - 1e-6, `${largo.movimento} vs ${R.movimento}`);

      // --- GMD mês a mês ---
      // Repartir o ganho entre os meses é onde se perde ou se inventa quilo sem
      // ninguém ver: o total tem de continuar sendo o mesmo depois de repartido.
      const dA = dataAleatoria(), dB = dataAleatoria();
      const ini = dA < dB ? dA : dB, fim = dA < dB ? dB : dA;
      const repart = diasPorMes(ini, fim);
      const somaDias = Object.values(repart).reduce((x, y) => x + y, 0);
      regra('GMD mês: os dias repartidos somam exatamente o intervalo',
        somaDias === Math.max(0, daysBetween(ini, fim)), `${ini}→${fim}: ${somaDias}`);
      regra('GMD mês: nenhum mês fica com dia negativo ou quebrado',
        Object.values(repart).every(d => Number.isInteger(d) && d > 0), JSON.stringify(repart));
      regra('GMD mês: todo mês repartido está dentro do intervalo',
        Object.keys(repart).every(m => m >= ini.slice(0, 7) && m <= fim.slice(0, 7)),
        `${ini}→${fim}: ${Object.keys(repart).join(',')}`);
      regra('GMD mês: intervalo invertido não reparte nada',
        Object.keys(diasPorMes(fim, ini)).length === 0 || fim === ini, '');

      const animaisG = [];
      const pesagensG = [];
      for (let k = 0; k < ent(1, 5); k++) {
        const aid = `ga${i}_${k}`;
        animaisG.push({ id: aid, ident: String(ent(1, 999)),
          sold: rnd() < 0.2, soldDate: dataAleatoria() });
        const datas = Array.from({ length: ent(0, 4) }, () => dataAleatoria()).sort();
        datas.forEach((d, j) => pesagensG.push({ id: `gw${i}_${k}_${j}`, animalId: aid,
          date: d, weight: dec(150, 700, 1), jejum: rnd() < 0.15 }));
      }
      animals = animaisG; weighings = pesagensG;
      const gm = gmdPorMes();
      // O quilo que entrou na conta tem de ser o mesmo que saiu dos intervalos,
      // nem um grama a mais. Repartir não pode criar nem sumir com ganho.
      let kgEsperado = 0, diasEsperado = 0;
      animaisG.forEach(a => {
        const ws = wOf(a.id);
        for (let j = 1; j < ws.length; j++) {
          const d = daysBetween(ws[j - 1].date, ws[j].date);
          if (!(d > 0) || !mesmaCondicao(ws[j - 1], ws[j])) continue;
          kgEsperado += ws[j].weight - ws[j - 1].weight;
          diasEsperado += d;
        }
      });
      const kgNaConta = gm.meses.reduce((x, m) => x + m.kg, 0);
      const diasNaConta = gm.meses.reduce((x, m) => x + m.dias, 0);
      regra('GMD mês: o quilo repartido é o mesmo quilo dos intervalos',
        Math.abs(kgNaConta - kgEsperado) < 1e-6, `${kgNaConta} vs ${kgEsperado}`);
      regra('GMD mês: os dias repartidos são os mesmos dias dos intervalos',
        diasNaConta === diasEsperado, `${diasNaConta} vs ${diasEsperado}`);
      regra('GMD mês: o GMD de cada mês é o quilo dele sobre o dia dele',
        gm.meses.every(m => Math.abs(m.gmd - m.kg / m.dias) < 1e-9), '');
      regra('GMD mês: nenhum mês sem dia, nenhum número quebrado',
        gm.meses.every(m => m.dias > 0 && Number.isFinite(m.gmd)
          && Number.isFinite(m.kg) && m.animais > 0), '');
      regra('GMD mês: os meses saem do mais novo para o mais velho',
        gm.meses.every((m, k) => k === 0 || gm.meses[k - 1].mes > m.mes),
        gm.meses.map(m => m.mes).join(','));
      regra('GMD mês: quem entrou mais quem ficou de fora são os intervalos',
        gm.misturados <= gm.intervalos, `${gm.misturados} de ${gm.intervalos}`);
      // Animal vendido não pode sumir de um mês já fechado.
      const semVenda = gmdPorMes(animaisG.map(a => Object.assign({}, a, { sold: false })));
      regra('GMD mês: vender o animal depois não muda o mês que já passou',
        Math.abs(semVenda.meses.reduce((x, m) => x + m.kg, 0) - kgNaConta) < 1e-6, '');

      // --- GMD do rebanho: rodadas e geral ---
      const rods = rodadasDePesagem();
      regra('rodadas: saem em ordem e não se sobrepõem',
        rods.every((r, k) => r.ini <= r.fim && (k === 0 || rods[k - 1].fim < r.ini)),
        rods.map(r => r.ini + '..' + r.fim).join(' '));
      regra('rodadas: toda pesagem cai em exatamente uma',
        pesagensG.every(w => rods.filter(r => w.date >= r.ini && w.date <= r.fim).length === 1), '');
      regra('rodadas: dias de curral seguidos não viram rodadas separadas',
        rods.every((r, k) => k === 0 || daysBetween(rods[k - 1].fim, r.ini) > JANELA_RODADA), '');

      const epv = gmdEntrePesagens();
      regra('entre pesagens: cada linha é o quilo dela sobre o dia dela',
        epv.linhas.every(l => Math.abs(l.gmd - l.kg / l.dias) < 1e-9), '');
      regra('entre pesagens: o quilo somado é o dos intervalos, nem um grama a mais',
        Math.abs(epv.linhas.reduce((x, l) => x + l.kg, 0) - kgEsperado) < 1e-6,
        `${epv.linhas.reduce((x, l) => x + l.kg, 0)} vs ${kgEsperado}`);
      regra('entre pesagens: os dias somados são os dos intervalos',
        epv.linhas.reduce((x, l) => x + l.dias, 0) === diasEsperado, '');
      // Os dois recursos olham os MESMOS intervalos por caminhos diferentes —
      // um reparte por mês, o outro agrupa por rodada. Têm de fechar igual.
      regra('entre pesagens e mês a mês contam o mesmo quilo',
        Math.abs(epv.linhas.reduce((x, l) => x + l.kg, 0) - kgNaConta) < 1e-6, '');
      regra('entre pesagens: sai da mais recente para a mais antiga',
        epv.linhas.every((l, k) => k === 0 || epv.linhas[k - 1].fim > l.fim), '');
      regra('entre pesagens: nenhuma linha sem dia nem sem animal',
        epv.linhas.every(l => l.dias > 0 && l.animais > 0 && Number.isFinite(l.gmd)), '');

      const ger = gmdGeralRebanho();
      let kgGer = 0, diasGer = 0;
      const porAnimal = [];
      animaisG.forEach(a => {
        const ws = wOf(a.id);
        if (ws.length < 2) return;
        const d = daysBetween(ws[0].date, ws[ws.length - 1].date);
        if (!(d > 0) || !mesmaCondicao(ws[0], ws[ws.length - 1])) return;
        const k = ws[ws.length - 1].weight - ws[0].weight;
        kgGer += k; diasGer += d; porAnimal.push(k / d);
      });
      regra('geral: soma o ganho de cada animal do primeiro ao último peso dele',
        Math.abs(ger.kg - kgGer) < 1e-6, `${ger.kg} vs ${kgGer}`);
      regra('geral: soma os dias de cada animal, não o calendário do rebanho',
        ger.dias === diasGer, `${ger.dias} vs ${diasGer}`);
      regra('geral: é quilo total sobre dia-animal total',
        ger.gmd == null || Math.abs(ger.gmd - ger.kg / ger.dias) < 1e-9, '');
      // Propriedade que a média simples violaria: uma média ponderada fica
      // sempre entre o menor e o maior dos valores que ela pondera.
      regra('geral: fica entre o pior e o melhor animal',
        ger.gmd == null || !porAnimal.length
          || (ger.gmd >= Math.min(...porAnimal) - 1e-6 && ger.gmd <= Math.max(...porAnimal) + 1e-6),
        `${ger.gmd} fora de [${Math.min(...porAnimal)}, ${Math.max(...porAnimal)}]`);
      regra('geral: as datas das pontas existem quando há conta',
        ger.gmd == null || (ger.primeira && ger.ultima && ger.primeira <= ger.ultima),
        `${ger.primeira} a ${ger.ultima}`);
      regra('geral: sem par de pesagens que sirva, não inventa número',
        porAnimal.length > 0 || ger.gmd === null, String(ger.gmd));

      // --- preço da arroba na venda ---
      // A armadilha é a média: média de razões não é razão de médias, e com
      // animais de pesos diferentes a segunda dá um número que nunca existiu.
      const rendV = ent(40, 65);
      settings.yield = rendV;
      custoParams = Object.assign({}, CUSTO_VAZIO, { rend: rendV, rendVenda: rendV });
      const vendidosSorteio = [];
      for (let k = 0; k < ent(0, 6); k++) {
        const a = { id: `sv${i}_${k}`, ident: String(ent(1, 999)), sold: true,
          soldDate: dataAleatoria() };
        if (rnd() < 0.8) a.soldWeight = dec(200, 700, 1);
        if (rnd() < 0.8) a.soldPrice = dec(500, 20000, 2);
        if (rnd() < 0.1) { a.dead = true; a.deadDate = dataAleatoria(); }
        vendidosSorteio.push(a);
      }
      animals = vendidosSorteio;
      const pv = precoArrobaVenda();
      const naConta = vendidosSorteio.filter(a => a.sold && !a.dead
        && Number.isFinite(a.soldPrice) && a.soldPrice > 0
        && Number.isFinite(a.soldWeight) && a.soldWeight > 0);
      regra('arroba na venda: só entra quem tem peso E preço',
        pv.n === naConta.length, `${pv.n} vs ${naConta.length}`);
      regra('arroba na venda: animal morto nunca conta como vendido',
        !vendidosSorteio.some(a => a.dead && naConta.includes(a)), '');
      regra('arroba na venda: quem entrou mais quem ficou de fora são os vendidos',
        pv.n + pv.foraDaConta === vendidosSorteio.filter(a => a.sold && !a.dead).length,
        `${pv.n} + ${pv.foraDaConta}`);
      // A identidade que fecha: preço médio × arrobas = dinheiro recebido.
      regra('arroba na venda: preço por arroba vezes arrobas devolve o total',
        pv.porArroba == null || Math.abs(pv.porArroba * pv.arrobas - pv.total) < 1e-6,
        `${pv.porArroba} × ${pv.arrobas} vs ${pv.total}`);
      regra('arroba na venda: o total é a soma dos preços de quem entrou',
        Math.abs(pv.total - naConta.reduce((s2, a) => s2 + a.soldPrice, 0)) < 1e-6, '');
      regra('arroba na venda: as arrobas são a soma das arrobas de quem entrou',
        Math.abs(pv.arrobas - naConta.reduce((s2, a) => s2 + arrobasDe(a.soldWeight, rendV), 0)) < 1e-6, '');
      // O preço médio tem de ficar ENTRE o menor e o maior preço individual:
      // fora desse intervalo, a média está errada por construção.
      const individuais = naConta.map(a => arrobaDoAnimal(a, rendV)).filter(Number.isFinite);
      regra('arroba na venda: a média fica entre o menor e o maior preço',
        pv.porArroba == null || !individuais.length
          || (pv.porArroba >= Math.min(...individuais) - 1e-6
            && pv.porArroba <= Math.max(...individuais) + 1e-6),
        `${pv.porArroba} fora de [${Math.min(...individuais)}, ${Math.max(...individuais)}]`);
      regra('arroba na venda: nada de NaN nem negativo',
        (pv.porArroba == null || (Number.isFinite(pv.porArroba) && pv.porArroba > 0))
          && Number.isFinite(pv.arrobas) && Number.isFinite(pv.total)
          && pv.arrobas >= 0 && pv.total >= 0,
        JSON.stringify({ p: pv.porArroba, a: pv.arrobas, t: pv.total }));
      regra('arroba na venda: sem venda que sirva, não inventa preço',
        naConta.length > 0 || pv.porArroba === null, String(pv.porArroba));

      // --- custo da arroba e simulação ---
      custoParams = Object.assign({}, CUSTO_VAZIO, {
        gmd: dec(0.1, 2, 3), salPct: dec(0, 1, 2), salPreco: dec(0.5, 20, 2),
        sanidade: dec(0, 100, 2), mo: dec(0, 500, 2), terra: dec(0, 500, 2),
        rend: ent(40, 65), pesoCompra: dec(100, 400, 1), pesoVenda: dec(401, 900, 1),
        precoCompra: dec(1000, 6000, 2), precoVenda: dec(1000, 12000, 2)
      });
      const c = calcCusto();
      regra('custo da arroba nunca é negativo',
        c.custoArroba === null || c.custoArroba >= 0, String(c.custoArroba));
      regra('custo por dia é a soma das partes',
        Math.abs(c.custoDia - (c.salDia + c.sanDia + c.moDia + c.terraDia)) < 1e-9,
        `${c.custoDia} vs ${c.salDia + c.sanDia + c.moDia + c.terraDia}`);
      regra('custo da arroba = custo por dia ÷ arroba por dia',
        c.custoArroba === null || Math.abs(c.custoArroba - c.custoDia / c.arrobaDia) < 1e-6,
        `${c.custoArroba} vs ${c.custoDia / c.arrobaDia}`);
      regra('nenhum número do custo sai NaN',
        [c.custoDia, c.arrobaDia, c.salDia].every(x => x === null || Number.isFinite(x)),
        JSON.stringify({ d: c.custoDia, a: c.arrobaDia, s: c.salDia }));
      const sim = calcSimulacao(c);
      if (sim) {
        regra('a simulação não inventa nem perde arroba',
          !Number.isFinite(sim.arrobasGanhas) || sim.arrobasGanhas >= 0, String(sim.arrobasGanhas));
        regra('nenhum número da simulação sai NaN',
          Object.values(sim).every(v => typeof v !== 'number' || Number.isFinite(v)),
          JSON.stringify(sim).slice(0, 120));
      }
    }
    return falhas;
  }, { n: N, semente: SEMENTE });

  const nomes = Object.keys(r);
  t.secao(`${nomes.length} regras conferidas em ${N.toLocaleString('pt-BR')} sorteios cada`);
  for (const nome of nomes) t.conferir(nome, r[nome] === null, r[nome] || '');

  const falhas = t.fim(errosJS);
  await navegador.close(); await s.fechar();
  return falhas;
}
