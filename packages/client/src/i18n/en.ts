export const en = {
  product: { name: 'Tile Clash' },
  start: {
    title: 'New match',
    boardSize: 'Board size',
    botLevel: 'Opponent',
    play: 'Play',
    friend: 'Play a friend',
    boardSizes: { '2x2': 'Small, 4 duels', '2x3': 'Large, 6 duels' },
    levels: { easy: 'Easy', medium: 'Medium', hard: 'Hard' },
  },
  friend: {
    title: 'Play a friend',
    createTitle: 'Create a room',
    create: 'Create',
    joinTitle: 'Join a room',
    code: 'Room code',
    join: 'Join',
    back: 'Back',
    invalidCode: 'This is not a room code. A code has 6 letters and digits.',
  },
  waiting: {
    title: 'Waiting for your friend',
    code: 'Room code',
    link: 'Invitation link',
    copyCode: 'Copy code',
    copyLink: 'Copy link',
    copied: 'Copied.',
    copyFailed: 'Could not copy. Select the text and copy it yourself.',
  },
  room: {
    connecting: 'Connecting to the server.',
    reconnecting: 'Connection lost. Reconnecting to the server.',
    menu: 'Back to menu',
    errors: {
      'room-full': 'This room is already full.',
      'unknown-room': 'This room does not exist or has expired.',
      'connection-lost': 'The connection to the server was lost.',
      unreachable: 'The server could not be reached.',
      'invalid-message': 'The server sent something unexpected.',
      'bad-message': 'The game sent something the server did not understand.',
      'illegal-move': 'The server refused this move.',
      'not-your-turn': 'It is not your turn.',
      'round-pending': 'Wait for your opponent to continue.',
      'rate-limited': 'Too many attempts. Wait a moment and try again.',
      replaced: 'This match is open in another tab or window.',
    },
  },
  leave: {
    start: 'Leave match',
    ask: 'Leave the match? You forfeit and your opponent wins.',
    askOffline:
      'You are offline, so the server cannot record that you left. Your opponent only wins if you stay disconnected until the disconnection limit passes. Coming back before then cancels it.',
    confirm: 'Forfeit the match',
    confirmOffline: 'Leave anyway',
    stay: 'Keep playing',
  },
  match: {
    round: 'Round {n}',
    yourBoard: 'Your board',
    opponentBoard: "Opponent's board",
    offer: 'Your pieces',
    yourTurn: 'Your turn: choose a piece, then a square.',
    chooseSquare: 'Choose a square for {piece}.',
    opponentTurn: 'The opponent is choosing.',
    tally: 'Rounds won: you {you}, opponent {opponent}',
    firstPlayer: 'You play first this round.',
    secondPlayer: 'The opponent plays first this round.',
    duelHint: 'Squares with the same number duel each other.',
    botError: 'The opponent could not play. Start a new match.',
    opponentAway: 'Your opponent is disconnected.',
    timeLeft: 'Time left: {seconds} s',
    opponentReturn: 'Your opponent has {seconds} s to come back.',
  },
  cell: {
    empty: 'Empty square, column {column}, row {row}, duel {duel}',
    occupied: '{piece}, {owner}, column {column}, row {row}, duel {duel}',
    mine: 'yours',
    theirs: "opponent's",
  },
  roundEnd: {
    title: 'Round {n} is over',
    won: 'You win the round.',
    lost: 'The opponent wins the round.',
    drawn: 'The round is drawn.',
    score: 'Points: you {you}, opponent {opponent}',
    next: 'Next round',
    opponentReady: 'Your opponent is ready.',
    opponentNotReady: 'Your opponent has not clicked yet.',
    youReady: 'You are ready.',
    countdown: 'Next round starts in {seconds} s.',
  },
  result: {
    title: 'Match over',
    won: 'You win the match.',
    lost: 'The opponent wins the match.',
    wonForfeit: 'The opponent forfeited. You win the match.',
    lostForfeit: 'You forfeited. The opponent wins the match.',
    rounds: 'Rounds won: you {you}, opponent {opponent}',
    again: 'Play again',
    settings: 'New settings',
    menu: 'Back to menu',
  },
  identity: {
    reset: 'Reset my identity',
    confirm:
      'This deletes your anonymous identifier from this browser and creates a new one. Continue?',
    yes: 'Yes, reset',
    cancel: 'Cancel',
    done: 'Your identity was reset.',
  },
  piece: { nullified: 'blessing cancelled' },
  points: 'no points | {n} point | {n} points',
  pieces: {
    types: { r0: 'Rock', r1: 'Paper', r2: 'Scissors' },
    blessed: '{blessing} {type}',
    // A blessing is an effect on a regular piece (Rock, Paper or Scissors).
    // The keys are the engine's effect ids in camelCase.
    blessings: {
      // tie-win: wins the tie against a piece of its own type; two of them tie.
      tieWin: 'Tiebreaker',
      // shift-down: when the duels begin, every piece in its column moves down
      // one square, the bottom one wrapping to the top.
      shiftDown: 'Sinker',
      // shift-up: the same, upwards.
      shiftUp: 'Riser',
      // win-bonus: scores 2 points instead of 1 when it wins a duel.
      winBonus: 'Bounty',
      // nullify-row: when placed, cancels the blessings of the opponent's
      // pieces in the row with the same row number.
      nullifyRow: 'Muffler',
      // replace: must be placed on an opponent piece when there is one, which
      // removes that piece and puts the Intruder on the opponent's board;
      // otherwise it is placed like any piece.
      replace: 'Intruder',
      // swap-row: when the duels begin, swaps places with the piece beside it
      // in the same row.
      swapRow: 'Switcher',
      // drain: when it wins a duel, the opponent loses 1 point (never below 0).
      drain: 'Drainer',
      // retype: when the duels begin, becomes a plain piece of one of the two
      // other types, chosen at random.
      retype: 'Chameleon',
    },
    keeper: '{name} Keeper',
    // A Keeper is the fourth type: it loses to every regular piece and ties
    // with another Keeper. The keys are the engine's effect ids in camelCase.
    keepers: {
      // short-offer: while it is active, the opponent is offered 1 piece
      // instead of 3 on each turn.
      shortOffer: 'Narrowing',
      // move-points: its owner gains 2 points each time this piece moves,
      // whatever moved it.
      movePoints: 'Roaming',
      // round-win-vs-marked: if it faces a piece with the drain blessing, its
      // owner wins the whole round at once.
      roundWinVsMarked: 'Warding',
      // nullify-side: when placed, cancels the blessings of all the
      // opponent's pieces.
      nullifySide: 'Silencing',
      // loss-points: when it loses a duel, its owner gets 2 points and the
      // winner of that duel gets none.
      lossPoints: 'Decoy',
      // double-points: doubles the points its owner wins in duels.
      doublePoints: 'Amplifying',
    },
  },
};

export type Messages = typeof en;
