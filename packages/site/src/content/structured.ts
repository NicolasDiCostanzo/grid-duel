export type GameData = {
  name: string;
  description: string;
  url: string;
  image: string;
};

export const gameJsonLd = ({ name, description, url, image }: GameData) => ({
  '@context': 'https://schema.org',
  '@type': ['VideoGame', 'WebApplication'],
  name,
  description,
  url,
  image,
  inLanguage: 'en',
  applicationCategory: 'GameApplication',
  operatingSystem: 'Any',
  browserRequirements: 'Requires JavaScript',
  playMode: ['https://schema.org/SinglePlayer'],
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
});
