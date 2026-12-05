export const site = {
  nav: {
    label: 'Main',
    home: 'Home',
    play: 'Play',
  },
  play: {
    title: 'Play against a bot',
    description:
      'Play a whole match against an easy, medium or hard bot in your browser.',
    loading: 'Loading the game.',
    noscript: 'The game needs JavaScript. Turn it on to play.',
  },
  footer: {
    nonAffiliation: 'Not affiliated with Massive Monster or Devolver Digital.',
  },
  rules: {
    effects: {
      tieWin: 'Wins the tie against a piece of its own type. Two of them tie.',
      shiftDown:
        'When the duels begin, every piece in its column moves down one square. The bottom piece wraps to the top.',
      shiftUp:
        'The same, upwards: when the duels begin, the top piece of the column wraps to the bottom.',
      winBonus: 'Scores 2 points instead of 1 when it wins a duel.',
      nullifyRow:
        "When placed, cancels the blessings of the opponent's pieces in the row with the same number.",
      replace:
        "Must be placed on an opponent's piece when there is one: that piece leaves the game and the {ours} takes its square on the opponent's board. Otherwise it is placed like any piece.",
      swapRow:
        'When the duels begin, swaps places with the piece beside it in its row.',
      drain:
        'When it wins a duel, the opponent loses 1 point, never going below 0.',
      retype:
        'When the duels begin, becomes a plain piece of one of the other two types, chosen at random.',
      shortOffer:
        'While it is in play, the opponent is offered 1 piece instead of 3 on each turn.',
      movePoints:
        'Its owner gains 2 points each time this piece moves, whatever moved it.',
      roundWinVsMarked:
        'If it faces a piece with the {drainer} blessing, its owner wins the whole round at once.',
      nullifySide:
        "When placed, cancels the blessings of all the opponent's pieces.",
      lossPoints:
        'When it loses a duel, its owner gets 2 points and the winner of that duel gets none.',
      doublePoints: 'Doubles the points its owner wins in duels.',
    },
  },
  home: {
    title: 'Welcome to {name}',
    lead: 'Place your pieces on your board, then watch each square duel the one that faces it. Play against a bot in your browser, free and without an account.',
  },
};
