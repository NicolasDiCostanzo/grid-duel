const IPV6_GROUPS = 8;
const PREFIX_GROUPS = 4;

const groups = (part: string): string[] => (part === '' ? [] : part.split(':'));

// An IPv6 host usually owns a whole /64, so the prefix is what gets counted.
export const clientAddress = (headers: Headers): string => {
  const address = headers.get('CF-Connecting-IP');
  if (address === null) {
    throw new Error('The request has no CF-Connecting-IP header');
  }
  if (!address.includes(':') || address.includes('.')) {
    return address;
  }
  const [head = '', tail = ''] = address.split('::');
  const left = groups(head);
  const right = groups(tail);
  const zeros = Array<string>(IPV6_GROUPS - left.length - right.length).fill(
    '0',
  );
  return [...left, ...zeros, ...right]
    .slice(0, PREFIX_GROUPS)
    .map((group) => Number.parseInt(group, 16).toString(16))
    .join(':');
};
