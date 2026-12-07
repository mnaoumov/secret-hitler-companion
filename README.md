# Secret Hitler Companion

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/mnaoumov) [![CI](https://img.shields.io/github/actions/workflow/status/mnaoumov/secret-hitler-companion/ci.yml?branch=main&label=CI)](https://github.com/mnaoumov/secret-hitler-companion/actions/workflows/ci.yml) [![License](https://img.shields.io/github/license/mnaoumov/secret-hitler-companion)](https://github.com/mnaoumov/secret-hitler-companion/blob/main/LICENSE)

A companion for a live, in-person game of [Secret Hitler](https://www.secrethitler.com/). Type in
what publicly happened each round; it keeps the government history and works out what the **shuffle**
says about every claim players make about cards nobody else saw.

It runs on one shared screen — cast to a television, or a tablet passed around the table.

<!-- markdownlint-disable MD033 -->

<a href="https://github.com/mnaoumov/secret-hitler-companion/blob/HEAD/images/screenshots/screenshot-desktop-1.png"><img src="images/screenshots/screenshot-desktop-1.png" alt="A saved round: the President and the Chancellor contradict each other, so one of them is lying" width="600"></a>

<details>
<summary>More screenshots</summary>

<div>
<a href="https://github.com/mnaoumov/secret-hitler-companion/blob/HEAD/images/screenshots/screenshot-desktop-2.png"><img src="images/screenshots/screenshot-desktop-2.png" alt="Recording a round: the vote, the enacted law and what each of the two claims" width="600"></a>
<a href="https://github.com/mnaoumov/secret-hitler-companion/blob/HEAD/images/screenshots/screenshot-desktop-3.png"><img src="images/screenshots/screenshot-desktop-3.png" alt="The odds before the vote, with the Analysis switch on" width="600"></a>
<a href="https://github.com/mnaoumov/secret-hitler-companion/blob/HEAD/images/screenshots/screenshot-desktop-4.png"><img src="images/screenshots/screenshot-desktop-4.png" alt="The history, with a conflict marked and the hands to assume for each President" width="600"></a>
<a href="https://github.com/mnaoumov/secret-hitler-companion/blob/HEAD/images/screenshots/screenshot-mobile-1.png"><img src="images/screenshots/screenshot-mobile-1.png" alt="The same round on a phone" width="270"></a>
</div>

</details>

<!-- markdownlint-enable MD033 -->

## What it does

- **Tracks the draw pile for you.** The pile's size is always public; its composition is not, because
  every legislative session discards two unseen cards. So the deck is carried as a distribution, and
  the reshuffle collapses it back to a certainty — the rebuilt pile is exactly the full deck minus
  the face-up tracks.
- **Scores each claim against that deck.** A President claiming FFF from a fresh deck after a Fascist
  policy went up held FFF a quarter of the time — and held a Liberal he chose to discard the other three
  quarters.
- **Proves what can be proved.** Some claims are *forced* (a President who really drew FFF had no
  Liberal to discard, so his Chancellor necessarily received FF). Some are *impossible*. Some pairs of
  claims contradict each other outright, which means one of the two is lying whatever the deck held.
- **Asks the President what he discarded.** That is what makes the Chancellor answerable: the hand
  alone says nothing about the pair that changed hands, so the two seats end up describing the same
  two cards and any disagreement between them is a real one. The Chancellor's own discard needs no
  asking — he held two and one is face up on the table — so it is worked out and shown.
- **Lets you condition on a claim.** Trust or doubt any President's claim and every later round is
  recomputed against that assumption.
- **Survives a reload.** The game in progress — every filed round and the one being entered — is kept
  in the browser, so a casting tab that restarts, a tablet that evicts the page or a redeploy resumes
  where the table left off. **New game** is the way to start over. A private window or blocked storage
  still gives a working app; it just does not remember.
- **Takes a filed round back.** A mis-tapped vote, outcome or claim noticed only after *save round* is
  one **Undo round** away, confirmed by a second tap: the round goes back into the form with every
  answer, refusal and presidential power it held, to be corrected and saved again. Tap it again to take
  back the round before.

## What it deliberately does not do

It knows nothing about roles and holds no secret information — it only ever stores what the whole
table already heard. So it cannot tell you who is Hitler, it cannot leak anything, and it is
table-legal by construction.

It also does not guess at people. There are no behavioural priors, no "probability this player is a
fascist". Every number comes from the shuffle and from what is logically forced, and where a human
*choice* is involved that the shuffle cannot speak to, the display says so rather than inventing a
number.

## Usage

```bash
npm install
npm run dev       # builds, watches and serves on http://127.0.0.1:4173/
```

For a deployable copy, `npm run build` writes a minified static `dist/` that any static file server
can host. There is no server side and no build-time configuration: the page references its script and
stylesheet relatively, so the same `dist/` works at a domain root, under a sub-path, or opened from
disk.

## Deployment

Pushing to `main` publishes to GitHub Pages at
<https://mnaoumov.dev/secret-hitler-companion/>, but only after the full check job passes — a
site the table is reading mid-game should never be updated by a broken build.

The workflow is the `deploy` job in [`.github/workflows/ci.yml`](.github/workflows/ci.yml). It needs
**Settings -> Pages -> Build and deployment -> Source: GitHub Actions** set once on the repository;
no secrets or tokens are involved.

A round is entered in the order it happens: the Chancellor is nominated, the table votes, and once
the vote is confirmed the outcome and the claims open up — the enacted policy (or a veto, once five
Fascist policies are up), then what the Chancellor says he received, then what the President says he
drew and discarded. The claims are optional; a government is free to say nothing.

## Development

See [AGENTS.md](AGENTS.md) for the model, the architecture, and the rules verification notes.

```bash
npm run test           # unit tests: the engine, and the interface in jsdom
npm run test:coverage  # the same, failing below 100% coverage
npm run lint           # eslint
npm run format:check   # dprint
npm run build:compile  # tsc
npm run check:dependencies  # npm audit advisories and npm install warnings
```

## See also

| Project | Features | How `Secret Hitler Companion` differs |
| --- | --- | --- |
| [`Claim Tracker & Odds Calculator For secrethitler.io`](https://github.com/rlnd89/SecretHitler) | Tracks player claims during an online game on secrethitler.io; live draw probabilities; a Jupyter notebook | Same goal, for the online game: this one follows a game played in person at one table; adds forced and impossible verdicts, and contradictions between two players' claims |
| [`Secret Hitler Companion`](https://github.com/TimothyHadfield/secret-hitler-companion) | Seats the players; records governments, powers, term limits, veto and chaos; hypergeometric odds of each President's claimed hand; a per-round lie modifier; an estimate of each player's chance of being a Fascist; statistics and replays across games; undo, and the game kept across a reload; optional accounts, online play and night narration | Same goal: a companion for an in-person game; models no roles or behaviour, only the shuffle and what is logically forced; shows a choice-free and a coin-flip reading of each claim side by side; asks the President what he discarded; keeps no statistics across games and has no accounts |
| [`Secret Hitler Game Tracker & Analytics`](https://github.com/ataekren/SecretHitlerTracker) | Records finished matches; an ELO leaderboard; per-player and duo statistics; checks each match's role setup against the rules | Different scope: tracks results across many matches; this one follows a single game round by round and analyses its claims |
| [`secret-hitler-calculator`](https://github.com/Assafbs/secret-hitler-calculator) | The probability of each three-card draw for a deck composition you assume | Covers part of it: this one derives the deck's composition from the record of the game instead of taking it as an assumption, and scores claims against it |
| [`SecretHitlerProbability`](https://github.com/randomnumb/SecretHitlerProbability) | An R Shiny app; the probability of each three-card hand given the cards on the board and in the discard pile | Covers part of it: this one keeps the government history, follows the reshuffle, and gives each claim a verdict |

Last searched for similar projects on 2026-11-27.

## Support

<!-- markdownlint-disable MD033 -->

<a href="https://www.buymeacoffee.com/mnaoumov" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="60" width="217"></a>

<!-- markdownlint-enable MD033 -->

### Filing an issue (for AI agents and humans)

Open issues through the [issue forms](https://github.com/mnaoumov/secret-hitler-companion/issues/new/choose), not as blank issues.

Filing from the CLI or the API (`gh issue create --body`, or an AI agent filing for you) skips the form, and `gh issue create --template` cannot load an issue form. In that case, open the matching form in [`.github/ISSUE_TEMPLATE/`](https://github.com/mnaoumov/secret-hitler-companion/tree/HEAD/.github/ISSUE_TEMPLATE), copy every field as a `### <label>` heading in the form's order, and fill in each one. Always state the version you used and your operating system.

## License

[MIT](LICENSE)

Secret Hitler itself is by Mike Boxleiter, Tommy Maranges and Mac Schubert, licensed
CC BY-NC-SA 4.0. This is an independent companion tool and ships none of the game's assets.
