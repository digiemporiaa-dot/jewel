import { describe, it, expect } from 'vitest';
import { parseFaqs, paragraphs } from '@/lib/seo/faq';
import { faqLd } from '@/lib/seo/jsonld';

describe('FAQ text', () => {
  it('reads Q:/A: pairs, multi-line answers, and ignores stray text and unanswered questions', () => {
    const faqs = parseFaqs('Intro line\nQ: Is it hallmarked?\nA: Yes.\nEvery gold piece.\n\nq. Free delivery?\na) Across India.\nQ: Unanswered?');
    expect(faqs).toEqual([
      { question: 'Is it hallmarked?', answer: 'Yes.\nEvery gold piece.' },
      { question: 'Free delivery?', answer: 'Across India.' },
    ]);
    expect(parseFaqs(null)).toEqual([]);
  });
  it('splits paragraphs on blank lines', () => {
    expect(paragraphs('One\nstill one\n\nTwo')).toEqual(['One still one', 'Two']);
  });
  it('builds FAQPage data, or nothing', () => {
    expect(faqLd([])).toBeNull();
    expect(faqLd([{ question: 'Q?', answer: 'A.' }])).toMatchObject({
      '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Q?', acceptedAnswer: { '@type': 'Answer', text: 'A.' } }],
    });
  });
});
