# Music

Made by Cláudio Drews with Gemini (Google Lyra 4) for this game. All rights reserved: see [the content license](../../LICENSE-CONTENT.md). The originals (MP3, 192 kb/s) are kept outside this repository.
These copies are Opus at 96 kb/s, all brought down to -18 LUFS, so no track is louder than another.

| File | Original | Where it plays |
|---|---|---|
| `theme.ogg` | `abertura-menu-misterio_na_praca.mp3` | Title screen |
| `rain-in-pelotas.ogg` | `chuva_em_pelotas.mp3` | In the game, at random |
| `fatal-midnight.ogg` | `meia_noite_fatal.mp3` | In the game, at random |
| `fog-over-the-paving.ogg` | `neblina_sobre_o_calcamento.mp3` | In the game, at random |
| `grey-christopher.ogg` | `christopher_cinza.mp3` | In the game, at random |
| `interrogation-in-the-shadows.ogg` | `interrogatorio_nas_sombras.mp3` | In the game, at random |
| `night-investigations.ogg` | `investigacoes_noturnas.mp3` | In the game, at random |
| `sinister-moss.ogg` | `musgos-sinistros.mp3` | In the game, at random |
| `the-step.ogg` | `o_passo.mp3` | In the game, at random |
| `ze-midnight-fever.ogg` | `ze-midnight-fever.mp3` | On the walk, while Zé Pilintra dances (from second 12; `square/ze.gd` keeps to its beat) |
| `credits.ogg` | `tela-de-creditos-sombras_no_asfalto.mp3` | Credits |

`scripts/build.js` takes every other `.ogg` here as a track of the game, so a new one only has to be put in
this folder: `ffmpeg -i new.mp3 -map_metadata -1 -af loudnorm=I=-18:TP=-2 -c:a libopus -b:a 96k new.ogg`.
Only the painted game (`npm run build:godot`) has music: the single-file version would grow by 10 MB.
