# The painted square

This is the Godot 4.7 project that draws Praça Coronel Pedro Osório in the game. The rules, the cases, the
dialogue and the interface are in JavaScript, in `../src`; `link.gd` is the side of the bridge that lives here.

- `npm run build:godot`, from the root of the repository, exports it to the web through `tools/web.sh`.
- `godot --path square` opens it alone, as a free walk: WASD or the arrows walk, Shift runs, E talks, M opens the
  map, R changes the weather, L puts out the next sector and Esc leaves.
- `godot --headless --path square --script check.gd` runs its checks. Add `-- guests`, `-- square`, `-- strange` or
  `-- scenes` for one part.
- `godot --path square --script tools/shots.gd -- OUT_DIR` saves stills.

## Where things are

| Path | What it is |
|---|---|
| `square.gd`, `square.tscn` | The square, the camera and the figures |
| `link.gd` | What the game says, and what it is told back |
| `bank.gd`, `bank/` | Guests and passers-by |
| `lines.json` | What guests and passers-by say in balloons, in both languages; `walk` holds the lists of the walk |
| `guide.gd` | Antônio, who tells about the monuments on the walk |
| `act.gd` | What the scenes of the walk share: stages, talk in balloons, calling the companion |
| `miss.gd` | Orlanda in black, Miss Orlanda in blue, the hearts, and the lambe-lambe who takes her picture |
| `cat.gd` | Niri, the tuxedo cat who translates: her poses, and her eyes in the dark |
| `intern.gd` | The intern of the notaries: his box, the jump, the stamping, and how he behaves beside his bosses |
| `ze.gd` | Zé Pilintra, his dance and the petals |
| `colonel.gd` | The ghost of the Coronel on the walk, and the Exu who comes for him |
| `cast.gd`, `paintings/` | Cláudio, Lu, Christopher and the regulars |
| `strange.gd`, `strange/`, `king.gd` | Nights of the cult and the saucer, and the King in Yellow |
| `scenes.gd`, `scenes/` | Scenery of the campaigns |
| `fireflies.gd` | Fireflies around the pond and over some lawns |
| `fire.gd` | The green fire of the shared dream and whoever dances about it |
| `snake.gd` | The boitatá: whoever is accused turns into it and flees |
| `screening.gd`, `screening/`, `audience.gdshader` | The film on the wall of the Theatro, at the end of "The Last Screening" |
| `cafe.gd`, `cafe/` | The table at the Mercado, at the end of "The croaking" |
| `valentine.gd` | Valentine's night: hearts for lamps, trees and bushes in bloom (`world/flowers.json` has where each flower of a bush stands), strings of warm bulbs over the centre |
| `bow.gd` | Bends a figure: the drooping shoulders of whoever is left behind at the end of Valentine's night |
| `finale.gd`, `finale/` | The two ends of "The datacenter": the three in jars, and Hensen Juan off to Singapore |
| `painting.gd` | What the scenes painted over the square share: `cafe.gd` and `finale.gd` |
| `things/` | Things that lie on the ground |
| `sectors.gd`, `lantern.gd`, `night.gdshaderinc` | Blackouts, lamps and light |
| `world/` | The painted ground, buildings and trees, and the mask of where one can walk; `corner.webp`, the domed corner of a mansion, is laid over `dusk.webp` |

One plan unit is about 2 m and 64 x 32 pixels. Up is the Grande Hotel, down the Theatro Sete de Abril, left the Museu do
Doce and right the Prefeitura. The source sheets from which the sprites were cut are not in this repository.

The front of the Theatro in `screening/theatro.webp` was drawn after a [photograph by Scheridon](https://commons.wikimedia.org/wiki/File:Teatro_Sete_de_Abril_-_Pelotas.jpg) (2026, CC BY 4.0). It and the figures of the film were made with an image model. So were the pictures in `finale/`, and those in `cafe/`, after a photograph of the Mercado Público.
