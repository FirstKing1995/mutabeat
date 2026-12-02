# MUTABEAT

Jogo musical psicodélico no navegador. Arraste criaturas alienígenas para as cápsulas do palco, monte o beat em camadas e veja cada uma **mutar** quanto mais tempo toca: Larva, Mutante e Cósmico. Cada forma tem arte e som próprios.

## Como jogar

- Arraste (ou toque) uma criatura da bandeja para uma cápsula.
- Toque numa criatura no palco para ela voltar para a bandeja. Arraste para trocar de lugar.
- O anel embaixo de cada criatura mostra a energia até a próxima mutação (padrão: 3 loops para Mutante, mais 5 para Cósmico; 1 loop = 8 s).
- **Sinergia:** com os 5 tipos de som no palco (Ritmo, Grave, Melodia, Vozes, Efeitos), todos mutam 50% mais rápido.
- **Lendárias:** Olhozão aparece quando 3 criaturas estão na forma Cósmica ao mesmo tempo; Nébula, quando os 5 tipos estão Cósmicos juntos.
- **Transe:** com 5 Cósmicos no palco, o fundo vai para o portal cósmico e entra em transe.
- **Cenário:** o botão de paisagem alterna entre automático, pântano, templo e portal.
- **Gravar:** grava o mix (até 3 min) e baixa o arquivo.
- **Mutadex:** coleção das formas já descobertas (fica salva no navegador).

## Painel admin

`admin.html`: tempo de evolução, bônus de sinergia, volume geral e por criatura, ligar ou desligar criaturas, ouvir cada forma, trocar o som sintetizado por um arquivo (ex.: `som/tumbaloo-1.mp3`, loop de 8 s em 120 BPM), destravar lendárias, zerar a Mutadex e exportar ou importar ajustes.

## Técnica

- HTML, CSS e JS puros (módulos ES), sem build e sem servidor.
- Áudio: Web Audio. As 10 criaturas comuns tocam loops recortados de faixas do Suno, uma faixa própria por criatura (`som/`, 30 arquivos de 8 s em 120 BPM, mesmo tom); as lendárias e o modo "sintetizador" usam `js/sintese.js`. Tudo preso a um relógio único (`js/audio.js`), então qualquer combinação fica no tempo.
- Cenários: três pinturas do Gemini (pântano, templo de cristal, portal cósmico) animadas num shader WebGL (`js/fundo.js`): o céu ondula, a câmera respira com o grave, a galáxia do portal gira, estrelas piscam. Troca sozinho conforme o palco esquenta (ou pelo botão de cenário).
- Criaturas 100% em vetor, desenhadas por código (`js/vetor.js` com o Tumbaloo, `js/criaturas.js` com as outras 11, `js/vetor-base.js` com molas, cordas, olhos, bocas e partículas). Cada uma toca um instrumento de verdade (bateria, bongôs, baixo, tuba, teremim, teclado, microfone, dueto, painel com bola de plasma, toca-discos, batuta e coro): `js/analise.js` lê o loop e tira os golpes, o volume e a altura da nota, e as mãos sobem antes do golpe e descem no tempo. Física leve (squash and stretch, follow-through, antecipação) e 3 formas que evoluem (mais braços, olhos e brilho cósmico).
- Galeria de teste: `demo.html?c=klikka` (cada criatura tocando o seu loop); as miniaturas da bandeja (`img/v/`) saem dela.

## Rodar local

```
python -m http.server 8893
```

e abrir `http://localhost:8893`.
