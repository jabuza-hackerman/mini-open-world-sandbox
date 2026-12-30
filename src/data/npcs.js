// Resident definitions: look, patrol and dialogue. Edit here to tune NPCs.
// Dialogue node: { text, choices: [[label, nextId|null]] }. No choices = E ends the talk.
export const NPCS = [
  {
    id: 'toby', name: 'Toby (Neighbor)', badge: 'NEIGHBOR', alwaysVisible: true,
    speed: 1.1, pause: 2.5, scale: 1, palette: {},
    route: [[9.0, -3.2], [9.0, -6.4], [13.0, -6.4], [9.0, -6.4]],
    dialogue: {
      start: { text: "Hey, new face! I'm Toby. I walk this park more than the city pays me to, which is nothing.", choices: [['What is worth seeing?', 'sights'], ['How is the neighborhood?', 'town'], ['See you around', null]] },
      again: { text: 'Back again! Need a pointer?', choices: [['What is worth seeing?', 'sights'], ['How is the neighborhood?', 'town'], ['Just saying hi', null]] },
      sights: { text: 'The pier at Sunset Beach, straight north. Walk to the very end and look around.' },
      town: { text: 'Quiet. Dot at the Mini Mart knows everything, and Gus up at Sun Gas pretends he does.' },
    },
  },
  {
    id: 'dot', name: 'Dot (Mini Mart Clerk)', badge: 'CLERK',
    speed: 1.6, pause: 1.2, scale: 0.94,
    palette: { hair: '#8c2f39', hairHi: '#b0454f', shirt: '#d9534f', shirtDark: '#a93c39', shirtTrim: '#fff3dc', pants: '#2f3b52', pantsHi: '#3d4b66', shoe: '#2e3338' },
    route: [[-13.7, -1.6], [-13.7, 1.4]],
    dialogue: {
      start: { text: "Quick break, quick chat. I'm Dot, I run the Mini Mart. What do you need?", choices: [["What's in the store?", 'stock'], ['Is that your red car?', 'car'], ['Nothing, thanks', null]] },
      again: { text: "Make it snappy, hon. These shelves won't face themselves.", choices: [["What's in the store?", 'stock'], ['About that red car...', 'car'], ['Bye', null]] },
      stock: { text: 'Cold drinks, snacks, and one very old jar of pickles. The register is closed to newcomers for now.' },
      car: { text: "Not mine. It's been in that spot so long I count it as a regular." },
    },
  },
  {
    id: 'gus', name: 'Gus (Gas Attendant)', badge: 'ATTENDANT',
    speed: 0.8, pause: 4, scale: 1.08,
    palette: { hair: '#9a9a96', hairHi: '#bdbdb8', skin: '#c98f66', shirt: '#e0a52e', shirtDark: '#b5821c', shirtTrim: '#3b4650', pants: '#3b4650', pantsHi: '#4b5862', shoe: '#4a3a2c' },
    route: [[-17.0, -20.8], [-12.2, -20.8]],
    dialogue: {
      start: { text: 'Gus. Thirty years at these pumps. You walking? Nobody walks to a gas station.', choices: [['Any driving advice?', 'drive'], ['What do you do all day?', 'day'], ['Take care', null]] },
      again: { text: 'The walker returns.', choices: [['Any driving advice?', 'drive'], ['What do you do all day?', 'day'], ['Later', null]] },
      drive: { text: 'Check your mirrors, mind the crosswalks, and have a car first.' },
      day: { text: 'Watch the pumps. They have not tried anything yet, but I stay ready.' },
    },
  },
  {
    id: 'marina', name: 'Marina (Beachcomber)', badge: 'BEACHCOMBER',
    speed: 1.35, pause: 3, scale: 0.98,
    palette: { hair: '#2b2326', hairHi: '#4a3b40', skin: '#8f5a3c', shirt: '#2fa39a', shirtDark: '#21776f', shirtTrim: '#f6e3a1', pack: '#e07a3f', packHi: '#f29a62', pants: '#e8d6b0', pantsHi: '#f3e5c6', shoe: '#c26e58' },
    route: [[8.0, -38.4], [17.0, -38.4]],
    dialogue: {
      start: { text: "Oh, hi. I'm Marina. I collect sea glass and overheard conversations.", choices: [['Found anything good?', 'finds'], ['Why the beach?', 'why'], ['Enjoy the tide', null]] },
      again: { text: 'The tide brought you back.', choices: [['Found anything good?', 'finds'], ['Why the beach?', 'why'], ['Bye for now', null]] },
      finds: { text: 'A blue piece, smooth as a coin. Something gold glinted out by the pier, too.' },
      why: { text: "The town is loud in its own quiet way. Out here it's just the waves." },
    },
  },
];
