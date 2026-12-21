import { describe, expect, it } from 'vite-plus/test';
import { period, resumeSchema, withPrivate } from './resume-data';

const job = {
  title: 'Backend Engineer',
  company: 'A software company',
  start: '2024-03',
  end: 'present',
  highlights: [{ name: 'SDKs', text: 'Built them.' }],
};
const qa = { ...job, title: 'QA Engineer', start: '2022-01', end: '2024-02' };
const base = { headline: 'Engineer', summary: 'Builds things.', experience: [job, qa] };

/** Each problem as `path: message`. */
const problems = (value: unknown) =>
  resumeSchema
    .safeParse(value)
    .error?.issues.map(({ path, message }) => `${path.join('.')}: ${message}`) ?? [];

describe('resumeSchema', () => {
  it('accepts a complete résumé, and fills in the optional lists', () => {
    expect(problems(base)).toEqual([]);
    expect(resumeSchema.parse(base)).toMatchObject({ draft: false, skills: [], education: [] });
  });

  it('rejects a missing or a misspelled field', () => {
    expect(problems({ ...base, headline: undefined })[0]).toMatch(/^headline: /);
    expect(problems({ ...base, experience: [{ ...job, compnay: 'x' }] })[0]).toContain('compnay');
  });

  it('says how to write a date', () => {
    for (const start of ['2024-13', '2024', 'March 2024', 2024, new Date()])
      expect(problems({ ...base, experience: [{ ...job, start }] })).toEqual([
        'experience.0.start: use a year and month, such as 2025-01',
      ]);
    expect(problems({ ...base, experience: [{ ...job, end: 'now' }] })[0]).toContain('or present');
  });

  it('rejects an end before the start', () => {
    expect(problems({ ...base, experience: [{ ...job, end: '2024-02' }] })).toEqual([
      'experience.0.end: ends before it starts',
    ]);
    const education = [{ degree: 'BSc', school: 'A school', start: 2022, end: 2018 }];
    expect(problems({ ...base, education })).toEqual(['education.0.end: ends before it starts']);
  });

  it('allows a TODO only in a draft', () => {
    const unfinished = {
      ...base,
      experience: [{ ...job, company: 'TODO company', start: 'TODO' }],
      education: [{ degree: 'BSc', school: 'A school', start: 'TODO', end: 2022 }],
    };
    expect(problems({ ...unfinished, draft: true })).toEqual([]);
    expect(problems(unfinished)).toEqual([
      'experience.0.company: replace the TODO, or set `draft: true`',
      'experience.0.start: replace the TODO, or set `draft: true`',
      'education.0.start: replace the TODO, or set `draft: true`',
    ]);
  });
});

describe('withPrivate', () => {
  const resume = resumeSchema.parse(base);

  it('replaces only the given fields of the job with that title', () => {
    const { experience, summary } = withPrivate(resume, {
      experience: [{ title: 'QA Engineer', company: 'Example' }],
    });
    expect(experience.map((x) => x.company)).toEqual(['A software company', 'Example']);
    expect(experience[1]).toMatchObject({ start: '2022-01', highlights: qa.highlights });
    expect(summary).toBe('Builds things.');
  });

  it('replaces other fields whole, and accepts an empty file', () => {
    expect(withPrivate(resume, { summary: 'New.' }).summary).toBe('New.');
    expect(withPrivate(resume, null).experience).toEqual(resume.experience);
  });

  it('rejects an unknown job or field instead of ignoring it', () => {
    expect(() => withPrivate(resume, { experience: [{ title: 'Baker' }] })).toThrow('"Baker"');
    expect(() => withPrivate(resume, { sumary: 'x' })).toThrow('sumary');
  });
});

describe('period', () => {
  it('writes months and years', () => {
    expect(period('2024-03', 'present')).toBe('Mar 2024 – Present');
    expect(period('2022-01', '2024-12')).toBe('Jan 2022 – Dec 2024');
    expect(period(2018, 2022)).toBe('2018 – 2022');
    expect(period('TODO', 'present')).toBe('TODO – Present');
  });
});
