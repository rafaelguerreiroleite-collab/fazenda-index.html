#!/usr/bin/env python3
"""Gera os ícones do aplicativo a partir de logo.png.

Por que existe este arquivo: ícone bom não se edita à mão. Se o desenho for
recortado no olho uma vez, ninguém consegue repetir o recorte na próxima vez
que a marca mudar, e a diferença aparece — meio pixel de descentralização é
visível num ícone de 60px na tela de início. Aqui a receita fica escrita, e
rodar de novo dá exatamente o mesmo resultado.

Decisões tomadas, e o motivo de cada uma:

1. MOEDA MAIOR. A versão anterior deixava a moeda branca com 73,8% da largura:
   sobrava verde demais e o desenho ficava tímido no meio do quadrado. Sobe
   para 84% — o ícone passa a ser a marca, não um campo verde com a marca
   dentro.

2. O DESENHO É REDIMENSIONADO UMA VEZ SÓ. A primeira tentativa ampliava o logo
   4x junto com o resto e reduzia tudo no fim. Ficou borrado, e com razão: a
   origem tem 400px, ampliar para 1720 não inventa detalhe nenhum, só espalha
   a borda, e a redução depois não traz de volta o que se perdeu. Aqui o
   bitmap sai de 400 direto para o tamanho final, num único passo. Quem é
   ampliado 4x é só a MÁSCARA redonda, que é geometria e não tem detalhe a
   perder — é dela que vem a borda lisa.

3. OS CANTOS TRANSPARENTES SÃO PREENCHIDOS ANTES. Reduzir um PNG com canto
   transparente mistura o preto de baixo da transparência na borda da moeda e
   deixa uma franja escura. Preenchendo os cantos com a própria cor de fundo
   do logo antes de redimensionar, a borda sai limpa.

4. SEM SOMBRA E SEM DEGRADÊ. A recomendação da Apple é essa, e o aplicativo
   inteiro é verde chapado: ícone com profundidade falsa destoaria da tela que
   ele abre.

5. "any" E "maskable" SEPARADOS. O Android recorta o ícone "maskable" num
   círculo e só garante os 80% centrais. Com a moeda a 84% o anel verde sumiria
   e o recorte entraria no desenho. Então o arquivo maskable é outro, com a
   moeda a 64%, e o manifesto deixa de declarar o mesmo arquivo como as duas
   coisas — que era o que estava errado antes.

Rodar:  python3 ferramentas/gerar-icones.py
"""
from PIL import Image, ImageDraw
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ORIGEM = RAIZ / 'logo.png'

# A marca passou a ser a da logo: preto e branco. O verde #225437 saiu do
# aplicativo inteiro e sai daqui junto — ícone de uma cor e tela de outra é a
# primeira coisa que denuncia um aplicativo malcuidado.
PRETO = (10, 10, 10)        # #0A0A0A
SS = 4                      # superamostragem: desenha 4x maior e reduz

# nome, lado em px, quanto da largura a moeda ocupa
SAIDAS = [
    ('icone-fazenda-js.png', 180, 0.84),   # atalho do iPhone (a squircle só come os cantos)
    ('icon-192.png',         192, 0.84),   # manifesto, purpose "any"
    ('icon-512.png',         512, 0.84),   # manifesto, purpose "any"
    ('icon-maskable-512.png', 512, 0.64),  # manifesto, purpose "maskable" (área segura do Android)
]


def caixa_do_desenho(cinza):
    """Onde o traço branco começa e termina no arquivo de origem.

    A logo antiga era uma MOEDA: um disco claro, e o recorte circular servia.
    A nova é traço branco sobre preto, com o arco "FAZENDA" passando por cima
    do anel — recortar num círculo cortaria o arco fora. Então o enquadramento
    sai da caixa do desenho, e o desenho é colado inteiro.
    """
    return cinza.point(lambda v: 255 if v > 40 else 0).getbbox()


def gerar(traco, lado, fracao):
    """Desenho branco, centrado, ocupando `fracao` da largura, sobre preto.

    A proporção do desenho é preservada: esticar para caber num quadrado
    deixaria o anel oval, e oval num ícone de 60 px na tela de início se vê.
    """
    tela = Image.new('RGB', (lado, lado), PRETO)
    alvo_l = int(round(lado * fracao))
    w, h = traco.size
    alvo_a = int(round(alvo_l * h / w))
    # Máscara ampliada e reduzida num passo só: é geometria do traço, e é dela
    # que vem a borda macia sem borrar o desenho.
    m = traco.resize((alvo_l * SS, alvo_a * SS), Image.LANCZOS).resize((alvo_l, alvo_a), Image.LANCZOS)
    tela.paste(Image.new('RGB', (alvo_l, alvo_a), (255, 255, 255)),
               ((lado - alvo_l) // 2, (lado - alvo_a) // 2), m)
    return tela


def main():
    logo = Image.open(ORIGEM).convert('L')
    if logo.size[0] != logo.size[1]:
        raise SystemExit('logo.png precisa ser quadrado')
    cx = caixa_do_desenho(logo)
    traco = logo.crop(cx)
    for nome, lado, fracao in SAIDAS:
        # Sem canal alpha: o iOS compõe ícone transparente sobre preto, e o
        # resultado é uma moldura preta que ninguém pediu.
        gerar(traco, lado, fracao).save(RAIZ / nome, 'PNG', optimize=True)
        print(f'{nome:24} {lado}x{lado}  desenho {fracao:.0%}')


if __name__ == '__main__':
    main()
