import {
  afterEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

/*
 * The interface is one module with its state at module level, rendered into `#app` the moment it is
 * imported. Each test therefore gets a fresh document and a fresh copy of the module, and drives it
 * the way the table does: by tapping buttons.
 */

interface RoundParams {
  readonly chancellor: string;
  readonly chancellorClaim?: string | undefined;
  readonly discard?: string | undefined;
  readonly enact?: string | undefined;
  readonly isElected?: boolean;
  readonly presidentClaim?: string | undefined;
}

let root: HTMLElement;

afterEach(() => {
  vi.restoreAllMocks();
  // The game is kept in browser storage across a reload, which here would mean across tests.
  localStorage.clear();
});

function buttonText(button: HTMLButtonElement): string {
  return (button.firstElementChild?.tagName === 'SPAN' && button.classList.contains('vote')
    ? button.firstElementChild.textContent
    : button.textContent).trim();
}

function findButton(text: string, scope: ParentNode = root): HTMLButtonElement {
  const button = findButtons(text, scope)[0];

  if (!button) {
    throw new Error(`No button "${text}" in ${scope instanceof HTMLElement ? scope.className : 'the document'}.`);
  }

  return button;
}

function findButtons(text: string, scope: ParentNode = root): HTMLButtonElement[] {
  return [...scope.querySelectorAll('button')].filter((button) => buttonText(button) === text);
}

function findField(label: string): HTMLElement {
  const field = [...root.querySelectorAll<HTMLElement>('.field')]
    .find((candidate) => candidate.querySelector('.field__label')?.textContent.trim() === label);

  if (!field) {
    throw new Error(`No field "${label}".`);
  }

  return field;
}

function hasField(label: string): boolean {
  return [...root.querySelectorAll<HTMLElement>('.field')]
    .some((candidate) => candidate.querySelector('.field__label')?.textContent.trim() === label);
}

function inField(label: string, text: string): HTMLButtonElement {
  return findButton(text, findField(label));
}

function missing(): string {
  return root.querySelector('.entry__missing, .entry__ready')?.textContent ?? '';
}

function nominate(seat: string): void {
  tap(inField('Chancellor', seat));
}

function playRound(params: RoundParams): void {
  nominate(params.chancellor);
  voteAll(params.isElected ?? true);

  if (params.isElected === false) {
    return;
  }

  if (params.enact !== undefined) {
    tap(inField('Law enacted', params.enact));
  }

  if (params.chancellorClaim !== undefined) {
    tap(inField('Chancellor claims received laws', params.chancellorClaim));
  }

  if (params.presidentClaim !== undefined) {
    tap(inField('President claims received laws', params.presidentClaim));
  }

  if (params.discard !== undefined) {
    tap(inField('President claims discarded law', params.discard));
  }
}

function save(): void {
  tap(findButton('save round'));
}

async function start(html = '<div id="app"></div>'): Promise<void> {
  document.body.innerHTML = html;
  vi.resetModules();
  // eslint-disable-next-line no-restricted-syntax -- The module renders on import and keeps its state at module level, so each test re-evaluates a fresh copy.
  await import('./main.ts');
  root = document.querySelector<HTMLElement>('#app') ?? document.body;
}

async function startGame(seatCount = 5): Promise<void> {
  await start();
  tap(findButton(String(seatCount)));
  tap(findButton('Start game'));
}

function tap(button: HTMLButtonElement): void {
  if (button.disabled) {
    throw new Error(`Button "${buttonText(button)}" is disabled: ${button.title}`);
  }

  button.click();
}

function pageText(): string {
  return root.textContent;
}

function voteAll(isJa: boolean): void {
  const field = findField('Votes for the government');

  for (const button of [...field.querySelectorAll<HTMLButtonElement>('button.vote')]) {
    const seat = buttonText(button);

    if (button.disabled) {
      continue;
    }

    tap(findButton(seat, findField('Votes for the government')));

    if (!isJa) {
      tap(findButton(seat, findField('Votes for the government')));
    }
  }

  tap(findButton('vote done'));
}

describe('loading', () => {
  it('renders nothing when the page has no app root', async () => {
    await start('<main></main>');

    expect(document.body.innerHTML).toBe('<main></main>');
  });

  it('opens on the setup screen', async () => {
    await start();

    expect(root.querySelector('.setup')).not.toBeNull();
    expect(findButton('5').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('setup', () => {
  it('adds and drops seats, keeping the names already typed', async () => {
    await start();
    const firstName = root.querySelector<HTMLInputElement>('.setup__name');
    expect(firstName).not.toBeNull();

    if (firstName) {
      firstName.value = 'Ann';
      firstName.dispatchEvent(new Event('input'));
    }

    tap(findButton('7'));
    expect(root.querySelectorAll('.setup__seat')).toHaveLength(7);
    tap(findButton('6'));
    expect(root.querySelectorAll('.setup__seat')).toHaveLength(6);
    expect(root.querySelector<HTMLInputElement>('.setup__name')?.value).toBe('Ann');
  });

  it('moves a seat along the table', async () => {
    await start();
    const moves = [...root.querySelectorAll<HTMLButtonElement>('button.move')];

    expect(moves[0]?.disabled).toBe(true);
    expect(moves.at(-1)?.disabled).toBe(true);

    tap(moves[1] ?? findButton('missing'));

    const names = [...root.querySelectorAll<HTMLInputElement>('.setup__name')].map((input) => input.value);
    expect(names.slice(0, 2)).toEqual(['Player 2', 'Player 1']);
  });

  it('starts the game with the first seat as President', async () => {
    await startGame();

    expect(root.querySelector('.seat.is-president')?.textContent).toBe('Player 1');
    expect(missing()).toBe('Pick the Chancellor');
  });
});

describe('a round', () => {
  it('works down the form in the order the round happens', async () => {
    await startGame();

    expect(inField('Votes for the government', 'P1').disabled).toBe(true);
    nominate('P2');
    expect(missing()).toBe('5 still to vote');

    function vote(): HTMLButtonElement {
      return inField('Votes for the government', 'P3');
    }

    tap(vote());
    expect(vote().getAttribute('aria-pressed')).toBe('true');
    tap(vote());
    expect(vote().textContent).toContain('✗');
    tap(vote());
    expect(vote().textContent).toContain('·');

    voteAll(true);
    expect(missing()).toBe('Which law was enacted?');
    expect(inField('Chancellor claims received laws', 'FF').disabled).toBe(true);

    tap(inField('Law enacted', 'Fascist'));
    expect(missing()).toBe('What does the Chancellor say?');
    expect(inField('President claims received laws', 'FFF').disabled).toBe(true);

    tap(inField('Chancellor claims received laws', 'FF'));
    expect(pageText()).toContain('so he discarded the Fascist law');
    expect(missing()).toBe('What does the President say?');

    tap(inField('President claims received laws', 'FFL'));
    expect(missing()).toBe('What does the President say he discarded?');

    tap(inField('President claims discarded law', 'Liberal'));
    expect(pageText()).toContain('so he says he passed FF');
    expect(missing()).toBe('ready');

    save();

    expect(root.querySelector('.seat.is-president')?.textContent).toBe('Player 2');
    expect(findButton('History 1').disabled).toBe(false);
  });

  it('confirms and reopens a vote', async () => {
    await startGame();
    nominate('P2');
    voteAll(true);
    expect(findButton('reopen').getAttribute('aria-pressed')).toBe('true');
    tap(findButton('reopen'));
    expect(missing()).toBe('Confirm the vote');
  });

  it('clears a nomination when the same seat is tapped again', async () => {
    await startGame();
    nominate('P2');
    nominate('P2');
    expect(missing()).toBe('Pick the Chancellor');
  });

  it('records a rejected government and advances the tracker', async () => {
    await startGame();
    playRound({ chancellor: 'P2', isElected: false });

    expect(root.querySelector('.panel__heading')?.textContent).toBe('Round 1 — rejected');
    expect(pageText()).toContain('rejected — the tracker advances');
    save();

    expect(root.querySelectorAll('.pip--tracker')).toHaveLength(1);
  });

  it('asks the populace for the top card on the third rejection', async () => {
    await startGame();
    playRound({ chancellor: 'P3', isElected: false });
    save();
    playRound({ chancellor: 'P3', isElected: false });
    save();
    playRound({ chancellor: 'P4', isElected: false });

    expect(missing()).toBe('Which law came off the top?');
    tap(inField('Off the top', 'Liberal'));
    tap(inField('Off the top', 'Liberal'));
    expect(missing()).toBe('Which law came off the top?');
    tap(inField('Off the top', 'Fascist'));
    save();

    expect(root.querySelectorAll('.pip--fascist')).toHaveLength(1);
    expect(root.querySelectorAll('.pip--tracker')).toHaveLength(0);
  });

  it('records refusals and lets them be withdrawn', async () => {
    await startGame();
    playRound({ chancellor: 'P2', enact: 'Liberal' });

    function refusal(label: string): HTMLButtonElement {
      return inField(label, 'Refused to answer');
    }

    expect(refusal('President claims received laws').disabled).toBe(true);
    tap(refusal('Chancellor claims received laws'));
    expect(missing()).toBe('What does the President say?');
    tap(refusal('Chancellor claims received laws'));
    expect(missing()).toBe('What does the Chancellor say?');
    tap(refusal('Chancellor claims received laws'));

    tap(refusal('President claims received laws'));
    expect(missing()).toBe('ready');
    tap(inField('President claims received laws', 'FLL'));
    expect(missing()).toBe('What does the President say he discarded?');
    tap(refusal('President claims discarded law'));
    expect(missing()).toBe('ready');
    tap(inField('President claims discarded law', 'Fascist'));
    tap(inField('President claims discarded law', 'Fascist'));
    expect(missing()).toBe('What does the President say he discarded?');
  });
});

function fascistRound(chancellor: string): void {
  playRound({ chancellor, chancellorClaim: 'FF', discard: 'Liberal', enact: 'Fascist', presidentClaim: 'FFL' });
}

function liberalRound(chancellor: string): void {
  playRound({ chancellor, chancellorClaim: 'LL', discard: 'Fascist', enact: 'Liberal', presidentClaim: 'FLL' });
}

function openHistory(): void {
  const button = [...root.querySelectorAll('button')].find((candidate) => candidate.textContent.startsWith('History '));
  tap(button ?? findButton('History'));
}

function reviewRound(roundNumber: number): void {
  openHistory();
  tap(root.querySelectorAll<HTMLButtonElement>('.history__summary')[roundNumber - 1] ?? findButton('missing'));
}

function toggleAnalysis(): void {
  tap(findButton('Analysis'));
}

describe('the analysis switch', () => {
  it('shows the odds while the vote is open', async () => {
    await startGame();
    expect(root.querySelector('.panel--readout')).toBeNull();
    expect(findButton('Analysis').title).toBe('let the app count the deck — everyone sees the same numbers');

    toggleAnalysis();
    expect(findButton('Analysis').title).toBe('hide the odds and the pile again');
    expect(pageText()).toContain('What the shuffle says');
    expect(pageText()).toContain('11F 6L');
    expect(pageText()).toContain('known exactly');
    expect(pageText()).toContain('Taking the top law after 3 failed government votes');

    toggleAnalysis();
    expect(root.querySelector('.panel--readout')).toBeNull();
  });

  it('waits for the outcome before scoring anything', async () => {
    await startGame();
    toggleAnalysis();
    playRound({ chancellor: 'P2' });

    expect(pageText()).toContain('Record what the government did');
  });

  it('scores both claims once they are in', async () => {
    await startGame();
    toggleAnalysis();
    playRound({ chancellor: 'P2', chancellorClaim: 'FF', discard: 'Liberal', enact: 'Fascist', presidentClaim: 'FFL' });

    expect(pageText()).toContain('President claims FFL — what he really held:');
    expect(pageText()).toContain('Chancellor claims FF');
    expect(pageText()).toContain('Who this government looks like');
    expect(root.querySelector('tr.is-claimed')?.textContent).toContain('FFL');
  });

  it('calls a forced pair forced', async () => {
    await startGame();
    toggleAnalysis();
    playRound({ chancellor: 'P2', chancellorClaim: 'FF', enact: 'Fascist', presidentClaim: 'FFF' });
    save();
    reviewRound(1);

    expect(pageText()).toContain('Round 1 — the shuffle');
    expect(root.querySelector('.verdict')?.textContent).toBe('forced');
    expect(pageText()).toContain('forced by the President\'s own claim');
  });

  it('gives a range for a pair the President chose', async () => {
    await startGame();
    toggleAnalysis();
    playRound({ chancellor: 'P2', chancellorClaim: 'FL', enact: 'Fascist' });

    expect(root.querySelector('.verdict')?.textContent).toBe('possible');
    expect(pageText()).toMatch(/between \d+\.\d% and \d+\.\d%/u);
  });

  it('explains a pair that cannot produce the law on the table', async () => {
    await startGame();
    toggleAnalysis();
    playRound({ chancellor: 'P2', chancellorClaim: 'LL', enact: 'Fascist' });

    expect(root.querySelector('.verdict')?.textContent).toBe('impossible');
    expect(pageText()).toContain('holding LL he had no Fascist law to enact');
    expect(pageText()).toContain('Player 2 (The Chancellor) is lying');
  });

  it('explains a pair that cannot follow from the President\'s claim', async () => {
    await startGame();
    toggleAnalysis();
    playRound({ chancellor: 'P2', chancellorClaim: 'FL', enact: 'Fascist', presidentClaim: 'FFF' });
    save();
    reviewRound(1);

    expect(pageText()).toContain('this cannot follow from the President\'s claim');
    expect(pageText()).toContain('One of them is lying');
  });

  it('blames the pile when the pile cannot supply the pair', async () => {
    await startGame();
    toggleAnalysis();

    for (const chancellor of ['P3', 'P4', 'P5']) {
      playRound({ chancellor, chancellorClaim: 'LL', enact: 'Liberal', presidentClaim: 'LLL' });
      save();
    }

    playRound({ chancellor: 'P1', chancellorClaim: 'LL', enact: 'Liberal' });

    expect(pageText()).toContain('the draw pile cannot supply this');
  });
});
describe('the history', () => {
  it('stays shut until a round is filed', async () => {
    await startGame();

    expect(findButton('History 0').disabled).toBe(true);
    expect(findButton('History 0').title).toBe('nothing recorded yet');
  });

  it('lists each round with its seats, claims, votes and outcome', async () => {
    await startGame();
    fascistRound('P3');
    save();
    playRound({ chancellor: 'P4', isElected: false });
    save();
    openHistory();

    const cards = [...root.querySelectorAll('.history__round')];
    expect(cards).toHaveLength(2);
    expect(cards[0]?.textContent).toContain('#1');
    expect(cards[0]?.textContent).toContain('P1/P3');
    expect(cards[0]?.textContent).toContain('\u2212L');
    expect(cards[1]?.textContent).toContain('\u2717\u2717\u2717\u2717\u2717');
    expect(cards[1]?.textContent).toContain('???');
    expect(cards[1]?.classList.contains('history__round--latest')).toBe(true);
    expect(root.querySelector('.history__votes')?.getAttribute('title')).toContain('Player 1 ja');
  });

  it('closes from its button and from the scrim', async () => {
    await startGame();
    fascistRound('P3');
    save();

    openHistory();
    tap(findButton('close', root.querySelector('.history') ?? root));
    expect(root.querySelector('.overlay')).toBeNull();

    openHistory();
    tap(root.querySelector<HTMLButtonElement>('.overlay__scrim') ?? findButton('missing'));
    expect(root.querySelector('.overlay')).toBeNull();
  });

  it('reviews a round and comes back to the current one', async () => {
    await startGame();
    toggleAnalysis();
    fascistRound('P3');
    save();
    reviewRound(1);

    expect(pageText()).toContain('Round 1 — the shuffle');
    tap(findButton('back to current'));
    expect(pageText()).toContain('What the shuffle says');

    reviewRound(1);
    reviewRound(1);
    expect(pageText()).toContain('What the shuffle says');
  });

  it('marks a conflict and a weird play', async () => {
    await startGame();
    playRound({ chancellor: 'P3', chancellorClaim: 'LL', discard: 'Fascist', enact: 'Fascist', presidentClaim: 'FLL' });
    save();
    // FLL under a Fascist law leaves only the Liberal to discard, so the app fills it in.
    playRound({ chancellor: 'P4', chancellorClaim: 'FL', enact: 'Fascist', presidentClaim: 'FLL' });
    save();
    openHistory();

    const cards = [...root.querySelectorAll('.history__round')];
    expect(cards[0]?.querySelector('.mark--conflict')).not.toBeNull();
    expect(cards[0]?.classList.contains('history__round--flagged')).toBe(true);
    expect(cards[1]?.querySelector('.mark--weird')).not.toBeNull();
    expect(cards[1]?.classList.contains('history__round--weird')).toBe(true);
  });

  it('narrows what a President drew with the assumption toggles', async () => {
    await startGame();
    toggleAnalysis();
    fascistRound('P3');
    save();
    openHistory();

    function toggles(): HTMLButtonElement[] {
      return [...root.querySelectorAll<HTMLButtonElement>('.history__assume button')];
    }

    expect(toggles().map((toggle) => toggle.textContent)).toEqual(['FFF', 'FFL', 'FLL']);
    expect(toggles()[1]?.classList.contains('is-claimed')).toBe(true);
    expect(toggles()[1]?.title).toBe('what the President claimed');
    expect(toggles().map((toggle) => toggle.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);

    tap(toggles()[0] ?? findButton('missing'));
    expect(toggles().map((toggle) => toggle.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'false']);
    tap(toggles()[2] ?? findButton('missing'));
    expect(toggles().map((toggle) => toggle.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'true']);
    tap(toggles()[2] ?? findButton('missing'));
    tap(toggles()[0] ?? findButton('missing'));
    tap(toggles()[1] ?? findButton('missing'));
    expect(toggles().map((toggle) => toggle.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'true']);
  });

  it('marks a stretch of rounds that cannot all be true, and settles rounds before a reshuffle', async () => {
    await startGame();
    toggleAnalysis();

    for (const chancellor of ['P3', 'P4', 'P5']) {
      playRound({ chancellor, chancellorClaim: 'LL', enact: 'Liberal', presidentClaim: 'LLL' });
      save();
    }

    expect(pageText()).toContain('no composition of the pile fits the record');
    openHistory();
    expect(root.querySelectorAll('.mark--impossible')).toHaveLength(3);
  });
});

describe('a dossier', () => {
  it('opens from the players bar, renames and closes', async () => {
    await startGame();
    fascistRound('P3');
    save();

    tap(findButton('P3: Player 3'));
    expect(pageText()).toContain('Chancellor #1 \u2192 Fascist law');
    expect(pageText()).toContain('default name');

    tap(findButton('Rename'));
    const input = root.querySelector<HTMLInputElement>('.dossier__rename');
    expect(input?.value).toBe('Player 3');

    if (input) {
      input.value = 'Cid';
      input.dispatchEvent(new Event('input'));
    }

    tap(findButton('done'));
    expect(findButton('P3: Cid')).toBeDefined();
    expect(pageText()).not.toContain('default name');

    tap(findButton('close', root.querySelector('.dossier') ?? root));
    expect(root.querySelector('.dossier')).toBeNull();
  });

  it('says when a player has not governed, and toggles from the chip', async () => {
    await startGame();
    playRound({ chancellor: 'P2', isElected: false });
    save();

    tap(findButton('P2: Player 2'));
    expect(pageText()).toContain('No governments yet');
    tap(findButton('P2: Player 2'));
    expect(root.querySelector('.dossier')).toBeNull();
  });

  it('treats a cleared name as the default one', async () => {
    await startGame();
    tap(findButton('P1: Player 1'));
    tap(findButton('Rename'));
    const input = root.querySelector<HTMLInputElement>('.dossier__rename');

    if (input) {
      input.value = '  ';
      input.dispatchEvent(new Event('input'));
    }

    tap(findButton('done'));
    expect(findButton('P1: Player 1')).toBeDefined();
    expect(pageText()).toContain('default name');
  });
});

describe('a new game', () => {
  it('goes straight back to setup before anything is filed', async () => {
    await startGame();
    tap(findButton('New game'));

    expect(root.querySelector('.setup')).not.toBeNull();
  });

  it('asks before discarding filed rounds', async () => {
    await startGame();
    fascistRound('P3');
    save();

    tap(findButton('New game'));
    tap(findButton('keep playing'));
    expect(root.querySelector('.setup')).toBeNull();

    tap(findButton('New game'));
    tap(findButton('Discard this game'));
    expect(root.querySelector('.setup')).not.toBeNull();
  });
});

describe('undoing a round', () => {
  function isPressed(button: HTMLButtonElement): boolean {
    return button.getAttribute('aria-pressed') === 'true';
  }

  it('is not offered before a round is filed', async () => {
    await startGame();

    expect(findButtons('Undo round')).toHaveLength(0);
  });

  it('asks first, then puts the round back into the form to be corrected', async () => {
    await startGame();
    fascistRound('P3');
    save();
    expect(root.querySelectorAll('.pip--fascist')).toHaveLength(1);

    tap(findButton('Undo round'));
    tap(findButton('keep it'));
    expect(root.querySelectorAll('.pip--fascist')).toHaveLength(1);

    tap(findButton('Undo round'));
    tap(findButton('Take back round 1'));
    expect(root.querySelectorAll('.pip--fascist')).toHaveLength(0);
    expect(findButtons('Undo round')).toHaveLength(0);
    expect(isPressed(inField('Chancellor', 'P3'))).toBe(true);
    expect(isPressed(inField('Law enacted', 'Fascist'))).toBe(true);
    expect(isPressed(inField('President claims discarded law', 'Liberal'))).toBe(true);
    expect(missing()).toBe('ready');

    tap(inField('Law enacted', 'Liberal'));
    tap(inField('Chancellor claims received laws', 'LL'));
    tap(inField('President claims received laws', 'FLL'));
    tap(inField('President claims discarded law', 'Fascist'));
    save();
    expect(root.querySelectorAll('.pip--fascist')).toHaveLength(0);
    expect(root.querySelectorAll('.pip--liberal')).toHaveLength(1);
  });

  it('takes rounds back one at a time, latest first', async () => {
    await startGame();
    fascistRound('P3');
    save();
    playRound({ chancellor: 'P4', isElected: false });
    save();

    tap(findButton('Undo round'));
    tap(findButton('Take back round 2'));
    expect(isPressed(inField('Chancellor', 'P4'))).toBe(true);
    expect(missing()).toBe('ready');

    tap(findButton('Undo round'));
    tap(findButton('Take back round 1'));
    expect(isPressed(inField('Chancellor', 'P3'))).toBe(true);
  });

  it('cannot be armed together with a new game', async () => {
    await startGame();
    fascistRound('P3');
    save();

    tap(findButton('Undo round'));
    tap(findButton('New game'));
    expect(findButtons('Take back round 1')).toHaveLength(0);
    expect(findButtons('Discard this game')).toHaveLength(1);

    tap(findButton('Undo round'));
    expect(findButtons('Discard this game')).toHaveLength(0);
    expect(findButtons('Take back round 1')).toHaveLength(1);
  });

  it('keeps the answers a player refused, refused', async () => {
    await startGame();
    playRound({ chancellor: 'P3', enact: 'Fascist' });
    tap(inField('Chancellor claims received laws', 'Refused to answer'));
    tap(inField('President claims received laws', 'Refused to answer'));
    save();
    playRound({ chancellor: 'P4', chancellorClaim: 'FF', enact: 'Fascist', presidentClaim: 'FFL' });
    tap(inField('President claims discarded law', 'Refused to answer'));
    save();

    tap(findButton('Undo round'));
    tap(findButton('Take back round 2'));
    expect(isPressed(inField('President claims discarded law', 'Refused to answer'))).toBe(true);
    expect(missing()).toBe('ready');

    tap(findButton('Undo round'));
    tap(findButton('Take back round 1'));
    expect(isPressed(inField('Chancellor claims received laws', 'Refused to answer'))).toBe(true);
    expect(isPressed(inField('President claims received laws', 'Refused to answer'))).toBe(true);
    expect(missing()).toBe('ready');
  });

  it('takes the power back with the round that granted it', async () => {
    await startGame(7);
    fascistRound('P3');
    save();
    fascistRound('P4');
    tap(inField('Investigate', 'P5'));
    tap(inField('President claims that investigated player belongs to', 'Refused to answer'));
    save();

    tap(findButton('Undo round'));
    tap(findButton('Take back round 2'));
    expect(isPressed(inField('Investigate', 'P5'))).toBe(true);
    expect(isPressed(inField('President claims that investigated player belongs to', 'Refused to answer'))).toBe(true);
    expect(missing()).toBe('ready');

    tap(inField('President claims that investigated player belongs to', 'Liberal party'));
    save();
    tap(findButton('Undo round'));
    tap(findButton('Take back round 2'));
    expect(isPressed(inField('President claims that investigated player belongs to', 'Liberal party'))).toBe(true);
  });

  it('brings a peek back as said, or as refused', async () => {
    await startInTheZone();

    tap(findButton('Undo round'));
    tap(findButton('Take back round 3'));
    expect(isPressed(inField('Peek says', 'FFL'))).toBe(true);

    tap(inField('Peek says', 'Refused to answer'));
    save();
    tap(findButton('Undo round'));
    tap(findButton('Take back round 3'));
    expect(isPressed(inField('Peek says', 'Refused to answer'))).toBe(true);
    expect(missing()).toBe('ready');
  });

  it('takes back the round that ended the game', async () => {
    await startInTheZone();
    playRound({ chancellor: 'P1' });
    tap(inField('Is Hitler?', 'IS HITLER'));
    save();
    expect(pageText()).toContain('Fascist team won');

    tap(findButton('Undo round'));
    tap(findButton('Take back round 4'));
    expect(pageText()).not.toContain('Fascist team won');
    expect(isPressed(inField('Is Hitler?', 'IS HITLER'))).toBe(true);
    tap(inField('Is Hitler?', 'not Hitler'));
    expect(missing()).toBe('Which law was enacted?');
  });
});

describe('a reload', () => {
  it('resumes the game where the table left it, mid-round', async () => {
    await startGame();
    toggleAnalysis();
    fascistRound('P3');
    save();
    fascistRound('P4');
    save();
    playRound({ chancellor: 'P5', enact: 'Fascist' });
    tap(inField('Chancellor claims received laws', 'Refused to answer'));
    tap(inField('President claims received laws', 'FFF'));
    tap(inField('Peek says', 'FLF'));
    const before = missing();

    await start();

    expect(root.querySelector('.setup')).toBeNull();
    expect(root.querySelectorAll('.pip--fascist')).toHaveLength(2);
    expect(findButton('History 2').disabled).toBe(false);
    expect(findButton('Analysis').getAttribute('aria-pressed')).toBe('true');
    expect(inField('Chancellor', 'P5').getAttribute('aria-pressed')).toBe('true');
    expect(inField('Chancellor claims received laws', 'Refused to answer').getAttribute('aria-pressed')).toBe('true');
    expect(inField('Peek says', 'FLF').getAttribute('aria-pressed')).toBe('true');
    expect(missing()).toBe(before);
  });

  it('comes back with the history closed', async () => {
    await startGame();
    fascistRound('P3');
    save();
    openHistory();

    await start();

    expect(root.querySelector('.overlay')).toBeNull();
    expect(findButton('History 1').disabled).toBe(false);
  });

  it('keeps a discarded game discarded, and the seats as they were', async () => {
    await startGame(6);
    fascistRound('P3');
    save();
    tap(findButton('New game'));
    tap(findButton('Discard this game'));

    await start();

    expect(root.querySelector('.setup')).not.toBeNull();
    expect(root.querySelectorAll('.setup__seat')).toHaveLength(6);
  });

  it('drops a game saved by another build', async () => {
    localStorage.setItem('secret-hitler-companion:game', JSON.stringify({ game: {}, version: 0 }));

    await start();

    expect(root.querySelector('.setup')).not.toBeNull();
  });

  it('drops a saved game that cannot be shown, and starts afresh', async () => {
    localStorage.setItem(
      'secret-hitler-companion:game',
      JSON.stringify({
        game: {
          draft: { peek: [], presidentId: 'player-1', refusals: [], votes: {} },
          isAnalysisVisible: false,
          phase: 'playing',
          players: [],
          rounds: []
        },
        version: 1
      })
    );

    await start();

    expect(root.querySelector('.setup')).not.toBeNull();
    expect(root.querySelectorAll('.setup__seat')).toHaveLength(5);
  });

  it('still plays when the browser refuses storage', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    await startGame();
    fascistRound('P3');
    save();

    expect(root.querySelectorAll('.pip--fascist')).toHaveLength(1);
  });
});

/** Three Fascist laws in a five-seat game, the third granting the Policy Peek. Leaves the table in the zone. */
async function startInTheZone(): Promise<void> {
  await startGame();
  fascistRound('P3');
  save();
  fascistRound('P4');
  save();
  fascistRound('P5');
  tap(inField('Peek says', 'FFL'));
  save();
}

describe('the Policy Peek', () => {
  it('is asked for once both seats have answered', async () => {
    await startGame();
    fascistRound('P3');
    save();
    fascistRound('P4');
    save();
    playRound({ chancellor: 'P5', enact: 'Fascist' });

    expect(inField('Peek says', 'FLF').disabled).toBe(true);
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFF'));
    expect(missing()).toBe('What does the President say he saw?');

    tap(inField('Peek says', 'FLF'));
    expect(missing()).toBe('ready');
    tap(inField('Peek says', 'FLF'));
    expect(missing()).toBe('What does the President say he saw?');
    tap(inField('Peek says', 'Refused to answer'));
    expect(missing()).toBe('ready');
    tap(inField('Peek says', 'LFL'));
    toggleAnalysis();
    expect(pageText()).toContain('President peeked LFL');
    save();

    openHistory();
    expect(pageText()).toContain('peeked LFL');
  });

  it('is flagged when the next draw contradicts it', async () => {
    await startInTheZone();
    playRound({ chancellor: 'P1' });
    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Law enacted', 'Liberal'));
    tap(inField('Chancellor claims received laws', 'FL'));
    tap(inField('President claims received laws', 'FLL'));
    tap(inField('President claims discarded law', 'Liberal'));
    save();

    openHistory();
    expect(root.querySelectorAll('.history__round')[2]?.querySelector('.mark--conflict')).not.toBeNull();
  });
});

describe('the Hitler zone', () => {
  it('asks a new Chancellor whether he is Hitler before the session', async () => {
    await startInTheZone();
    playRound({ chancellor: 'P1' });

    expect(missing()).toBe('Ask the Chancellor if he is Hitler');
    expect(inField('Law enacted', 'Fascist').disabled).toBe(true);
    expect(inField('Law enacted', 'Fascist').title).toBe('ask the Chancellor whether he is Hitler first');

    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Is Hitler?', 'not Hitler'));
    expect(missing()).toBe('Ask the Chancellor if he is Hitler');
    tap(inField('Is Hitler?', 'not Hitler'));
    liberalRoundClaims();
    save();

    expect(findButton('P1: Player 1 \u2713')).toBeDefined();
    openHistory();
    expect(pageText()).toContain('Player 1 not Hitler');
  });

  it('does not ask a Chancellor who has already been cleared', async () => {
    await startInTheZone();
    playRound({ chancellor: 'P1' });
    tap(inField('Is Hitler?', 'not Hitler'));
    liberalRoundClaims();
    save();
    playRound({ chancellor: 'P2' });
    tap(inField('Is Hitler?', 'not Hitler'));
    liberalRoundClaims();
    save();
    playRound({ chancellor: 'P3' });
    tap(inField('Is Hitler?', 'not Hitler'));
    liberalRoundClaims();
    save();
    playRound({ chancellor: 'P1' });

    expect(pageText()).toContain('no — Player 1 was asked in an earlier round');
  });

  it('ends the game when Hitler is elected', async () => {
    await startInTheZone();
    playRound({ chancellor: 'P1' });
    tap(inField('Is Hitler?', 'IS HITLER'));

    expect(hasField('Law enacted')).toBe(false);
    expect(missing()).toBe('ready');
    save();

    expect(pageText()).toContain('Fascist team won');
    expect(pageText()).toContain('Open History to go back over the game.');
    expect(root.querySelector('.panel--entry')).toBeNull();
    openHistory();
    expect(pageText()).toContain('Player 1 IS HITLER');
  });

  it('reports a record where nobody left can be Hitler', async () => {
    await startInTheZone();

    for (const [chancellor, president] of [['P1', 'P4'], ['P2', 'P5'], ['P3', 'P1'], ['P4', 'P2'], ['P5', 'P3']] as const) {
      expect(root.querySelector('.seat.is-president')?.textContent).toBe(`Player ${president.slice(1)}`);
      playRound({ chancellor });
      tap(inField('Is Hitler?', 'not Hitler'));
      liberalRoundClaims();

      if (chancellor === 'P5') {
        break;
      }

      save();
    }

    expect(pageText()).toContain('Impossible record');
  });
});

function liberalRoundClaims(): void {
  tap(inField('Law enacted', 'Liberal'));
  tap(inField('Chancellor claims received laws', 'LL'));
  tap(inField('President claims received laws', 'FLL'));
  tap(inField('President claims discarded law', 'Fascist'));
}

describe('the execution', () => {
  it('names the target and asks whether he was Hitler', async () => {
    await startInTheZone();
    playRound({ chancellor: 'P1' });
    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Law enacted', 'Fascist'));

    expect(inField('Execute', 'P2').disabled).toBe(true);
    expect(inField('Execute', 'P2').title).toBe('Player 2 — the government answers first');
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFF'));
    expect(missing()).toBe('Who was executed?');
    expect(inField('Execute', 'P4').disabled).toBe(true);

    tap(inField('Execute', 'P2'));
    expect(missing()).toBe('Was he Hitler?');
    tap(inField('Revealed', 'not Hitler'));
    tap(inField('Revealed', 'not Hitler'));
    expect(missing()).toBe('Was he Hitler?');
    tap(inField('Revealed', 'not Hitler'));
    save();

    expect(findButton('P2: Player 2 \u2620')).toBeDefined();
    expect(inField('Votes for the government', 'P2').disabled).toBe(true);
    expect(pageText()).toContain('P2 executed');

    tap(findButton('P2: Player 2 \u2620'));
    expect(pageText()).toContain('\u2620 executed by Player 4 in round 4');
    openHistory();
    expect(pageText()).toContain('executed Player 2');
  });

  it('needs no answer for a man already cleared', async () => {
    await startInTheZone();
    playRound({ chancellor: 'P1' });
    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Law enacted', 'Fascist'));
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFF'));
    tap(inField('Execute', 'P1'));

    expect(pageText()).toContain('not Hitler — Player 1 was already asked and cleared');
    expect(missing()).toBe('ready');
  });

  it('ends the game when Hitler is shot', async () => {
    await startInTheZone();
    playRound({ chancellor: 'P1' });
    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Law enacted', 'Fascist'));
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFF'));
    tap(inField('Execute', 'P3'));
    tap(inField('Revealed', 'WAS HITLER'));
    save();

    expect(pageText()).toContain('Liberal team won');
  });
});

describe('the veto and the end of the Fascist track', () => {
  async function startWithFiveFascistLaws(): Promise<void> {
    await startInTheZone();
    playRound({ chancellor: 'P1' });
    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Law enacted', 'Fascist'));
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFF'));
    tap(inField('Execute', 'P1'));
    save();
    playRound({ chancellor: 'P2' });
    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Law enacted', 'Fascist'));
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFF'));
    tap(inField('Execute', 'P2'));
    save();
  }

  it('offers the veto once five Fascist laws are up', async () => {
    await startWithFiveFascistLaws();
    playRound({ chancellor: 'P4' });
    tap(inField('Is Hitler?', 'not Hitler'));
    expect(inField('Law enacted', 'Vetoed').title).toBe('both laws discarded, nothing enacted, and the tracker advances');

    tap(inField('Law enacted', 'Fascist'));
    tap(inField('Law enacted', 'Vetoed'));
    expect(inField('Law enacted', 'Fascist').getAttribute('aria-pressed')).toBe('false');
    expect(pageText()).toContain('vetoed — he discarded both laws');
    expect(missing()).toBe('What does the Chancellor say?');
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFF'));
    expect(missing()).toBe('ready');
    save();

    openHistory();
    expect(pageText()).toContain('veto');
    tap(findButton('close', root.querySelector('.history') ?? root));
    tap(findButton('P4: Player 4 \u2713'));
    expect(pageText()).toContain('Chancellor #6 \u2192 vetoed');
  });

  it('withdraws a veto when it is tapped again', async () => {
    await startWithFiveFascistLaws();
    playRound({ chancellor: 'P4' });
    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Law enacted', 'Vetoed'));
    tap(inField('Law enacted', 'Vetoed'));

    expect(missing()).toBe('Which law was enacted?');
  });

  it('hands a veto that fills the tracker to the populace', async () => {
    await startWithFiveFascistLaws();
    playRound({ chancellor: 'P4', isElected: false });
    save();
    playRound({ chancellor: 'P5', isElected: false });
    save();
    playRound({ chancellor: 'P4' });
    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Law enacted', 'Vetoed'));

    expect(missing()).toBe('Which law came off the top?');
    tap(inField('Off the top', 'Liberal'));
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFF'));
    save();

    expect(root.querySelectorAll('.pip--liberal')).toHaveLength(1);
  });

  it('gives the Fascists the game on the sixth Fascist law', async () => {
    await startWithFiveFascistLaws();
    playRound({ chancellor: 'P4' });
    tap(inField('Is Hitler?', 'not Hitler'));
    tap(inField('Law enacted', 'Fascist'));
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFF'));
    save();

    expect(pageText()).toContain('Fascist team won');
  });
});

describe('the Liberal track', () => {
  it('gives the Liberals the game on the fifth Liberal law', async () => {
    await startGame();

    for (const chancellor of ['P3', 'P4', 'P5', 'P1', 'P2']) {
      liberalRound(chancellor);
      save();
    }

    expect(pageText()).toContain('Liberal team won');
  });
});

describe('the investigation', () => {
  it('names a target and records what the President said', async () => {
    await startGame(7);
    fascistRound('P3');
    save();
    fascistRound('P4');

    expect(missing()).toBe('Who was investigated?');
    function report(label: string): HTMLButtonElement {
      return inField('President claims that investigated player belongs to', label);
    }

    expect(report('Fascist party').title).toBe('name who was investigated first');
    tap(inField('Investigate', 'P5'));
    expect(missing()).toBe('What does the President say the investigation showed?');
    tap(report('Fascist party'));
    tap(report('Fascist party'));
    tap(report('Refused to answer'));
    expect(missing()).toBe('ready');
    tap(report('Liberal party'));
    expect(pageText()).toContain('They stand or fall together');
    save();

    openHistory();
    expect(pageText()).toContain('investigated Player 5, said Liberal party');
    tap(findButton('close', root.querySelector('.history') ?? root));
    tap(findButton('P5: Player 5'));
    expect(pageText()).toContain('Investigated by Player 2 in round 2, said Liberal party');
  });

  it('records an accusation as a dispute, and silence as silence', async () => {
    await startGame(9);
    fascistRound('P3');
    tap(inField('Investigate', 'P5'));
    tap(inField('President claims that investigated player belongs to', 'Fascist party'));
    expect(pageText()).toContain('At least one of them is Fascist party');
    save();

    fascistRound('P4');
    expect(inField('Investigate', 'P5').disabled).toBe(true);
    expect(pageText()).toContain('P5 investigated');
    tap(inField('Investigate', 'P6'));
    tap(inField('President claims that investigated player belongs to', 'Refused to answer'));
    save();

    openHistory();
    expect(pageText()).toContain('investigated Player 6, said nothing');
    tap(findButton('close', root.querySelector('.history') ?? root));
    tap(findButton('P6: Player 6'));
    expect(pageText()).toContain('said nothing');
  });
});

describe('the Special Election', () => {
  it('hands the next Presidency over and then resumes the rotation', async () => {
    await startGame(7);
    fascistRound('P3');
    save();
    fascistRound('P4');
    tap(inField('Investigate', 'P5'));
    tap(inField('President claims that investigated player belongs to', 'Liberal party'));
    save();
    fascistRound('P5');

    expect(missing()).toBe('Who is the next President?');
    tap(inField('Next President', 'P4'));
    expect(pageText()).toContain('Player 4 is next in the rotation for the Presidency anyway');
    tap(inField('Next President', 'P5'));
    expect(pageText()).toContain('Player 5 is Chancellor in this government');
    tap(inField('Next President', 'P6'));
    save();

    expect(root.querySelector('.seat.is-president')?.textContent).toBe('Player 6');
    expect(pageText()).toContain('appointed by Player 3 with a Special Election — the rotation resumes with Player 4');
    openHistory();
    expect(pageText()).toContain('picked Player 6');
  });
});
describe('taps that take an answer back', () => {
  it('clears each answer when it is tapped a second time', async () => {
    await startGame();
    nominate('P2');
    voteAll(true);

    tap(inField('Law enacted', 'Fascist'));
    tap(inField('Law enacted', 'Fascist'));
    expect(missing()).toBe('Which law was enacted?');

    tap(inField('Law enacted', 'Fascist'));
    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('Chancellor claims received laws', 'FF'));
    expect(missing()).toBe('What does the Chancellor say?');

    tap(inField('Chancellor claims received laws', 'FF'));
    tap(inField('President claims received laws', 'FFL'));
    tap(inField('President claims received laws', 'FFL'));
    expect(missing()).toBe('What does the President say?');
  });

  it('clears a power target when it is tapped a second time', async () => {
    await startGame(7);
    fascistRound('P3');
    save();
    fascistRound('P4');
    tap(inField('Investigate', 'P5'));
    tap(inField('Investigate', 'P5'));

    expect(missing()).toBe('Who was investigated?');
  });
});

describe('what a claim implies', () => {
  it('fills in the discard a claim leaves no choice about, even when the board refutes it', async () => {
    await startGame();
    playRound({ chancellor: 'P2', enact: 'Liberal' });
    tap(inField('Chancellor claims received laws', 'FL'));
    tap(inField('President claims received laws', 'FFF'));

    expect(pageText()).toContain('so he says he passed FF');
    expect(inField('President claims discarded law', 'Refused to answer').title).toBe('his claim already answers this');
  });

  it('names a Chancellor whose pair cannot produce the Liberal law on the table', async () => {
    await startGame();
    toggleAnalysis();
    playRound({ chancellor: 'P2', chancellorClaim: 'FF', enact: 'Liberal' });

    expect(pageText()).toContain('holding FF he had no Liberal law to enact');
  });
});

describe('an execution of a man cleared in an earlier round', () => {
  it('settles the reveal without asking the Chancellor again', async () => {
    await startInTheZone();

    for (const chancellor of ['P1', 'P2', 'P3']) {
      playRound({ chancellor });
      tap(inField('Is Hitler?', 'not Hitler'));
      liberalRoundClaims();
      save();
    }

    // Player 2 holds the Presidency and Player 1, cleared in round 4, sits as Chancellor unasked.
    playRound({ chancellor: 'P1', chancellorClaim: 'FF', enact: 'Fascist', presidentClaim: 'FFF' });
    tap(inField('Execute', 'P3'));

    expect(pageText()).toContain('not Hitler — Player 3 was already asked and cleared');
  });
});

describe('the history with the analysis on', () => {
  it('offers no assumption for a round that drew nothing', async () => {
    await startInTheZone();
    toggleAnalysis();
    playRound({ chancellor: 'P1', isElected: false });
    save();
    playRound({ chancellor: 'P1' });
    tap(inField('Is Hitler?', 'IS HITLER'));
    save();
    openHistory();

    const cards = [...root.querySelectorAll('.history__round')];
    expect(cards[3]?.querySelector('.history__assume')).toBeNull();
    expect(cards[4]?.querySelector('.history__assume')).toBeNull();
    expect(cards[4]?.textContent).toContain('\u2014');
    tap(findButton('close', root.querySelector('.history') ?? root));

    tap(findButton('P1: Player 1'));
    expect(pageText()).toContain('Chancellor #5 \u2192 nothing recorded');
  });

  it('settles the rounds before a reshuffle', async () => {
    await startGame();
    toggleAnalysis();

    for (const chancellor of ['P3', 'P4', 'P5', 'P1']) {
      liberalRound(chancellor);
      save();
    }

    fascistRound('P2');
    save();
    openHistory();

    expect(root.querySelectorAll('.history__round--settled')).toHaveLength(5);
    expect(root.querySelector('.history__divider')?.textContent).toBe('reshuffle');
    expect(pageText()).toContain('settled');

    tap(findButton('close', root.querySelector('.history') ?? root));
    tap(findButton('P3: Player 3'));
    expect(pageText()).toContain('Chancellor #1 \u2192 Liberal law');
  });

  it('shows an empty history if it was left open across a new game', async () => {
    await startGame();
    fascistRound('P3');
    save();
    openHistory();
    tap(findButton('New game'));
    tap(findButton('Discard this game'));
    tap(findButton('Start game'));

    expect(pageText()).toContain('No rounds recorded yet.');
    tap(root.querySelector<HTMLButtonElement>('.overlay__scrim') ?? findButton('missing'));
    expect(root.querySelector('.overlay')).toBeNull();
  });
});

describe('an accusation in the dossier', () => {
  it('records what the President said about the accused', async () => {
    await startGame(9);
    fascistRound('P3');
    tap(inField('Investigate', 'P5'));
    tap(inField('President claims that investigated player belongs to', 'Fascist party'));
    save();
    tap(findButton('P5: Player 5'));

    expect(pageText()).toContain('Investigated by Player 1 in round 1, said Fascist party');
  });
});

describe('scroll positions', () => {
  it('puts a scrolled region back where it was after a rebuild', async () => {
    await startGame();
    const setScrollTop = vi.spyOn(HTMLElement.prototype, 'scrollTop', 'set');
    const setScrollLeft = vi.spyOn(HTMLElement.prototype, 'scrollLeft', 'set');
    const main = root.querySelector<HTMLElement>('.main');
    expect(main).not.toBeNull();

    if (main) {
      Object.defineProperty(main, 'scrollTop', { value: 120 });
    }

    nominate('P2');
    expect(setScrollTop).toHaveBeenCalledWith(120);
    expect(setScrollLeft).toHaveBeenCalledWith(0);

    const scrolledSideways = root.querySelector<HTMLElement>('.main');

    if (scrolledSideways) {
      Object.defineProperty(scrolledSideways, 'scrollLeft', { value: 30 });
    }

    nominate('P2');
    expect(setScrollLeft).toHaveBeenCalledWith(30);

    tap(findButton('New game'));
    expect(root.querySelector('.setup')).not.toBeNull();
  });
});
