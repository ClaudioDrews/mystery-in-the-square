# Mystery in the Square

![Mystery in the Square: the regulars of the square in the rain, a Mi-Go carrying a jar above them and Christopher the dog in front](docs/banner.en.jpg)

### ▶ [Play now in your browser](https://claudiodrews.github.io/mystery-in-the-square/#en)

**No installation. No account. No API key required.** Desktop and phone.

[Jogar em português](https://claudiodrews.github.io/mystery-in-the-square/#pt-BR) · [README em português](README.pt-BR.md) · [Soundtrack](docs/SOUNDTRACK.md)

A noir night in a real square in southern Brazil: rain, fog, jazz, and a crime nobody wants to talk about. Praça Coronel Pedro Osório, in Pelotas, is drawn here in pixel art, its streetlights are going out one by one, and everybody on its benches has an opinion.

Some nights it is a murder. Some nights it is the town's gossip getting out of hand. And some nights there is a flying saucer on the lawn, and the Inspector's only concern is that it has no licence plate.

It is a detective game with a lot of humor, true history, local culture and twists that nobody on the benches saw coming. Not even the man who has been sitting there all night.

**When the last light goes out, the case goes cold.**

<p align="center"><img src="docs/screenshots/rain.jpg" alt="A rainy night around the Fonte das Nereidas, with the regulars of the square and clues on the ground" width="820"></p>

## What waits for you in the square

- **41 cases.** There are 22 crimes to solve by accusing the culprit, and 19 stranger nights with rules of their own. In the crimes, the culprit, the clues and the testimony change from game to game.
- **Humor, served dry.** A doorman who has never seen an umbrella dry. An inspector ready to fine a spaceship. A mafia of notaries that does everything in triplicate. And Seu Ariosto, who never leaves his bench and has a short, enigmatic and slightly rude hint for every step of every case.
- **Twists.** The town is sure it knows who did it. The town is often wrong. We will say no more.
- **Suspects who remember.** What they tell you depends on what they saw, whom they trust and what they are hiding.
- **Three campaigns.** Carmen the fortune-teller, guilty of something as soon as anybody finds out what; the notaries' mafia under the square; and the flying saucer that is officially a balloon. Each has two to four episodes. Solving one leads to the next; if you fail, you can try again.
- **Cases from another time.** The bronze numerals torn off the sundial, a wedding dress smuggled across the border in 1912, a lamplighter found dead in 1913 while the town blamed a snake of fire, and a man who paid for everything in gold, one coin at a time.
- **Special nights.** Dr. Samantha Samman and her toads, the King in Yellow, Dr. Emi's game table, a datacenter that keeps the neighbors in jars, a dream that the whole town had on the same night, and a Valentine's night when two very well-dressed ghosts set out to charm the whole square, and somebody has to charm them back. It turns up by itself on 14 February and on 12 June, Valentine's Day in Brazil.
- **A walk with no crime.** Mystery 0 is only the square at night, with nothing to solve until midnight. Take your time, stop at the monuments and keep an eye on who goes by. Sit down with the regulars and talk about mate, football and old surnames: Cláudio and Lu do not answer alike, so it is another walk with the other one.
- **Rain, fog, pixel art and jazz.** The weather changes from game to game, wet stone and the pond mirror the lamps, and a [noir jazz soundtrack](docs/SOUNDTRACK.md) of eleven tracks keeps you company.
- **Niri.** A tuxedo cat who translates from languages nobody else can read. She charges in advance.

<p align="center"><img src="docs/screenshots/saucer.en.jpg" alt="A flying saucer half buried in the lawn, a man in black beside the fountain, and the Inspector saying: Unregistered vehicle on a green area. I lack the code for that offence. Everyone does." width="820"></p>

## The part that is true

The square, its fountain and the buildings around it exist, and the things you find on the ground tell real stories of Pelotas, [each with its sources](docs/FINDS.md). For instance:

- Where the French fountain stands, there was a pillory first.
- The theatre beside the square closed because of its roof and took sixteen years to open again.
- The town buried a box in honor of its Miss Universe, to be opened fifty years later. Then it forgot. Workers found it by accident, thirty-eight years late.
- There is a club whose real name is *Fica Ahí Pra Ir Dizendo*, "Stay There So You Can Keep Telling". It was founded by Black townspeople who were barred from the other clubs' balls.
- The oldest Brazilian fiction film that can still be watched was made here in 1913. About four and a half minutes of it are left.

On a bench sits, in bronze, the writer João Simões Lopes Neto. Sit beside him and, most nights, he answers in his own words, taken from his books.

## How a case unfolds

Play as Cláudio or play as Lu. At your side goes Christopher, a dog who smells what no one else notices.

1. **Explore.** Talk to whoever is nearby, listen in on conversations and examine the ground.
2. **Follow Christopher.** He finds scents and clues the eye misses.
3. **Question the suspects.** They contradict each other, and sometimes themselves.
4. **Accuse before the blackout.** Use the deduction board or trust your instinct. A wrong accusation costs you dearly.

New here? Choose **Tutorial** on the title screen.

## Play

**[Open the game in your browser](https://claudiodrews.github.io/mystery-in-the-square/#en).** The first visit downloads between 55 and 90 MB, so use Wi-Fi on a phone; after that it opens much faster. It is in English and Brazilian Portuguese, with keyboard, mouse and touch controls.

### Install it on Linux

The installed game has a window of its own, opens without downloading anything, plays its music from the first moment and needs no connection. Get the package for your system from the [latest release](https://github.com/ClaudioDrews/mystery-in-the-square/releases/latest) (64-bit Intel or AMD, about 190 MB):

| System | File | Install, from the folder of the download |
|---|---|---|
| [Omarchy](https://omarchy.org), Arch | `.pkg.tar.zst` | `sudo pacman -U ./mystery-in-the-square-*.pkg.tar.zst` |
| Debian, Ubuntu, Mint | `.deb` | `sudo apt install ./mystery-in-the-square_*.deb` |

Then open **Mystery in the Square** from the application menu. F11 fills the screen.

Curious about where it began? The [original game](https://github.com/ClaudioDrews/mystery-in-the-square-classic), in green terminal style, is still there to play.

## Optional AI dialogue (experimental)

The whole game works without AI. If you want freer conversations, add your own [OpenRouter](https://openrouter.ai/) key in Settings: it stays in your browser, your dialogue is sent to OpenRouter, and the model you choose may cost money. The AI never decides who is guilty.

## License

**The code is open; the story is ours.** The code is under the [MIT license](LICENSE-CODE): study it and build your own mystery on it. The stories, characters, dialogue, art and music are **not**: [all rights reserved](LICENSE-CONTENT.md), and they may not be reproduced or used in other projects without permission. Screenshots and videos of your games are welcome.

The bird recordings and other third-party material keep their own licenses, listed in the [recording credits](src/sounds/README.md) and in the credits of the game, which also name the AI tools used for code, art, research and music.

**For developers:** see the [development notes](docs/DEVELOPMENT.md) to build, test or contribute new cases and translations.

---

*The square is real. The crimes are not. Characters, investigations, accusations and outcomes are fictional and say nothing about real people or events.*
