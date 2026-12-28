# Dialogues of the walk (Mystery 0)

Who says what in the walk, one character at a time. `LIST.md` is the work list: read it first.

## Method

1. Take the next character of `LIST.md`. Send Hermes Agent the brief below, the character's sheet and the approved trees.
2. Check what comes back (see "Checks"). If it is not good, say why and ask again.
3. Save it in the locales (`walk.trees`, both languages), mark it in `LIST.md`, and go on. The Guri do Mate, approved by Claudio, is the model.

## Where things are

- The trees: `walk.trees` in `locales/pt-BR.json` and `locales/en.json`. Each has `greetings`, `start` (the nodes that open a subject) and
  `nodes`: `ask` is the player's line, `text` the answer, `next` how the talk goes on. `ask_lu` and `text_lu` are for Lu as the player.
  `clear` lists the greetings (by number) and subjects that are only true under a clear sky.
- The balloons: `walk` and `en.walk` in `square/lines.json`, whole lists that replace those of the cases on the walk (`line` in `square/bank.gd`).
- The code: `branches` in `src/stroll.js`. The subjects least touched come first, four at a time, and one rumour a night for the pair.
- `tests/stroll.test.js` checks that every line is reached by talking, fits, and works with both players.

Do not touch the scene of Orlanda and Miss Orlanda, nor what people already say of her (`stroll.miss_*`): it is approved.
The other mysteries use the rest of `square/lines.json` and the `talk` texts. Do not change those: the walk has its own.

## Brief for Hermes

The walk has no crime and no blackout. It is a clear, cold November night in Praça Coronel Pedro Osório, Pelotas, today,
from 21:43 to midnight. The player walks about as Cláudio or as Lu, friends and investigators on a night off, with the
schnauzer Christopher, and sits down to talk.

- Curious, picturesque and funny conversations between people who came out to sit in the square. Not a quiz, not a mission.
- The humour is that of the samples: an ordinary question, and a dry, literal or stubborn answer. Not every line is a joke;
  people also just talk, ask something back, lose the thread and come back to it.
- Pelotas: now and then arrogant, provincial, nostalgic or pessimistic, always fond of itself. Damp, sweets, Bra-Pel, big old houses,
  the Laranjal beach, mate, the bus, the neighbours. No tourist-guide speeches.
- Everybody has one voice, and nobody else's. Spoken Portuguese of the place: "tu" with the verb in the third person
  ("tu viu", "tu quer") for most; exceptions are on the sheet.
- The living know what a person of today can know. Historical figures are dead: nobody met Coronel Pedro Osório (died in 1931).
- Ghosts: only where the sheet says so. Nobody explains them.
- No real living people, no politics of parties, nothing sexual, no mockery of religion, race or poverty. No crime, blackout, clue or suspect.
- It must work with Cláudio and with Lu as the player. Where a text would change (gender, name), give the variant.

## The player: Cláudio or Lu

Every option of the player is a line of Cláudio or of Lu, and sounds like them, not like a polite interviewer.

- Both are psychologists, objective and direct, with a sarcastic and sometimes dark humour. They see through people, and say so in few words.
- Neither likes small talk or idle chat. They cut it short, take it literally or turn it into something else.
- Football makes them vague, reticent and monosyllabic ("É." "Pois é." "Hm."), however much the other insists. That is the joke.
- Neither ever drinks mate (they do not trust a thing everybody puts their mouth on), but they do not say why. They decline
  kindly, with wit, and see what the offer is really about. No remarks on hygiene or disease.
- Their sarcasm is intelligent and oblique, never rude. As psychologists they are sensitive to people and to their customs: they do not
  humiliate, scold or run down what matters to somebody. The joke is in what they notice, and is often on themselves.
- Lu is very suspicious: she doubts motives, coincidences and free offers.
- Cláudio is more of a mocker: he pretends to take nonsense seriously, and enjoys it.
- Their lines differ wherever the two would not say the same thing: `ask` is his and `ask_lu` hers. The answer must fit both, or have a `text_lu`.

## Cláudio and Lu with each other

- Lu brings her worries: the weather, the economy, AI, storms, wind, cyclones, crimes in the news, nightmares. Cláudio listens, says it is
  probably nothing or that people exaggerate, and jokes. Lu jokes about her own worries too, and both end up laughing.
- They share the tedium of having to deal with people, above all people with grand ideas.
- Cats. Alecrim (he) and Kali (she) are Lu's, Niri (she) and Milkshake (he) are Cláudio's. Churu, sachets (tuna, lamb, chicken, beef), toys.
- Crimes only as something Lu read or fears in general: never a case of the game, a victim or a suspect.
- Rumours that announce the other mysteries (`mafia_*`, `peixe_*`, `sapos_*`, `nave_*`): the Mafia of the Notaries, the fish-men caught at
  the Z3 colony, a new researcher and her toads, the spaceship Seu Bento is said to have seen. Always hearsay, never confirmed, and nothing
  that gives away a solution, a name or a culprit. This is the only exception to the rule about cases. In the game, one rumour a night at
  most, so that they stay rumours.
- In the tree `lu` the player is always Cláudio, and in `claudio` always Lu, so there is no `ask_lu` or `text_lu`.

## How to call Hermes

`hermes --ignore-rules --provider openrouter -m moonshotai/kimi-k3.1-pro --usage-file FILE -z PROMPT`, about US$0.05 a tree. The default model
(DeepSeek Flash) is cheaper, but its lines for Cláudio and Lu are flat. Look at the usage file: a model that does not exist is
replaced by another without a word.

## Checks

Cláudio and Lu recognisable without the name; valid JSON, every branch leads somewhere, nothing too long; the voice of the sheet; dates and facts; works with both players;
no joke already used by somebody else; funny when read aloud; sounds like talk and not like aphorisms.
