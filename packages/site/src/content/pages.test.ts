import { describe, expect, it } from 'vitest';
import { originalWords } from '../../test/fixtures/content';
import {
  differenceKeys,
  interpretationKeys,
} from '../../test/fixtures/content';
import { faqItems, faqJsonLd } from './faq';
import { differences, interpretations } from './differences';

describe('the differences from the original', () => {
  it('has one text per difference, with every value filled in', () => {
    expect(differences()).toHaveLength(differenceKeys.length);
    for (const text of differences()) {
      expect(text).not.toMatch(/\{|\}|rules\./);
    }
  });
});

describe('our other choices', () => {
  it('has one text per choice, in our names only', () => {
    expect(interpretations()).toHaveLength(interpretationKeys.length);
    for (const text of interpretations()) {
      expect(text).not.toMatch(/\{|\}|rules\./);
      for (const word of originalWords) {
        expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
      }
    }
  });
});

describe('the FAQ', () => {
  it('has a question and an answer for each item, with the product name filled in', () => {
    for (const item of faqItems()) {
      expect(item.question.length).toBeGreaterThan(5);
      expect(item.answer.length).toBeGreaterThan(5);
      expect(`${item.question}${item.answer}`).not.toMatch(/\{|\}/);
    }
  });

  it('marks only the item about the original game as naming it', () => {
    expect(
      faqItems()
        .filter((item) => item.original)
        .map((item) => item.key),
    ).toEqual(['original']);
  });

  it('builds FAQPage structured data from the same items', () => {
    const data = faqJsonLd(faqItems());
    expect(data['@type']).toBe('FAQPage');
    expect(data.mainEntity.map((question) => question.name)).toEqual(
      faqItems().map((item) => item.question),
    );
  });
});
