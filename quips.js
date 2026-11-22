// Point banter is chosen by the matchup: bro talk, flirty boy/girl, or late-90s girl talk.
export const QUIPS = {
  bro: {
    win: [
      'BOOYAH! Get that weak stuff off my beach, bro!',
      'Whazzzuuup! That\'s a point, dude.',
      'Raise the roof, bro! Raise. The. Roof.',
      'Cowabunga, my dude. Totally gnarly.',
      'Bro. BRO. Did you see that spike?!',
      'That\'s going on my Top 8, dude.',
    ],
    lose: [
      'Dude, the sun was in my eyes. Both of them.',
      'Whatever, bro. I let you have that one.',
      'Dude, where\'s my ball?',
      'Not cool, bro. Rematch at the Taco Bell.',
      'My bad, dude. My JNCOs were too heavy.',
      'Psh. I was totally holding back, bro.',
    ],
    final: 'Bros before throws. GG, dude.',
  },
  flirty: {
    boy: {
      win: [
        'Are you a modem? ’Cause I feel a connection.',
        'You\'ve got mail. It says I scored. ;)',
        'That point was for you. Like a mixtape.',
        'I\'d share my Dunkaroos with you. Not the point, though.',
        'Page me 143 if you want a rematch.',
        'Is it hot out here, or is it just my tail?',
      ],
      lose: [
        'I lost on purpose. It\'s called being a gentlebeaver.',
        'My heart\'s doing the Macarena right now.',
        'Whoa. You\'re like the Buffy of beach volleyball.',
        'Totally distracted. Your scrunchie is THAT cute.',
        'Okay, that was hot. Like, temperature-wise.',
        'Can I at least get your AIM screen name?',
      ],
    },
    girl: {
      win: [
        'Aww, cute serve. Page me when it gets good.',
        'Talk to the paw, cutie.',
        'You\'re kinda cute when you lose. As if!',
        'S.W.A.K. — sealed with a spike.',
        'I\'ll sign your yearbook: "Stay cool. Nice try."',
        'Sorry, my Tamagotchi needed me to win.',
      ],
      lose: [
        'Okay, show-off. ...Call me?',
        'Ugh, fine. You can carry my Lisa Frank folder.',
        'Not my type. Is that a Tommy Hilfiger tail, though?',
        'That was kinda smooth. Don\'t let it go to your head.',
        'Whatever! *writes your name in gel pen*',
        'You did NOT just do that. ...Do it again.',
      ],
    },
    final: 'Same beach next summer? Bring the mixtape.',
  },
  girls: {
    win: [
      'Oh my gosh, that was SO fetch.',
      'You go, girl! Spice up your life!',
      'That point is going in my slam book.',
      'Hold on, I\'m three-way calling everyone about this.',
      'Like, totally buggin\'! Did you see that?',
      'Girl power! Point for the butterfly clips.',
    ],
    lose: [
      'As if! That sand was totally rigged.',
      'Whatever, I was fixing my butterfly clips.',
      'Ugh, I\'m SO writing about this in my diary.',
      'Can\'t talk. Crying to Celine Dion.',
      'Not even Bath & Body Works can fix this.',
      'Hold up, my Tamagotchi just died. Again.',
    ],
    final: 'BFFs 4 eva. Sleepover rematch?',
  },
};

export function matchupOf(winnerGender, loserGender) {
  if (winnerGender !== loserGender) return 'flirty';
  return winnerGender === 'girl' ? 'girls' : 'bro';
}

export function pickQuips(winnerGender, loserGender, serial = 0) {
  const matchup = matchupOf(winnerGender, loserGender);
  const set = QUIPS[matchup];
  const win = matchup === 'flirty' ? set[winnerGender].win : set.win;
  const lose = matchup === 'flirty' ? set[loserGender].lose : set.lose;
  return { matchup, win: win[serial % win.length], lose: lose[serial % lose.length], final: set.final };
}
