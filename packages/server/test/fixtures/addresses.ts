export const addressKeys = [
  ['an IPv4 address as it is', '203.0.113.7', '203.0.113.7'],
  [
    'an IPv4-mapped address as it is',
    '::ffff:203.0.113.7',
    '::ffff:203.0.113.7',
  ],
  [
    'a full IPv6 address by its /64',
    '2001:0db8:0001:0002:0003:0004:0005:0006',
    '2001:db8:1:2',
  ],
  ['a compressed suffix by its /64', '2001:db8:1:2::9', '2001:db8:1:2'],
  ['a compressed prefix by its /64', '2001:db8::1', '2001:db8:0:0'],
  ['the loopback address by its /64', '::1', '0:0:0:0'],
] as const;
