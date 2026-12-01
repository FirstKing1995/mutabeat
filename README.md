# MUTABEAT

Jogo musical psicodélico no navegador. Arraste criaturas alienígenas para as cápsulas do palco, monte o beat em camadas e veja cada uma **mutar** quanto mais tempo toca: Larva, Mutante e Cósmico. Cada forma tem arte e som próprios.

## Como jogar

- Arraste (ou toque) uma criatura da bandeja para uma cápsula.
- Toque numa criatura no palco para silenciar. Arraste para fora para tirar.
- O anel embaixo de cada criatura mostra a energia até a próxima mutação (padrão: 3 loops para Mutante, mais 5 para Cósmico; 1 loop = 8 s).
- **Sinergia:** com os 5 tipos de som no palco (Ritmo, Grave, Melodia, Vozes, Efeitos), todos mutam 50% mais rápido.
- **Lendárias:** Olhozão aparece quando 3 criaturas estão na forma Cósmica ao mesmo tempo; Nébula, quando os 5 tipos estão Cósmicos juntos.
- **Transe:** com 5 Cósmicos no palco, o fundo entra em transe.
- **Gravar:** grava o mix (até 3 min) e baixa o arquivo.
- **Mutadex:** coleção das formas já descobertas (fica salva no navegador).

## Painel admin

`admin.html`: tempo de evolução, bônus de sinergia, volume geral e por criatura, ligar ou desligar criaturas, ouvir cada forma, trocar o som sintetizado por um arquivo (ex.: `som/tumbaloo-1.mp3`, loop de 8 s em 120 BPM), destravar lendárias, zerar a Mutadex e exportar ou importar ajustes.

## Técnica

- HTML, CSS e JS puros (módulos ES), sem build e sem servidor.
- Áudio: Web Audio. Os 36 loops (12 criaturas x 3 formas) são sintetizados no navegador (`js/sintese.js`), todos em 120 BPM e lá menor, presos a um relógio único (`js/audio.js`), então qualquer combinação fica no tempo.
- Fundo: shader WebGL que reage ao grave do mix (`js/fundo.js`).
- Criaturas: arte gerada no Gemini em folhas 3x3 e recortada por `tools/recortar.py` (fora deste repositório).

## Rodar local

```
python -m http.server 8893
```

e abrir `http://localhost:8893`.
