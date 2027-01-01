/** Things people might want. Each button says at once that it isn't built, then asks. */
export const DOORS = {
  pay: {
    button: 'Would you pay through Portal?', title: 'Paying through Portal',
    text: 'This isn’t built yet, and we’re asking before we build it. A licensed payment company would hold the money until you have what you agreed.',
    ask: 'Would you use it?',
  },
  app: {
    button: 'Want Portal as an app?', title: 'A Portal app',
    text: 'There is no app yet. We’re asking before we build one for Android and iPhone.',
    ask: 'Would you install it?',
  },
  plan: {
    button: 'I’d like this plan', title: 'The business plan',
    text: 'You can’t buy this yet and nothing has been charged. We’re asking who would want it before we set a price.',
    ask: 'Would you pay for it each month?',
  },
} as const;
export type Door = keyof typeof DOORS;
export const isDoor = (value: unknown): value is Door => typeof value === 'string' && Object.hasOwn(DOORS, value);
export const ANSWERS = { yes: 'Yes', maybe: 'Maybe', no: 'No' } as const;

/** The main question: who is ready to use Portal? Every answer is one of these, so nobody can type personal details. */
export const READY = {
  side: { ask: 'What would you do on Portal?', options: { find: 'Find things', offer: 'Offer things', both: 'Both' } },
  kind: { ask: 'What matters most to you?', options: { homes: 'Homes and rooms', cars: 'Cars', gadgets: 'Gadgets', repairs: 'Repairs', lessons: 'Lessons', other: 'Something else' } },
  when: { ask: 'When would you start?', options: { now: 'Today', month: 'This month', later: 'Later', never: 'I wouldn’t' } },
  city: { ask: 'Where are you?', options: { ph: 'Port Harcourt', lagos: 'Lagos', abuja: 'Abuja', nigeria: 'Elsewhere in Nigeria', abroad: 'Outside Nigeria' } },
} as const;
export type Ready = keyof typeof READY;
export const isAnswer = (question: Ready, value: unknown): value is string => typeof value === 'string' && Object.hasOwn(READY[question].options, value);
