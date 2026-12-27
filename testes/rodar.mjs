// Roda toda a bateria. Sai com código diferente de zero se algo falhar, para
// que a publicação seja bloqueada quando um teste quebrar.
import calculos from './calculos.mjs';
import app from './app.mjs';
import pesagem from './pesagem.mjs';
import offline from './offline.mjs';
import abas from './abas.mjs';
import varredura from './varredura.mjs';
import integridade from './integridade.mjs';
import consistencia from './consistencia.mjs';
import financeiro from './financeiro.mjs';
import exportacao from './exportacao.mjs';
import auditoria from './auditoria.mjs';
import periodo from './periodo.mjs';
import calendario from './calendario.mjs';
import busca from './busca.mjs';
import arroba from './arroba.mjs';
import gmdmes from './gmdmes.mjs';
import layout from './layout.mjs';
import legibilidade from './legibilidade.mjs';
import icones from './icones.mjs';
import atividades from './atividades.mjs';
import buscanolista from './buscanolista.mjs';
import carencia from './carencia.mjs';
import projecao from './projecao.mjs';
import massa from './massa.mjs';
import abascruzadas from './abascruzadas.mjs';
import categoriasjuntas from './categoriasjuntas.mjs';
import barra from './barra.mjs';
import home from './home.mjs';
import campos from './campos.mjs';
import parcelado from './parcelado.mjs';
import contabil from './contabil.mjs';
import anexopdf from './anexopdf.mjs';
import acoes from './acoes.mjs';
import duplicidade from './duplicidade.mjs';
import lembrete from './lembrete.mjs';
import baixacal from './baixacalendario.mjs';
import selo from './selo.mjs';
import pentefino from './pentefino.mjs';
import categorias from './categorias.mjs';
import salvamento from './salvamento.mjs';
import conferir from './conferir.mjs';
import ritmo from './ritmo.mjs';
import fechamento from './fechamento.mjs';
import exportcompleta from './exportcompleta.mjs';
import relatorios from './relatorios.mjs';
import abrirconta from './abrirconta.mjs';
import carne from './carne.mjs';
import varreduratotal from './varreduratotal.mjs';
import compras from './compras.mjs';
import comesemsinal from './comesemsinal.mjs';
import categoriaimport from './categoriaimport.mjs';
import gmdvarredura from './gmdvarredura.mjs';
import intervalos from './intervalos.mjs';
import rodadapesagem from './rodadapesagem.mjs';
import telacomputador from './telacomputador.mjs';
import comparativo from './comparativo.mjs';
import dinheiro from './dinheiro.mjs';
import auditoriaAmarracao from './auditoria-amarracao.mjs';
import restauracao from './restauracao.mjs';
import ordemrebanho from './ordemrebanho.mjs';
import estragado from './estragado.mjs';
import custos from './custos.mjs';
import pesagens from './pesagens.mjs';
import pesohoje from './pesohoje.mjs';
import conciliacao from './conciliacao.mjs';
import financeiropente from './financeiropente.mjs';
import penteinteiro from './penteinteiro.mjs';
import regras from './regras.mjs';
import versao from './versao.mjs';
import valorilegivel from './valorilegivel.mjs';
import campocalado from './campocalado.mjs';
import datasaida from './datasaida.mjs';

const baterias = [['Cálculos', calculos], ['Aplicativo', app], ['Pesagem', pesagem], ['Abas', abas], ['Sem sinal', offline], ['Integridade', integridade], ['Consistência', consistencia], ['Financeiro', financeiro], ['Exportação', exportacao], ['Auditoria', auditoria], ['Período', periodo], ['Calendário', calendario], ['Busca', busca], ['Arroba na venda', arroba], ['GMD mês a mês', gmdmes], ['Layout', layout], ['Legibilidade', legibilidade], ['Ícones', icones], ['Atividades', atividades], ['Busca nas listas', buscanolista], ['Carência', carencia], ['Projeção', projecao], ['Parcelado', parcelado], ['Contábil', contabil], ['Anexo PDF', anexopdf], ['Ações', acoes], ['Duplicidade', duplicidade], ['Lembrete', lembrete], ['Baixa no calendário', baixacal], ['Selo no ícone', selo], ['Pente fino', pentefino], ['Categorias', categorias], ['Salvamento', salvamento], ['Conferir valores', conferir], ['Ritmo das parcelas', ritmo], ['Fechamento do livro', fechamento], ['Exportação completa', exportcompleta], ['Três relatórios', relatorios], ['Abrir a conta', abrirconta], ['Carnê e nota fiscal', carne], ['Varredura total', varreduratotal], ['Estoque de gado', compras], ['Com e sem sinal', comesemsinal], ['Categoria na importação', categoriaimport], ['Varredura do GMD', gmdvarredura], ['Intervalos entre pesagens', intervalos], ['Rodada de pesagem', rodadapesagem], ['Tela de computador', telacomputador], ['Comparação com a pesagem passada', comparativo], ['Rebanho em dinheiro', dinheiro], ['Auditoria: amarrações', auditoriaAmarracao], ['Restaurar backup', restauracao], ['Ordem das listas', ordemrebanho], ['Registro estragado', estragado], ['Varredura da aba Custos', custos], ['Auditoria das pesagens e da arroba', pesagens], ['Conciliações da auditoria', conciliacao], ['Regras', regras], ['Marcadores de versão', versao], ['Valor ilegível no lançamento', valorilegivel], ['Campo de número não some calado', campocalado], ['Saída antes da entrada', datasaida], ['Varredura', varredura], ['Varredura em massa', massa], ['Abas cruzadas', abascruzadas], ['Categorias repetidas', categoriasjuntas], ['Barra de baixo', barra], ['Resumo de hoje', home], ['Campos', campos], ['Peso de hoje e peso medido', pesohoje], ['Pente fino no financeiro', financeiropente], ['Pente fino no aplicativo inteiro', penteinteiro]];
let total = 0;

for (const [nome, rodar] of baterias) {
  try {
    total += await rodar();
  } catch (e) {
    console.error(`\n### ${nome}: a bateria não chegou ao fim\n`, e);
    total++;
  }
}

console.log('\n' + '='.repeat(52));
if (total === 0) {
  console.log('TUDO CERTO — nenhuma falha');
  process.exit(0);
}
console.log(`FALHAS: ${total} — publicação bloqueada`);
process.exit(1);
