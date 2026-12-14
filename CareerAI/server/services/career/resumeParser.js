import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import { badRequest } from '../../utils/ApiError.js';

export async function extractText(buffer, ext) {
  let text;
  try {
    if (ext === '.pdf') {
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try { text = (await parser.getText({ last: 10 })).text; } finally { await parser.destroy(); }
    } else text = (await mammoth.extractRawText({ buffer })).value;
  } catch {
    throw badRequest('We could not read that file. It may be damaged or password protected.');
  }
  text = text.replace(/\u0000/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 40_000);
  if (text.length < 100) throw badRequest('No readable text was found. Scanned or image-only resumes cannot be analysed.');
  return text;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const detectSkills = (text, names) => names.filter((n) => new RegExp(`(?<![\\w+#.])${escape(n)}(?![\\w+#])`, n.length <= 2 ? '' : 'i').test(text));

/** A published checklist, so the score can always be explained. It is not any employer's ATS score. */
export function checklist(text, skills) {
  const words = text.split(/\s+/).length;
  const has = (re) => re.test(text);
  const heading = (re) => new RegExp(`^\\W*(${re})\\b.{0,30}$`, 'im').test(text);
  const bullets = (text.match(/\b(built|led|created|designed|developed|improved|managed|reduced|increased|delivered|implemented|analy[sz]ed|launched|organi[sz]ed|taught|automated)\b/gi) ?? []).length;
  const items = [
    ['Email address', 10, has(/\S+@\S+\.\S+/), 'Add a professional email address.'],
    ['Phone number', 5, has(/\+?\d[\d\s()-]{7,}\d/), 'Add a phone number.'],
    ['Profile or portfolio link', 5, has(/linkedin\.com|github\.com|behance\.net|https?:\/\//i), 'Add a LinkedIn, GitHub or portfolio link.'],
    ['Summary section', 10, heading('summary|profile|objective|about'), 'Add a 2-3 line summary under a clear "Summary" heading.'],
    ['Education section', 15, heading('education|academic|qualifications?'), 'Add a clearly labelled "Education" section.'],
    ['Experience or projects section', 15, heading('(work |professional )?experience|employment|internships?|projects?'), 'Add an "Experience" or "Projects" section.'],
    ['Skills section', 10, heading('(technical |key |core )?skills|technologies|competenc'), 'Add a labelled "Skills" section.'],
    ['At least 5 recognised skills', 10, skills.length >= 5, 'Name your specific tools and skills in plain text.'],
    ['Action verbs', 8, bullets >= 4, 'Start bullet points with verbs such as built, led or improved.'],
    ['Measurable results', 7, (text.match(/\b\d+(\.\d+)?\s?(%|x\b|percent|users|customers|hours|days|projects|people|students)/gi) ?? []).length >= 2, 'Add numbers that show your impact, where you can back them up.'],
    ['Suitable length', 5, words >= 200 && words <= 1100, words < 200 ? 'Your resume is very short. Add more detail.' : 'Aim for one to two pages.'],
  ].map(([label, points, passed, tip]) => ({ label, points, passed, tip: passed ? null : tip }));
  return { score: items.reduce((s, i) => s + (i.passed ? i.points : 0), 0), items, word_count: words };
}
