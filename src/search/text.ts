/**
 * Turning what people really type into something that can be compared: slang,
 * contractions, typos, "he" and "Abiram" for "you", and politeness around the
 * question. The answers' example questions go through the same steps.
 */

const SHORT: Record<string, string> = {
  u: 'you', ur: 'your', urself: 'yourself', ya: 'you', yu: 'you', yo: 'hello', pls: 'please', plz: 'please', plss: 'please', wat: 'what', wut: 'what', wht: 'what', whts: 'what is', whats: 'what is', wats: 'what is',
  hw: 'how', hows: 'how is', wheres: 'where is', whos: 'who is', whens: 'when is', whys: 'why is', abt: 'about', bout: 'about', nd: 'and', n: 'and', wanna: 'want to', gonna: 'going to', gimme: 'give me', lemme: 'let me',
  gotta: 'have to', dunno: 'do not know', cuz: 'because', bcz: 'because', coz: 'because', bcoz: 'because', bc: 'because', thx: 'thanks', tnx: 'thanks', thnx: 'thanks', thankyou: 'thank you', tysm: 'thank you', ty: 'thank you',
  k: 'ok', okay: 'ok', okey: 'ok', kk: 'ok', im: 'i am', ive: 'i have', ill: 'i will', youre: 'you are', youve: 'you have', youll: 'you will', dont: 'do not', doesnt: 'does not', didnt: 'did not', cant: 'can not', cannot: 'can not', wont: 'will not',
  isnt: 'is not', arent: 'are not', wasnt: 'was not', havent: 'have not', hasnt: 'has not', wouldnt: 'would not', couldnt: 'could not', shouldnt: 'should not', thats: 'that is', theres: 'there is',
  k8s: 'kubernetes', js: 'javascript', ts: 'typescript', py: 'python', ml: 'machine learning', dl: 'deep learning', genai: 'generative ai', llms: 'llm', apis: 'api', repos: 'repo', repository: 'repo', repositories: 'repo',
  proj: 'project', projs: 'projects', exp: 'experience', uni: 'university', clg: 'college', edu: 'education', info: 'information', pic: 'photo', pics: 'photos', fav: 'favourite', fave: 'favourite', favorite: 'favourite', favorites: 'favourites', color: 'colour',
  skillz: 'skills', hii: 'hi', hiii: 'hi', heyy: 'hey', heyyy: 'hey', helo: 'hello', hllo: 'hello', gud: 'good', gm: 'good morning', gn: 'good night', bro: '', bruh: '', dude: '', mate: '', sir: '', madam: '', maam: '', buddy: '', yaar: '', bhai: '',
  resumé: 'resume', résumé: 'resume', internships: 'internship', certs: 'certifications', cert: 'certification', msg: 'message', ph: 'phone', num: 'number', yrs: 'years', yr: 'year', yoe: 'years of experience', tel: 'tell', giv: 'give', shw: 'show', wch: 'which', whch: 'which', wich: 'which', dat: 'that', dis: 'this', da: 'the', teh: 'the', bcos: 'because', wud: 'would', cud: 'could', shud: 'should', gt: 'get', gf: 'girlfriend', bf: 'boyfriend', intro: 'introduction', ppl: 'people', smth: 'something', smthng: 'something', prob: 'probably', probs: 'probably', tbh: '', rly: 'really', def: 'definitely', diff: 'difference', bday: 'birthday', mins: 'minutes', min: 'minutes', rn: 'right now', atm: 'right now', tmrw: 'tomorrow',
};
const FULL: [RegExp, string][] = [
  [/\b(what|who|where|when|how|why|that|there|it|he|she|here|let)'s\b/g, '$1 is'], [/\bcan't\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/n't\b/g, ' not'], [/'re\b/g, ' are'], [/'ve\b/g, ' have'], [/'ll\b/g, ' will'], [/'m\b/g, ' am'], [/'d\b/g, ' would'],
];
/** One spelling for names that are written several ways. */
const NAMES: [RegExp, string][] = [
  [/\bc\s?sharp\b/g, 'c#'], [/\bc\s?plus\s?plus\b|\bcpp\b/g, 'c++'], [/\bnode\s?\.?\s?js\b/g, 'nodejs'], [/\bnext\s?\.?\s?js\b/g, 'nextjs'], [/\breact\s?\.?\s?js\b/g, 'react'], [/\bvue\s?\.?\s?js\b/g, 'vue'], [/\bthree\s?\.?\s?js\b/g, 'threejs'], [/\bexpress\s?\.?\s?js\b/g, 'express'],
  [/(^|\s)\.net\b|\bdot\s?net\b/g, ' dotnet'], [/\bpostgre(sql)?\b|\bpsql\b/g, 'postgres'], [/\bhugging\s?face\b/g, 'huggingface'], [/\bfast\s?api\b/g, 'fastapi'], [/\blang\s?chain\b/g, 'langchain'], [/\blang\s?graph\b/g, 'langgraph'], [/\blla?ma\s?index\b/g, 'llamaindex'], [/\bpower\s?bi\b/g, 'powerbi'],
  [/\bscikit[\s-]?learn\b/g, 'sklearn'], [/\btensor\s?flow\b/g, 'tensorflow'], [/\bpy\s?torch\b/g, 'pytorch'], [/\bmy\s?sql\b/g, 'mysql'], [/\bmongo\s?db\b|\bmongo\b/g, 'mongodb'], [/\btype\s?script\b/g, 'typescript'], [/\bjava\s?script\b/g, 'javascript'], [/\bpg\s?vector\b/g, 'pgvector'],
  [/\bspace\s?-?\s?learn(er|ing)?\b/g, 'spacelearn'], [/\bup\s?-?\s?wise\b/g, 'upwise'], [/\bgrave\s?-?\s?dash\b/g, 'gravedash'], [/\bsky\s?-?\s?rush\b/g, 'skyrush'], [/\blegion\s?-?\s?(vitals?|telemetry)\b/g, 'legionvitals'], [/\biiit\s?-?\s?h(yderabad)?\b/g, 'iiith'], [/\bi\s?-?hub\b(\s?-?data)?/g, 'iiith'],
  [/\b(linked\s?in)\b/g, 'linkedin'], [/\bgit\s?hub\b/g, 'github'], [/\bleet\s?code\b/g, 'leetcode'], [/\bweb\s?site\b/g, 'website'], [/\bport\s?folio\b/g, 'portfolio'], [/\bai\s?2027\b/g, 'ai2027'], [/\bopen\s?-?\s?ai\b/g, 'openai'], [/\bopen[\s-]?source(d)?\b/g, 'opensource'],
  [/\bartificial intelligence\b/g, 'ai'], [/\b(know|knew|use|used|using|with|write|learn|learnt|learned|like) go\b(?=\s*(?:$|[?,.!]|and\b|or\b|well\b))/g, '$1 golang'], [/\b(do|can) (you|he|she) know how to (?:use|work with|write in|code in|program in|build with)\b/g, '$1 $2 know'], [/\b(?:do|does) (you|he|she|u) know how to\b/g, 'can $1'],
  [/\bgpt\s?-?\s?ada\b/g, 'gptada'], [/\bfull\s?-?\s?time\b/g, 'fulltime'], [/\bpart\s?-?\s?time\b/g, 'parttime'], [/\bfull\s?-?\s?stack\b/g, 'fullstack'], [/\be-?mail\b/g, 'email'], [/\bwi\s?-?\s?fi\b/g, 'wifi'], [/\bmodel\s?(7|seven)\b/g, 'model7'], [/\bmodel\s?(8|eight)\b/g, 'model8'], [/\bcv\b(?=\s*(model|project|work|task))/g, 'computer vision'],
];
/** Most questions contain none of these, and one test is far cheaper than fifty replacements. */
const ANY_NAME = new RegExp(NAMES.map(([r]) => r.source).join('|'));
const PERSON = /\b(?:(?:sree|sri|shree)\s*)?(?:abi\s?ram|abhiram|abriam|abirma|sreeabiram)(?:\s+mandava)?\b|\bmandava\b|\b(?:this|the)\s+(?:guy|person|dude|man|candidate|applicant|author|developer|dev|owner|creator|student)\b|\bhe\b|\bshe\b|\bhim\b/g;
const PLEASE = [
  /^(?:(?:ok|so(?! (?:good|cool|far|what|bad)\b)|well(?! done)|um+|uh+|hmm+|hey|hi|hello|hola|namaste|dear|yo|please|kindly|and|but|also|now|right|alright|actually|basically|just|excuse me|(?:good )?(?:morning|afternoon|evening)|good day|a question|one question|quick question|quick one|quick q|question|just curious|curious)\b[\s,!.:-]*)+/,
  /^(?:can|could|would|will) (?:you|u)(?: please| kindly| just)? (?:share|provide|state|list|mention)\b\s*/,
  /^(?:(?:can|could|would|will|may|might) (?:you|u|i|we)(?: please| kindly| just)? )?(?:tell|explain|describe|let|give|show|share|teach|inform)(?: to)? (?:me|us)(?: know)?(?: please)?(?: a (?:bit|little)(?: more)?)?(?: (?:on|regarding))?\b\s*/,
  /^(?:i|we) (?:would (?:like|love) to|want to|need to|am curious to|am trying to|wish to) (?:know|ask|hear|see|find out|understand|learn)(?: more)?(?: if| whether)?\b\s*/,
  /^(?:i (?:was|am) (?:just )?(?:wondering|curious)|do you mind telling me|any idea|may i (?:know|ask)|can i (?:know|ask)|could i (?:know|ask)|do you know)(?: if| whether| about)?\b\s*(?=(?:what|who|where|when|why|how|which|if|whether|about|your|you)\b)/,
];
const TAIL = /[\s,]*(?:please|thanks|thank you|if you (?:do not )?mind|by the way|btw|asap|then|though|tho|huh|right|(?<!try )again)[\s!.]*$/;

