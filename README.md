# MUTABEAT

Jogo musical psicodélico no navegador. Arraste criaturas alienígenas para as cápsulas do palco, monte o beat em camadas e veja cada uma **mutar** quanto mais tempo toca: Larva, Mutante e Cósmico. Cada forma tem arte e som próprios.

## Como jogar

- Arraste (ou toque) uma criatura da bandeja para uma cápsula.
- Toque numa criatura no palco para silenciar. Arraste para fora para tirar.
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
- Áudio: Web Audio. As 10 criaturas comuns tocam loops recortados de faixas do Suno (`som/`, 30 arquivos de 8 s em 120 BPM, mesmo tom); as lendárias e o modo "sintetizador" usam `js/sintese.js`. Tudo preso a um relógio único (`js/audio.js`), então qualquer combinação fica no tempo.
- Cenários: três pinturas do Gemini (pântano, templo de cristal, portal cósmico) animadas num shader WebGL (`js/fundo.js`): o céu ondula, a câmera respira com o grave, a galáxia do portal gira, estrelas piscam. Troca sozinho conforme o palco esquenta (ou pelo botão de cenário).
- Animação das criaturas: `js/bichos.js` deforma cada arte numa malha WebGL usando as marcas de `js/rigs.json` (olhos, bocas, tentáculos, braços, asas). Olhos piscam e saltam no tempo, bocas abrem com o volume, e de vez em quando cada criatura faz uma loucura no compasso (pirueta, salto, grito, derreter, espelho, gigante, cabeçada, glitch).
- Criaturas: arte gerada no Gemini em folhas 3x3 e recortada por `tools/recortar.py` (fora deste repositório).

## Rodar local

```
python -m http.server 8893
```

e abrir `http://localhost:8893`.
