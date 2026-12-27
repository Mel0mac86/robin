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
| 3 | Materiali PBR (colore, normali, rugosità, occlusione) | `src/photo.js`, `src/textures.js`, `src/materials.js` |
| 4 | Riflesso planare e pozzanghere | `src/render.js` |
| 5 | Materiali emissivi e bloom | `src/world.js`, `src/render.js` |
| 6 | Coni di luce e nebbia bassa | `src/world.js`, `src/materials.js` |
| 7 | Color grading, ACES una volta sola | `src/render.js` |
| 8 | Ombre, contatto, occlusione alla base dei muri | `src/render.js`, `src/world.js` |
| 9 | Camera, campo visivo, galoppo legato alla velocità | `src/game.js`, `src/characters.js` |
| 10 | Tre livelli di qualità scelti in automatico | `src/render.js`, `src/main.js` |

Il pulsante **Misura il costo di ogni effetto** crea la classifica dei pesi sul tuo dispositivo.

## Grafica

Materiali, foglie e oggetti (botti, casse, forziere, massi, tronchi, ceppi) sono fotografie e scansioni di [Poly Haven](https://polyhaven.com), gratuite e con licenza CC0: si possono usare, modificare e distribuire liberamente. Sono incorporate in `robin-hood.html`, che quindi funziona anche senza rete.

- Superfici: cobblestone_floor_04, brown_mud_03, forest_leaves_02, castle_wall_slates, castle_brick_02_red, rough_plaster_broken, old_planks_02, roof_07, thatch_roof_angled, bark_brown_02, pine_bark, medieval_wood, rough_linen
- Vegetazione: island_tree_02, fir_tree_01, jacaranda_tree, grass_medium_01
- Oggetti: wine_barrel_01, wooden_crate_01, treasure_chest, rock_moss_set_01, dead_tree_trunk_02, tree_stump_01

Personaggi, cavalli, case, cielo e luci sono generati dal codice. Oltre alle 10 tecniche: foschia illuminata dalla luna, foglie traslucide, occlusione ambientale a schermo (livelli medio e alto), criniera e coda a ciocche, pieghe degli abiti, finestre piombate, fumo dai camini, foglie che cadono.

Per rigenerare `src/assets`: `python3 scripts/materiali.py <cartella-temporanea>` (servono numpy, scipy, pillow), poi `npm i --no-save meshoptimizer` e `node scripts/modelli.mjs <cartella-temporanea>`.

## Sviluppo

`npm install`, poi `npm run dev`. `npm run build` rigenera `robin-hood.html`.