/** Fold case, quotes and accents, and squeeze spaces. Keeps the words as typed. */
export const tidy = (q: string) => q.normalize('NFKC').replace(/[\u200b-\u200d\ufeff\ufe0f]/g, '').replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

/** One plain, lower-case way of saying it, with "you" for him. */
export function plain(q: string): string {
  let s = ` ${tidy(q).toLowerCase()} `;
  s = s.replace(/\b(a)\.(i)\.?\b/g, 'ai').replace(/([a-z])\1{3,}/g, '$1$1');
  if (s.includes("'")) for (const [a, b] of FULL) s = s.replace(a, b);
  if (ANY_NAME.test(s)) for (const [a, b] of NAMES) s = s.replace(a, b);
  // R is also a language, and "y" is only "why" when it starts something
  s = s.replace(/\bhow r\b/g, 'how are').replace(/\b(who|what|where|why) r\b/g, '$1 are').replace(/\br (you|u|your|ur|there|they|these)\b/g, 'are $1').replace(/^\s*y\b(?=\s|\?)/, ' why');
  s = s.replace(/[a-zé0-9]+/g, (w) => SHORT[w] ?? w);
  s = s.replace(/\b(?:abiram|abhiram|sree abiram|mandava)'s\b|\bhis\b|\bher\b(?= [a-z])/g, 'your').replace(PERSON, 'you').replace(/\bhimself\b|\bherself\b/g, 'yourself');
  s = s.replace(/\b(?:this|the|that) you\b(?: (?:person|guy|dude|man|kid|fellow))?/g, 'you').replace(/\bhas you\b/g, 'have you').replace(/\bdoes you\b/g, 'do you').replace(/\bis you\b/g, 'are you').replace(/\bwas you\b/g, 'were you').replace(/\byou (is|was|has)\b/g, (_, w: string) => `you ${w === 'is' ? 'are' : w === 'was' ? 'were' : 'have'}`).replace(/\byou(?: you)+\b/g, 'you').replace(/\byou's\b/g, 'your');
  return s.replace(/[^\p{L}\p{N}+#.\s'-]/gu, ' ').replace(/\.(?!\w)|(?<!\w)\.(?!\w)/g, ' ').replace(/(?<![a-z])'|'(?![a-z])|(?<!\w)-|-(?!\w)/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Take off the greeting and the politeness, unless that is all there is. */
export function core(p: string): string {
  let s = p;
  for (let i = 0; i < 2; i++) for (const r of PLEASE) { const t = s.replace(r, '').trim(); if (t) s = t; }
  const t = s.replace(TAIL, '').trim();
  return t || s;
}

export const words = (s: string) => s.match(/[\p{L}\p{N}][\p{L}\p{N}+#]*/gu) ?? [];

/** Words that mean the same thing when somebody is asking about a person or a project. */
const SAME = new Map<string, string>();
for (const group of [
  'best strongest greatest finest top coolest flagship', 'hard hardest harder tough toughest difficult difficulty difficulties challenge challenges challenging tricky trickiest', 'build built builds building make makes made making create created creates creating develop developed developing',
  'salary pay paid ctc compensation package stipend wage wages remuneration', 'company companies startup firm employer organisation organization business', 'cgpa gpa grade grades marks percentage', 'worry worried worries worrying scariest scary scared scare scares scary afraid fear frightened terrified concerned',
  'danger dangerous dangers risk risks risky harmful threat threats', 'replace replaced replaces replacing automate automated', 'engineer engineers developer developers programmer programmers coder coders', 'use uses used using', 'know knows knew known', 'break breaks broken breaking broke crack cracked cracking',
  'college university school institute', 'hire hiring hired recruit recruiting recruiter', 'photo photos picture pictures', 'start starts started starting begin began', 'end ends ended finish finished finishes over', 'like likes love loves enjoy enjoys', 'talk speak chat', 'big biggest bigger large largest major',
  'think opinion opinions thought thoughts view views', 'job jobs position positions opening openings opportunity opportunities vacancy vacancies', 'fail failed failure failures mistake mistakes wrong', 'project projects', 'smart smartest intelligent clever', 'fast speed quick performance', 'buy purchase', 'live living based located',
  'store stored stores save saved saves keep kept record recorded recording log logged track tracked tracking', 'money cost costs price prices priced pricing expensive', 'weekend weekends', 'award awards prize prizes achievement achievements accomplishment accomplishments', 'free available availability', 'person human guy',
  'marry married marriage wedding wed', 'escape escaped escapes', 'secret hidden private internal', 'relocate relocation move shift', 'certified certification certifications certificate certificates', 'competition competitions hackathon hackathons contest contests', 'old age', 'feedback criticism', 'website site webpage page',
]) { const w = group.split(' '); for (const x of w) SAME.set(x, w[0]); }
/** Words that add nothing to a question. */
const FILL = /^(?:actually|really|exactly|basically|literally|honestly|just|even|ever|quite|very|pretty|currently|please|simply|kinda|sorta|whole|entire)$/;
/** Words as they're compared: one word per meaning, endings and filler off. */
export const folded = (p: string, stem: (w: string) => string) => words(p).filter((w, _, all) => all.length < 3 || !FILL.test(w)).map((w) => SAME.get(w) ?? (w.length > 4 ? stem(w) : w));

/** Two things asked at once: "who are you and what do you do?" */
export function split(q: string): string[] {
  const parts = tidy(q).split(/(?<=[?!])\s+(?=\S)|(?<=\w\w\.)\s+(?=\S)|\s*(?:,\s*)?\b(?:and|also|then)\b\s+(?=(?:what|who|where|when|why|how|which|do|does|did|is|are|can|have|has|will)\b(?!\s+(?:about|so)\b))|\n+/i).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
  return parts.length ? parts : [q];
}

/** Edits between two words, counting a swap of neighbours as one. Stops early past `max`. */
export function edits(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2: number[] = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c.push(v); low = Math.min(low, v);
    }
    if (low > max) return max + 1;
    p2 = p; p = c;
  }
  return p[b.length];
}

/** Fixes typos, but only words nobody would recognise, and only towards words this page knows about. */
/** Is `long` just `short` with vowels put back in? */
function missing(short: string, long: string): boolean {
  let i = 0;
  for (const c of long) { if (c === short[i]) i++; else if (!'aeiou'.includes(c)) return false; }
  return i === short.length;
}

export class Speller {
  private readonly list: string[];
  private readonly memo = new Map<string, string>();
  private readonly ours: Map<string, number>;
  private readonly english: (w: string) => boolean;
  /** `ours` maps the words in the answers to how often they turn up; `english` says if a word is a word at all. */
  constructor(ours: Map<string, number>, english: (w: string) => boolean) {
    this.ours = ours; this.english = english;
    this.list = [...ours.keys()].filter((w) => w.length > 2 && !/\d/.test(w));
  }
  /** A word from the answers themselves. */
  own(w: string) { return this.ours.has(w); }
  knows(w: string) { return this.ours.has(w) || /^\d+$/.test(w) || this.english(w); }
  private word(w: string): string {
    if (w.length > 1 && w.length < 5 && !this.knows(w)) {
      // vowels left out: "wrk", "cn", "hv"
      let best = '', most = 1;
      for (const c of this.list) if (c[0] === w[0] && c.length - w.length < 3 && c.length > w.length && (this.ours.get(c) ?? 0) > most && missing(w, c)) { best = c; most = this.ours.get(c)!; }
      if (best) return best;
    }
    if (w.length < 4 || /[\d+#]/.test(w) || this.knows(w)) return w;
    const max = w.length < 7 ? 1 : 2;
    let best = '', least = 99;
    for (const c of this.list) {
      const d = edits(w, c, max);
      if (d > max) continue;
      // the first letter is rarely the wrong one, and a common word is a better guess than a rare one
      const cost = d + (c[0] === w[0] ? 0 : 0.6) - Math.min(0.4, Math.log(1 + (this.ours.get(c) ?? 0)) * 0.08);
      if (cost < least) { least = cost; best = c; }
    }
    return best || this.apart(w) || w;
  }
  /** "whatdoyoudo" */
  private apart(w: string): string {
    if (w.length < 7) return '';
    const at: (string[] | null)[] = [[]];
    for (let i = 1; i <= w.length; i++) {
      at[i] = null;
      for (let j = Math.max(0, i - 14); j < i; j++) {
        const s = w.slice(j, i), before = at[j];
        if (before && (s.length > 1 || s === 'i' || s === 'a') && (this.ours.get(s) ?? 0) > 1 && (!at[i] || at[i]!.length > before.length + 1)) at[i] = [...before, s];
      }
    }
    const all = at[w.length];
    return all && all.length > 1 && w.length / all.length > 2.4 ? all.join(' ') : '';
  }
  fix(s: string): string {
    return s.replace(/[a-z]+/g, (w) => { let r = this.memo.get(w); if (r === undefined) this.memo.set(w, (r = this.word(w))); return r; });
  }
}

const ONES: Record<string, number> = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100 };

/** A sum typed into the box. Returns null when it isn't one. */
export function sum(q: string): { text: string; value: number } | null {
  let s = tidy(q).toLowerCase().replace(/^(?:hey |hi |ok |so )*(?:what(?:'s| is|s)|calculate|compute|solve|how much is|evaluate|answer)?\s*/, '').replace(/[=?!\s]+$/g, '').replace(/,(?=\d{3}\b)/g, '');
  s = s.replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred)\b/g, (w) => String(ONES[w]));
  s = s.replace(/\bplus\b/g, '+').replace(/\bminus\b/g, '-').replace(/\b(?:times|multiplied by|into)\b|[x×](?=\s*[\d(])/g, '*').replace(/\b(?:divided by|over)\b|÷/g, '/').replace(/\bsquared\b/g, '^2').replace(/\*\*/g, '^').replace(/\bto the power(?: of)?\b/g, '^').replace(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*of\s*/g, '$1/100*')
    .replace(/(\d+(?:\.\d+)?)\s*out of\s*(\d+(?:\.\d+)?)(?:\s*(?:in|as)(?: an?)?\s*(?:%|percent(?:age)?))/g, '$1/$2*100')
    .replace(/(?:the )?(?:square root of|sqrt)\s*\(?\s*(\d+(?:\.\d+)?)\s*\)?/g, '$1^0.5');
  if (!/^[\d\s+\-*/^().]+$/.test(s) || !/\d/.test(s) || !/\d\s*[+\-*/^]\s*[\d(-]/.test(s) || s.length > 60) return null;
  if (/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}$/.test(s)) return null; // a date
  let i = 0;
  const t = s.replace(/\s+/g, ''), num = (): number => {
    if (t[i] === '-') { i++; return -num(); }
    if (t[i] === '(') { i++; const v = add(); if (t[i] !== ')') throw 0; i++; return v; }
    const m = /^\d+(\.\d+)?/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; return +m[0];
  };
  const pow = (): number => { const a = num(); if (t[i] !== '^') return a; i++; return a ** pow(); };
  const mul = (): number => { let a = pow(); while (t[i] === '*' || t[i] === '/') { const o = t[i++], b = pow(); a = o === '*' ? a * b : a / b; } return a; };
  const add = (): number => { let a = mul(); while (t[i] === '+' || t[i] === '-') { const o = t[i++], b = mul(); a = o === '+' ? a + b : a - b; } return a; };
  try { const v = add(); return i === t.length ? { text: t, value: v } : null; } catch { return null; }
}
