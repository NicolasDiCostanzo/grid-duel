export const site = {
  nav: {
    label: 'Main',
    home: 'Home',
    play: 'Play',
    rules: 'Rules',
    faq: 'FAQ',
  },
  play: {
    title: 'Play against a bot',
    description:
      'Play a whole match against an easy, medium or hard bot in your browser.',
    loading: 'Loading the game.',
    noscript: 'The game needs JavaScript. Turn it on to play.',
  },
  play: {
    title: 'Play against a bot',
    description:
      'Play a whole match against an easy, medium or hard bot in your browser.',
    loading: 'Loading the game.',
    noscript: 'The game needs JavaScript. Turn it on to play.',
  },
  footer: {
    privacy: 'Privacy',
    nonAffiliation: 'Not affiliated with Massive Monster or Devolver Digital.',
  },
  privacy: {
    title: 'Privacy notice',
    description:
      'What {name} stores in your browser, why, for how long, and how to reset it.',
    draft: 'Draft: this notice has not been approved yet.',
    intro:
      'This notice says what {name} keeps about you. In short: one random identifier in your browser, and nothing else.',
    noscript:
      "Resetting your identity needs JavaScript. Without it, clear this site's data in your browser settings.",
    stored: {
      title: 'What is stored',
      identifier:
        'An anonymous identifier: a random number your browser creates the first time you open the game and keeps in its local storage for this site. It is not linked to your name, your email address or an account, because the game asks for none.',
      nothingElse:
        'Nothing else is stored: no cookies, no analytics, no advertising and no data from other services.',
    },
    why: {
      title: 'Why',
      text: 'The identifier lets later versions of the game recognise your browser, for example to give you back your seat in a room. Today the game runs entirely in your browser, and the identifier is not sent anywhere.',
    },
    retention: {
      title: 'How long it is kept',
      text: "In your browser, until you reset it or clear this site's data. Nothing is kept on a server today. This notice will be updated before that changes.",
    },
    choices: {
      title: 'Your choices',
      text: "You can reset your identity at any time with the button below. This deletes the identifier from this browser and creates a new one. You can also clear this site's data in your browser settings.",
    },
    contact: {
      title: 'Contact',
      text: "The publisher's name and address, and how to ask a question about this notice, will be given here before the game is published.",
    },
  },
  meta: {
    ogTagline: 'A free board game for two',
    ogImageAlt:
      '{name}: a board of squares with a circle, a square, a triangle and a diamond.',
  },
  rules: {
    title: 'Rules',
    description:
      'How a match works, what each piece does, and how the rules differ from the game that inspired it.',
    how: {
      title: 'How a match works',
      board:
        'Each player has a board of 2 columns and 2 rows, or 3 rows on the large board.',
      place:
        'Players take turns placing one of the pieces offered to them on an empty square of their own board. The winner of the previous round goes first.',
      duel: 'When both boards are full, the pieces that move or change act, then each square duels the square facing it. {rock} beats {scissors}, {scissors} beats {paper} and {paper} beats {rock}. A Keeper loses to every other piece and ties with another Keeper.',
      score:
        'A won duel scores a point, and the round goes to the player with the most points. A drawn round counts for both players. The first player with at least two round wins, and more than the other, wins the match.',
    },
    pieces: {
      title: 'Pieces and their names',
      intro:
        'The game that inspired this one has its own names. These tables say which of our names takes the place of each of theirs.',
      types: 'Types',
      blessings: 'Blessings',
      keepers: 'Keepers',
      ours: 'Our name',
      original: 'Original',
      effect: 'What it does',
    },
    differences: {
      title: 'Differences from the original',
      noTricksterPlus:
        "The original's Trickster+ blessing, which reverses the order of play and blessings, is not in the game: the original's own page marks it as unused.",
      noBetting:
        'There is no betting. In the original you can stake wool; here there is nothing to stake.',
      noTie:
        'A match cannot end in a tie. In the original, a match is tied when both players reach two round wins. Here play goes on until one player has at least two round wins and more than the other.',
    },
    interpretations: {
      title: 'Where the original says nothing',
      intro: 'In these cases we made a choice, and we write it down.',
      freshDecks:
        'Every round starts again with the full set of 36 pieces for each player.',
      wrap: 'The {sinker} and {riser} blessings wrap around: the piece pushed off one end of the column appears at the other end.',
      sequence:
        'Effects and duels follow the sequence 1 to 4, or 1 to 6 on the large board: the right column first, from top to bottom, then the left column. At the same number, the player who went first in the round acts first.',
      scout:
        "The {intruder} blessing places the piece on the opponent's board, where it counts for that side, and the piece it replaces leaves the game.",
      falseKeeper:
        'When the {decoy} loses a duel, its owner gets 2 points and the winner of that duel gets none.',
      guardian:
        'The {warding} wins the whole round at once, without playing the remaining duels, as soon as its duel faces a piece with the {drainer} blessing.',
      scoreFloor:
        "The {amplifying} doubles only its owner's duel points, and a score never goes below 0.",
    },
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
  faq: {
    title: 'Frequently asked questions',
    description:
      'Answers about the game: what it costs, how to play it, and how it relates to the game that inspired it.',
    items: {
      free: {
        question: 'Is {name} free?',
        answer: 'Yes. It is free to play, with no account and no payment.',
      },
      account: {
        question: 'Do I need an account?',
        answer:
          'No. You do not need an account, an email address or a password.',
      },
      bot: {
        question: 'Can I play against the computer?',
        answer:
          'Yes. Choose a small or large board and an easy, medium or hard bot, then play a whole match in your browser.',
      },
      friends: {
        question: 'Can I play with a friend?',
        answer: 'Not yet. Rooms that you join with a shared code are planned.',
      },
      stranger: {
        question: 'Can I be matched with a stranger?',
        answer:
          'Not yet. Matching with other players is planned after the rooms.',
      },
      original: {
        question: 'Is this the mini-game from Cult of the Lamb?',
        answer:
          'No. {name} is an independent game inspired by Flockade, the mini-game in Cult of the Lamb. It follows the same rules, with the differences listed on the rules page, and uses its own names and art. It is not affiliated with Massive Monster or Devolver Digital.',
      },
      win: {
        question: 'How do I win a match?',
        answer:
          'Win more rounds than your opponent, and at least two. A drawn round counts as a win for both players, so a match goes on until one player is ahead with at least two.',
      },
      phone: {
        question: 'Does it work on a phone?',
        answer:
          'Yes. The game is made for a screen as narrow as 360 pixels and for a desktop. It needs JavaScript.',
      },
    },
  },
  home: {
    title: 'Welcome to {name}',
    cta: 'Play now',
    ways: {
      title: 'Three ways to play',
      bot: {
        title: 'Against a bot',
        text: 'Pick a small or large board and an easy, medium or hard bot, then play a whole match in your browser.',
      },
      friends: {
        title: 'With a friend',
        text: 'Create a room, share its code and play against a friend.',
      },
      stranger: {
        title: 'Against a stranger',
        text: 'Get matched with another player without sharing a code.',
      },
    },
    status: { now: 'Available now', soon: 'Coming later' },
    inspired:
      '{name} is an independent game inspired by Flockade, the mini-game in Cult of the Lamb. It follows the same rules, with the differences listed on the rules page, and uses its own names and art.',
    lead: 'Place your pieces on your board, then watch each square duel the one that faces it. Play against a bot in your browser, free and without an account.',
  },
};
