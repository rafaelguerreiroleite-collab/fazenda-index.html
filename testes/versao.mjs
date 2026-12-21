// OS TRÊS MARCADORES DE VERSÃO SOBEM JUNTOS, E AGORA ALGUÉM COBRA ISSO.
//
// Regra do dono, escrita no CLAUDE.md: "VERSAO em app.js e CACHE em sw.js sobem
// juntos a cada publicação."
//
// ACONTECEU DE VERDADE, na publicação da v130: o `VERSAO` subiu para 130 junto
// com o `CACHE` e com os marcadores das imagens, e depois um `voltar` do teste
// de mutação restaurou um retrato de app.js anterior ao bump — desfazendo
// SOMENTE o VERSAO, porque o retrato era só do app.js. O que foi ao ar era
// exatamente o código que passou na bateria, mas o menu diria "v129" num
// aparelho servindo o cache "fazendajs-v130".
//
// O estrago não é cosmético: o número do menu é como o dono descobre se a
// versão nova chegou no aparelho dele ("Nada mudou" + print do menu foi o
// diálogo de três publicações seguidas). Um número que mente sobre isso
// transforma publicação certa em caça a fantasma.
//
// Nenhuma conferência da bateria olhava para esses marcadores: as 74 baterias
// abrem o aplicativo e medem o que ele faz, e o número da versão não muda nada
// do que ele faz. Esta aqui lê os três ARQUIVOS, que é onde o defeito mora.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { placar } from './placar.mjs';

const RAIZ = resolve(import.meta.dirname, '..');

export default async function () {
  const t = placar('Marcadores de versão');
  const app = await readFile(resolve(RAIZ, 'app.js'), 'utf8');
  const sw = await readFile(resolve(RAIZ, 'sw.js'), 'utf8');
  const html = await readFile(resolve(RAIZ, 'index.html'), 'utf8');

  const mApp = app.match(/^const VERSAO = (\d+);$/m);
  const mSw = sw.match(/^const CACHE = 'fazendajs-v(\d+)';$/m);
  t.conferir('app.js declara a versão', !!mApp, mApp ? mApp[0] : 'não achou "const VERSAO = N;"');
  t.conferir('sw.js declara o cache', !!mSw, mSw ? mSw[0] : "não achou \"const CACHE = 'fazendajs-vN';\"");
  if (!mApp || !mSw) return t.fim([]);

  const versao = Number(mApp[1]);
  const cache = Number(mSw[1]);
  t.conferir('a versão do app e a do cache são a mesma',
    versao === cache, `app.js ${versao} · sw.js ${cache}`);

  // Os marcadores das imagens: são eles que fazem o ícone e a logo novos
  // chegarem no aparelho, e ficaram para trás em três publicações seguidas
  // ("a logo não mudou"). O app.js e o style.css ficam de fora de propósito —
  // o service worker é network-first para arquivo do próprio site, então a
  // versão nova deles chega sem marcador; já a imagem vem do cache.
  const marcas = Array.from(html.matchAll(/([^\s"'=()]+\.(?:png|svg|webp|jpg|jpeg|ico))\?v=(\d+)/gi))
    .map(m => ({ arq: m[1], v: Number(m[2]) }));
  t.conferir('o index.html tem os marcadores das imagens',
    marcas.length >= 7, `${marcas.length} marcador(es)`);
  const atrasadas = marcas.filter(m => m.v !== versao);
  // `marcas.length > 0` junto de propósito: sem ele, apagar todos os
  // marcadores fazia esta linha dizer "ok" com zero imagem conferida —
  // conferidor que passa sem conferir nada é pior do que conferidor nenhum.
  t.conferir('e todos apontam para a versão desta publicação',
    marcas.length > 0 && atrasadas.length === 0,
    atrasadas.length
      ? atrasadas.map(m => `${m.arq}?v=${m.v}`).join(' · ') + ` (deveria ser ${versao})`
      : `${marcas.length} imagem(ns) em ?v=${versao}`);

  return t.fim([]);
}
