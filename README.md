# Robin Hood, notte a Sherwood

Gioco 3D nel browser (Three.js): cavalca da Sherwood a Nottingham, colpisci guardie e carri delle tasse, dona le monete ai poveri e sconfiggi lo Sceriffo.

**Per giocare:** apri `robin-hood.html` con doppio clic. È un file unico, senza server.

| Comando | Tastiera e mouse | Telefono |
|---|---|---|
| Guida | ← → (o A D) | trascina nella parte sinistra |
| Galoppa, frena | ↑ ↓ (o W S) | trascina su, giù |
| Salta | Spazio | pulsante Salta |
| Arco | tieni premuto e rilascia; `F` mira da solo | tocca a destra |
| Pausa, audio, grafica | Esc, M, P | pulsanti in basso |

## Le 10 tecniche della guida

L'auto è diventata un cavallo, i lampioni lanterne, le auto parcheggiate carri. Ogni effetto si accende e si spegne dal pannello **Grafica**.

| # | Tecnica | Dove |
|---|---|---|
| 1 | Pannello di prova con fps, draw call, triangoli | `src/main.js` |
| 2 | Instancing, seme fisso, blocchi riusati | `src/world.js` |
| 3 | Texture PBR generate su canvas | `src/textures.js`, `src/materials.js` |
| 4 | Riflesso planare e pozzanghere | `src/render.js` |
| 5 | Materiali emissivi e bloom | `src/world.js`, `src/render.js` |
| 6 | Coni di luce e nebbia bassa | `src/world.js`, `src/materials.js` |
| 7 | Color grading, ACES una volta sola | `src/render.js` |
| 8 | Ombre, contatto, occlusione alla base dei muri | `src/render.js`, `src/world.js` |
| 9 | Camera, campo visivo, galoppo legato alla velocità | `src/game.js`, `src/characters.js` |
| 10 | Tre livelli di qualità scelti in automatico | `src/render.js`, `src/main.js` |

Il pulsante **Misura il costo di ogni effetto** crea la classifica dei pesi sul tuo dispositivo.

## Grafica

Tutto è generato dal codice, senza file scaricati né servizi a pagamento. Oltre alle 10 tecniche: foschia illuminata dalla luna, foglie traslucide, occlusione ambientale a schermo (livelli medio e alto), criniera e coda a ciocche, pieghe degli abiti, finestre piombate, fumo dai camini, foglie che cadono.

## Sviluppo

`npm install`, poi `npm run dev`. `npm run build` rigenera `robin-hood.html`.
