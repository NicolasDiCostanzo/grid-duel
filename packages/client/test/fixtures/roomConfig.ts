export const TOKEN = 'a'.repeat(32);

export const roomConfigCases = [
  [
    'no server address',
    { serverUrl: '', location: 'https://tileclash.test/play/' },
    undefined,
  ],
  [
    'a server address and a plain page address',
    {
      serverUrl: 'https://rooms.test',
      location: 'https://tileclash.test/play/#top',
    },
    {
      serverUrl: 'https://rooms.test',
      token: TOKEN,
      shareUrl: 'https://tileclash.test/play/',
      joinCode: null,
    },
  ],
  [
    'a page address carrying an invitation',
    {
      serverUrl: 'https://rooms.test',
      location: 'https://tileclash.test/play/?join=k7m2xq',
    },
    {
      serverUrl: 'https://rooms.test',
      token: TOKEN,
      shareUrl: 'https://tileclash.test/play/',
      joinCode: 'K7M2XQ',
    },
  ],
] as const;
