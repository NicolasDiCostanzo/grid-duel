import { en as game } from '@game/client/src/i18n/en';
import { translate } from '../i18n';

export const faqKeys = [
  'free',
  'account',
  'bot',
  'friends',
  'stranger',
  'original',
  'win',
  'phone',
] as const;

const NAMES_THE_ORIGINAL = 'original';

export type FaqItem = {
  key: string;
  question: string;
  answer: string;
  original: boolean;
};

export const faqItems = (): FaqItem[] =>
  faqKeys.map((key) => {
    const values = { name: game.product.name };
    return {
      key,
      question: translate(`faq.items.${key}.question`, values),
      answer: translate(`faq.items.${key}.answer`, values),
      original: key === NAMES_THE_ORIGINAL,
    };
  });
