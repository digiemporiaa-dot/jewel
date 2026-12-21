/**
 * Questions and answers as the shop types them in the admin:
 *
 *   Q: Is the gold hallmarked?
 *   A: Yes. Every gold piece carries the BIS hallmark…
 *
 * A plain textarea rather than a repeating form, so the whole set is easy to
 * write, paste and reorder. An answer may run over several lines; anything
 * before the first "Q:" and a question with no answer are ignored.
 */
export type Faq = { question: string; answer: string };

export function parseFaqs(text: string | null | undefined): Faq[] {
  if (!text) return [];
  const out: Faq[] = [];
  let q: string | null = null;
  let a: string[] = [];
  const flush = () => {
    const answer = a.join('\n').trim();
    if (q && answer) out.push({ question: q, answer });
    q = null;
    a = [];
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const qm = /^Q\s*[:.)-]\s*(.+)$/i.exec(line);
    const am = /^A\s*[:.)-]\s*(.*)$/i.exec(line);
    if (qm) { flush(); q = qm[1]!.trim(); continue; }
    if (am && q) { a.push(am[1]!); continue; }
    if (q && a.length) a.push(line);
  }
  flush();
  return out;
}

/** Paragraphs from plain text: blank lines separate them. */
export function paragraphs(text: string | null | undefined): string[] {
  return (text ?? '').split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
}
