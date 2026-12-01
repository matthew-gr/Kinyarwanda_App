import { describe, expect, it } from 'vitest';
import { SCENES } from './walk';
import {
  answer,
  askedToRepeat,
  boughtList,
  FLOW,
  fillReply,
  nextQuestion,
  PEOPLE,
  sayingTime,
  SPIRITUAL_QUESTIONS,
  type Person,
} from './walkPeople';
import { DEFAULT_RULES, type WalkRule } from './walkRules';

const rules: WalkRule[] = DEFAULT_RULES.map((r, i) => ({ ...r, id: `draft-${i}` }));
const open: Person = { ...PEOPLE.S2!, openness: 1 };
const closed: Person = { ...PEOPLE.S2!, openness: 0 };

describe('the people of the walk', () => {
  it('has one who talks at every stop with people, with a pace and patience in range', () => {
    for (const s of SCENES) {
      const x = PEOPLE[s.at]!;
      expect(x, s.at).toBeDefined();
      expect(x.patience).toBeGreaterThanOrEqual(5);
      expect(x.patience).toBeLessThanOrEqual(10);
      expect(x.openness).toBeGreaterThanOrEqual(0);
      expect(x.openness).toBeLessThanOrEqual(1);
    }
  });
  it('fills a reply with the person’s facts, and says which it told', () => {
    const x = PEOPLE.S2!; // Habimana, Nyamirambo, a trader, married, 3 children
    expect(fillReply('Nitwa {name}. Nawe?', x)).toEqual({
      text: 'Nitwa Habimana. Nawe?',
      told: ['name'],
    });
    expect(fillReply('{work}', x).text).toBe('Ndi umucuruzi.');
    expect(fillReply('{married} {children}', x)).toEqual({
      text: 'Yego, ndubatse. Mfite abana batatu.',
      told: ['married', 'children'],
    });
    expect(fillReply('{children}', PEOPLE.SW!).text).toBe('Nta bana mfite.');
    expect(fillReply('{work}', PEOPLE.W2!).text).toBe('Nta kazi mfite.');
  });
  it('takes a line’s time to say at their pace, longer when asked to go slower', () => {
    const x = { ...open, wordsPerMinute: 120 };
    expect(sayingTime('Mwiriwe neza! Amakuru?', x)).toBe(1500);
    expect(sayingTime('Mwiriwe neza! Amakuru?', x, 2)).toBe(3000);
  });
  it('hears "again" and "slower"', () => {
    expect(askedToRepeat('Subiramo')).toBe('repeat');
    expect(askedToRepeat('Ongera uvuge')).toBe('repeat');
    expect(askedToRepeat('Vuga buhoro, ndakwinginze')).toBe('slower');
    expect(askedToRepeat('Mwiriwe')).toBeNull();
  });
  it('asks the next question of the usual flow', () => {
    expect(nextQuestion([])).toBe('Amakuru?');
    expect(nextQuestion(['Amakuru?', 'Witwa nde?'])).toBe('Uturuka he?');
    expect(nextQuestion([...FLOW])).toBeNull();
  });
  it('fills a seller’s total, change and MoMo number', () => {
    const her = PEOPLE.S1!;
    expect(fillReply('Ni {momo}.', her).text).toBe('Ni 0788 123 456.');
    expect(fillReply('Byose ni {total}, ivunjisha {change}.', her, { spent: 1100 }).text).toBe(
      'Byose ni 1100, ivunjisha 3900.',
    );
  });
  it('lets only a seller sell, and asks her own questions', () => {
    const buy = answer(rules, 'Ndashaka avoka eshatu', 'morning', PEOPLE.S2!, 0.5, []);
    expect(buy.kind).toBe('none');
    const sold = answer(rules, 'Ndashaka avoka eshatu', 'morning', PEOPLE.S1!, 0.5, []);
    expect(sold.kind === 'rule' && sold.rule.price).toBe(600);
    expect(nextQuestion([], PEOPLE.S1!)).toBe('Murakaza neza! Urashaka iki?');
  });
  it('adds up what was bought', () => {
    expect(boughtList(['3 avocados', '5 oranges', '3 avocados'])).toEqual([
      '6 avocados',
      '5 oranges',
    ]);
  });
});

describe('how a person answers', () => {
  it('answers common talk by the closest rule', () => {
    const a = answer(rules, 'Witwa nde?', 'morning', closed, 0.5, []);
    expect(a.kind === 'rule' && a.rule.reply).toBe('Nitwa {name}. Nawe witwa nde?');
    expect(answer(rules, 'Ndashaka amazi', 'morning', closed, 0.5, []).kind).toBe('none');
  });
  it('takes up the spiritual by openness: a spiritual reply, or the common talk', () => {
    const yes = answer(rules, 'Yesu agukunda', 'morning', open, 0.99, []);
    expect(yes.kind === 'rule' && yes.rule.replySpiritual).toBe(true);
    const no = answer(rules, 'Yesu agukunda', 'morning', closed, 0, []);
    expect(no.kind === 'rule' && !no.rule.replySpiritual).toBe(true);
    // 60% open: a chance of .5 takes it up, .7 doesn't.
    const half = { ...open, openness: 0.6 };
    expect(
      (answer(rules, 'Izere Yesu', 'morning', half, 0.5, []) as { rule: WalkRule }).rule.records,
    ).toBe('accepted');
    expect(
      (answer(rules, 'Izere Yesu', 'morning', half, 0.7, []) as { rule: WalkRule }).rule.reply,
    ).toBe('Nzabitekerezaho.');
  });
  it('asks a spiritual question, or goes on with the flow, when no rule has the reply', () => {
    const only: WalkRule[] = [
      { id: 'x', when: 'Imana ni nziza', reply: 'Yego.', whenSpiritual: true },
    ];
    expect(answer(only, 'Imana ni nziza', 'morning', open, 0.1, [])).toEqual({
      kind: 'question',
      text: SPIRITUAL_QUESTIONS[0],
      spiritual: true,
    });
    const spiritualOnly: WalkRule[] = [
      {
        id: 'y',
        when: 'Imana ni nziza',
        reply: 'Koko!',
        whenSpiritual: true,
        replySpiritual: true,
      },
    ];
    expect(answer(spiritualOnly, 'Imana ni nziza', 'morning', closed, 0.1, ['Amakuru?'])).toEqual({
      kind: 'question',
      text: 'Witwa nde?',
      spiritual: false,
    });
  });
});
