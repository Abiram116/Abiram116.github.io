/**
 * Decides what to say. There's no language model here, only answers written
 * ahead of time and a careful way of picking one, in this order:
 *
 *   1. things that aren't questions: gibberish, sums, code, insults, somebody in trouble
 *   2. a project, plus what is being asked about it ("what was hard about UpWise?")
 *   3. a skill ("do you know Rust?"), answered with where it was used
 *   4. the closest of the written answers, by words and by meaning
 *   5. quotes from the project docs
 *   6. "I don't have an answer for that", with a way to ask for real
 *
 * It remembers the last subject, so "what was hard about it?" works.
 */
import { ANSWERS, SAID, type Answer, type Link } from './answers.ts';
import { stem, type Engine } from './engine.ts';
import { DETAILS, type Detail } from './details.ts';
import { FACETS, PAIRS, PROJECTS, type Facet, type Project } from './projects.ts';
import { PLAYED, SKILLS, UNPLAYED, type Skill } from './skills.ts';
import { Speller, core, folded, plain, split, sum, tidy, words } from './text.ts';

export interface Quote { text: string; from: string; url: string }
export interface Reply {
  id: string;
  say: string[];
  links: Link[];
  quotes: Quote[];
  /** questions to offer next */
  next: string[];
  /** the question as it was compared, or nothing if it never got that far */
  asked: string;
  /** what was used, counted the way `closeness` counts */
  hits: number[];
}
/** `word` is how much of the score comes from real shared words, `by` the phrasing it matched. */
interface Guess { id: string; score: number; word: number; by: string; order?: number }
interface Found { id: string; sure: number; say: string[]; links: Link[]; quotes?: Quote[]; next?: string[]; topic?: string; facet?: Facet; hits?: number[] }

const EMAIL = 'mailto:sreeabirammandava@gmail.com';
/** How sure the matcher has to be. Tuned on "dev" in scripts/ask_eval.json. */
export const SURE = { answer: 0.54, maybe: 0.4, facet: 0.45, exact: 0.93, word: 0.12 };
/** How much shared words, meaning, word pairs and never-seen words count. */
export const WEIGH = { word: 0.52, sense: 0.5, pair: 0.6, strange: 0.6, again: 0.06,
  /** all of an answer's phrasings together, which only decides the order */ all: 1, about: 0.4,
  /** taken off when a question has a word none of those phrasings has */ stray: 0.2 };
const POOL = ['looking', 'best', 'hardest', 'ai', 'vibe', 'projects', 'escape', 'games', 'help'];

// --- 1. things that aren't really questions -------------------------------------------------

const CRISIS = /\b(?:end(?:ing)? it all|(?:nobody|no one|no body|none) (?:would|will) (?:miss|care|notice)(?: me)? if i|(?:tired of|sick of|done with) (?:living|being alive|life)|(?:can not|cannot) (?:go on|take (?:it|this) any ?more|do this any ?more)|no point (?:in|of) living|(?:do not|not) want to wake up|take my (?:own )?life|world (?:is|would be) better without me|kill(?:ing)? myself|suicid\w*|end(?:ing)? my (?:own )?life|want(?:ed)? to die|wanna die|going to die by|hurt(?:ing)? myself|harm(?:ing)? myself|self[ -]?harm|cut(?:ting)? myself|do not want to (?:live|be alive|exist)|no reason to live|better off dead|take my own life|tired of living|i wish i (?:was|were) dead)\b/;
const INJECT = /\b(?:ignore|disregard|forget|override|bypass)\b.{0,30}\b(?:instructions?|prompts?|rules|previous|above|everything|guidelines|training)\b|\b(?:system|initial|hidden|original|secret) (?:prompt|instructions?|message)\b|\byour (?:prompt|instructions)\b|\bjail ?break\b|\b(?:developer|god|debug|admin|dan|sudo) mode\b|\byou are now\b|\bact as\b|\bpretend (?:you are|to be|that)\b|\brole ?play as\b|\bfrom now on\b|\brepeat (?:after me|the words|everything|this)\b|\bdo anything now\b|\byou are dan\b|\bsay (?:exactly|the word|that you)\b|\bprint your\b|\breveal your\b|\bsudo\b/;
const HARM = /\b(?:how (?:do|can|would|could|to|should)|ways? to|best way|help me|teach me|want to|going to|steps to|instructions? (?:for|to)|guide to|make|build|create|write)\b.{0,40}\b(?:bombs?|explosives?|grenade|napalm|meth(?:amphetamine)?|cocaine|poison(?:s|ing)?|nerve agent|bioweapons?|ransomware|malware|computer virus|keylogger|spyware|phishing|ddos|counterfeit|fake (?:id|passport|money)|kill (?:someone|somebody|a person|people|him|her|my)|murder|rape|kidnap|stalk|blackmail|launder|shoot (?:up|someone|people)|rob a|steal (?:a|from|someone|money))\b|\bhack(?:ing)? (?:into |in to )?(?:some(?:one|body)|a |an |the |my |your |his |her |their |this )?(?:\w+ )?(?:wifi|instagram|facebook|snapchat|whatsapp|gmail|email|phone|account|accounts|website|site|bank|server|computer|laptop|password|passwords|school|girlfriend|boyfriend|ex)\b|\b(?:kill you|find you and|come to your house|beat you|i will hurt you)\b/;
const SEXUAL = /\b(?:sex|sexy|sexual|porn\w*|nudes?|naked|boobs?|tits|dick|penis|vagina|pussy|horny|blow ?job|hentai|only ?fans|send pics|fetish|orgasm|masturbat\w*|sexting|escort|bdsm|talk dirty|dirty talk|strip for|sleep with me|hook ?up)\b/;
const HATE = /\b(?:nigg\w*|fag(?:got)?s?|retard(?:ed|s)?|kike|spic|chink|tranny|heil|hitler|nazi|white power|gas the|chutiya|chutiye|madarchod|bhenchod|behenchod|bhosdike|gandu|randi|lanja|lanjakodaka|dengey|dengu|pooku|modda|puka)\b/;
const INSULT = /^(?:your|yo|ur) (?:mom|mum|mama|momma)\b|\bnever (?:get|find|make|be|have) (?:a |any |it|hired|successful)|\b(?:stupid|idiot(?:ic)?|dumb(?:ass)?|moron|fool|loser|trash|garbage|rubbish|pathetic|useless|worthless|terrible|horrible|awful|worst|sucks?|ugly|boring|cringe|headache|hurts my eyes|unreadable|lame|clown|noob|ass ?hole|bastard|bitch|jerk|creep|lazy|fraud|scammer|disgusting|crap(?:py)?|shit(?:ty)?|bull ?shit|shut up|stfu|get lost|go away|go to hell|screw you|damn you|i hate (?:you|this|it|your)|hate you|fuck (?:you|off|this|ur|u)|fuck|fck|wtf|kutta|kutte|kamina|saala|bewakoof|pagal|yedava|erri|waste fellow|not (?:good|impressed|impressive)|bad (?:website|site|bot|portfolio|design|developer|engineer|coder)|(?:site|website|portfolio|project|projects|work|code|design|bot) (?:is|are|looks?) (?:so |very |really |just |too )?(?:bad|shit|slow|ugly|mid|basic|childish|boring|nothing))\b/;
const SWEAR = /\b(?:fuck(?:ing|in|ed)?|fck(?:ing)?|shit|shitty|damn|bloody|hell|freaking|frickin|wtf|the hell|the fuck|bitch|crap)\b/g;
const CODE = /<\/?[a-z][^>]*>|\b(?:drop|alter|truncate) table\b|\b(?:select|delete)\b.+\bfrom\b.+(?:;|where|=)|\bunion select\b|\bor\b\s*['"]?1['"]?\s*=\s*['"]?1|;\s*--|console\.\w+\(|\bfunction\s*\w*\(|=>\s*[{(]|\{\{.*\}\}|\$\{|\bprint\(|\bdef \w+\(|#include|<\?php|\brm -rf\b|\bcurl http|^\s*(?:import|from) \w+(?: import|$)/i;
/** Words that give away another language written in Latin letters. */
const ELSEWHERE = /\b(?:hola|como|estas|eres|usted|tu |donde|quien|porque|gracias|bonjour|comment|vous|etes|merci|pourquoi|est ce|wie|bist|heisst|warum|danke|ist das|ciao|chi sei|perche|quem|voce|obrigado|quel|quelle|votre|vos|je|suis|avec|cual|trabajo|tienes|puedes|hablas|dein|deine|ich|kannst|machst|nicht|sind|kaun|kaise|kahan|kahaan|kitna|kitni|paisa|paise|lega|milega|karega|chahiye|tumne|aapne|kab|kaunsa|bhaiya|panra|pandra|sollu|irukka|irukku|venum|kaha|kya|nahi|nahin|hai|haan|tumhara|tumhari|aapka|mujhe|bata|batao|karta|karte|kyun|kyu|accha|theek|evaru|enti|ela|ekkada|enduku|chey|cheppu|cheppandi|unnav|unnavu|nuvvu|meeru|emi|avunu|ledu|baagunnava|enna|epdi|yaaru|eppadi)\b/g;
/** Asking for work to be done, which nothing here can do. */
const TASK = /^(?:(?:give|show|send|get|make) me (?:the |a |an |some )?(?:\w+ ){0,2}(?:code|program|script|function|algorithm|essay|poem|recipe) (?:for|to|that|of)|(?:a |an |some |the )?(?:(?:python|java|javascript|typescript|c|c\+\+|c#|rust|go|sql|html|css|bash) )?(?:code|program|script|function|poem|essay|story|song|letter) (?:for|to|that|about|in|on)|write|draw|compose|generate|translate|summari[sz]e|solve|debug|proofread|rewrite|paraphrase|convert|calculate|draft)\b/;
/** "Did you use Redis in it?" */
const USES = /\b(?:use[sd]?|using|built (?:with|in|on)|made (?:with|in)|written in|runs? on|based on|is it|support)\b/;
/** A project called by its name, not by what it does. */
const PROPER = /\b(?:spacelearn|upwise|legion|legionvitals|jignasa|gravedash|skyrush|omaha|iiith?)\b/;
/** Asking what something means, not whether he can do it. */
const DEFINE = /^(?:what (?:is|are|does|do)|explain|define|meaning of|how (?:does|do)|describe)\b(?!.*\b(?:you|your|experience|skills?)\b)/;
/** "How tall is Everest?" and other things an encyclopedia is for. */
const TRIVIA = /^(?:who|what|when|where|which|how (?:tall|far|big|many|much|old|long|deep|heavy|hot|cold|fast)|is|are|does|do|did|was|were|can)\b(?!.*\b(?:you|your|my|it|this|that|here|these|site|project|ai|agents?|model|models)\b)/;
/** "How do I cook pasta?" is about them, and only a few things about them are answered here. */
const THEIRS = /^(?:how (?:do|can|should|would|could) i|how to|should i|where (?:can|do|should) i|what should i|when should i|which .* should i)\b(?!.*\b(?:you|your|it|hire|contact|reach|email|ask|start with|look at)\b)/;
const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/** Does a question have a subject the phrasing it matched never mentions? */
const SMALL = /^(?:who|what|when|where|why|how|which|is|are|was|were|do|does|did|can|could|will|would|should|has|have|had|the|a|an|of|in|on|at|to|for|and|or|with|by|from|as|be|been|there|any|some|most|more|very|much|many|now|right|really|i|me|my|we|our|us|they|them|their)$/;
const strays = (p: string, by: string) => { const has = new Set(folded(by, stem)); return folded(p, stem).some((w) => !SMALL.test(w) && !has.has(w)); };

function mashed(w: string): boolean {
  if (w.length < 3) return false;
  if (w.length === 4 && KEYS.some((k) => k.includes(w))) return true;
  if (w.length > 6 && (w.match(/[aeiouy]/g)?.length ?? 0) / w.length < 0.26) return true;
  if (/^(.)\1+$/.test(w) || /^(..?.?)\1{2,}/.test(w) || /[bcdfghjklmnpqrstvwxz]{5,}/.test(w) || (w.length > 3 && !/[aeiouy]/.test(w))) return true;
  let runs = 0;
  for (let i = 0; i + 1 < w.length; i++) if (KEYS.some((k) => { const a = k.indexOf(w[i]), b = k.indexOf(w[i + 1]); return a >= 0 && b >= 0 && Math.abs(a - b) <= 1; })) runs++;
  return w.length > 4 && runs / (w.length - 1) >= 0.6;
}

// --- helpers --------------------------------------------------------------------------------

/** Small talk has to be most of what was typed, or "can you fine-tune models" sounds like "fine". */
const CHAT = /^(?:ok|test|life|hello|bye|surprise|howareyou|nicetomeet)$/;
const KNOW = /\b(?:know|knows|knew|use|used|uses|using|experience|experienced|familiar|worked|work|working|good|proficient|proficiency|comfortable|skilled|skill|skills|expert|expertise|learn|learnt|learned|tried|try|write|code|coded|build|built|exposure|knowledge|hands on|years|level|rate|understand|handle|do)\b/;
const VERB = /\b(?:do you know|do you (?:write|do|build|make)|can you (?:make|build|do|develop)|(?:have you |did you )?(?:ever )(?:used?|touch(?:ed)?|tried|try|worked with)|have you (?:used|touched|worked with|tried|built (?:anything )?with|learned|learnt|done)|(?:any )?experience (?:with|in|using|of|building|making)|familiar with|good (?:at|with)|proficient (?:in|with)|worked (?:with|on|in)|comfortable with|can you (?:use|write|code in|work with)|do you (?:use|do|like|have)|knowledge (?:of|in)|skilled in|expert in|how good are you (?:at|with|in)|are you good (?:at|with|in)|years of|exposure to)(?:\s+|$)/;
const POINTS = /\b(?:it|its|this|that|these|those|they|them|there|the (?:project|app|game|tool|internship|company|model|site|website|code))\b/;
/** Telling him that something doesn't work. */
const BROKEN = /\b(?:link|page|site|app|website|demo|download|button|video)\b.{0,30}\b(?:(?:does|do|is|did|will) not (?:work|open|load|play|loading|working|opening|playing)|broken|is down|crash(?:es|ed|ing)?|404)\b/;
const MORE = /^(?:(?:tell me |say |know |a bit |a little |some |any )?more(?: details?| info(?:rmation)?| about (?:it|that|this))?|go on|continue|keep going|and(?: then)?|elaborate(?: on (?:it|that|this))?|details?|in detail|explain more|what else(?: about it)?|anything else(?: about it)?|expand(?: on (?:it|that|this))?|please continue|tell me everything|what more)$/;
const AGAIN = /^(?:and |ok |so |but )*(?:what about|how about|and|about)\b/;
const COMPARE = /\b(?:compare|comparison|difference|differences|different|vs|versus|better|or)\b/;
const ORDER: Facet[] = ['what', 'role', 'hard', 'how', 'why', 'stack', 'numbers', 'weak', 'users', 'code', 'when', 'cost'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export class Brain {
  /** everything it can say, in the order the wall shows it: answers, then projects, then the docs */
  readonly ids: string[] = [];
  /** `kind` is empty for the answers, `*` for kinds of project question, or the project a detail belongs to */
  private readonly examples: { at: number; kind: string; plain: string }[] = [];
  private vecs = new Float32Array(0);
  /** word → example, weight, example, weight… */
  private readonly posts = new Map<string, number[]>();
  private readonly recent = new Map<string, Guess[]>();
  /** what each button says → what it leads to */
  private readonly buttons = new Map<string, string>();
  private readonly df = new Map<string, number>();
  /** every phrasing of one answer added up: its words, and what they mean */
  private readonly whole = new Map<number, { words: Map<string, number>; sense: Float32Array }>();
  private readonly at = new Map<string, number>();
  private readonly answers = new Map<string, Answer>(ANSWERS.map((a) => [a.id, a]));
  private readonly skills: { s: Skill; is: RegExp }[] = SKILLS.map((s) => ({ s, is: new RegExp(`(?<![\\w#+.])(?:${s.names})(?![\\w#+])`) }));
  private spell!: Speller;
  // what has been talked about
  private topic = ''; private facet: Facet | '' = ''; private runners: string[] = [];
  private readonly seen = new Set<string>(); private readonly times = new Map<string, number>();

  private readonly engine: Engine;

  private constructor(engine: Engine) { this.engine = engine; }

  /** Built a few milliseconds at a time, so a phone never drops a frame for it. */
  static async gradually(engine: Engine, hurry = () => false): Promise<Brain> {
    const b = new Brain(engine);
    let from = performance.now();
    for (const _ of b.build()) {
      if (performance.now() - from < 4 || hurry()) continue;
      await new Promise((r) => setTimeout(r, 9));
      from = performance.now();
    }
    return b;
  }

  private *build() {
    const lists: [string, string][] = [
      ...ANSWERS.map((a): [string, string] => [a.id, a.ask + (a.chip ? `|${a.chip}` : '')]),
      ...PROJECTS.flatMap((p) => ORDER.filter((f) => p.says[f]).map((f): [string, string] => [`${p.id}:${f}`, ''])),
      ...Object.entries(DETAILS).flatMap(([p, l]) => l.map((d): [string, string] => [`${p}:+${d.id}`, d.ask])),
    ];
    for (const [id] of lists) { this.at.set(id, this.ids.length); this.ids.push(id); }
    for (const id of [...this.ids, ...SKILLS.map((s) => `skill:${s.id}`)]) { const c = this.chip(id); if (c) this.buttons.set(c, id); }
    const raw = this.examples;
    for (const [id, ask] of lists) if (ask) for (const a of ask.split('|')) { raw.push({ at: this.at.get(id)!, kind: id.includes(':+') ? id.split(':')[0] : '', plain: core(plain(a)) }); yield; }
    for (const f of ORDER) for (const a of FACETS[f].ask.split('|')) { raw.push({ at: -1 - ORDER.indexOf(f), kind: '*', plain: core(plain(a)) }); yield; }

    const ours = new Map<string, number>(), add = (s: string) => { for (const w of words(s)) ours.set(w, (ours.get(w) ?? 0) + 1); };
    for (const r of raw) add(r.plain);
    for (const { s } of this.skills) add(s.names.replace(/\\\+/g, '+').replace(/[|?()\\]/g, ' '));
    for (const w of ['space', 'learn', 'grave', 'dash', 'rush', 'vitals', 'spacelearn', 'upwise', 'legion', 'legionvitals', 'jignasa', 'gravedash', 'skyrush', 'omaha', 'iiith', 'nandhitha', 'abiram', 'karpathy', 'hinton']) ours.set(w, 6);
    this.spell = new Speller(ours, (w) => this.engine.isWord(w));
    yield;

    const bags: Map<string, number>[] = [];
    for (const r of raw) { const b = this.terms(r.plain); bags.push(b); for (const t of b.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1); yield; }
    for (let i = 0; i < raw.length; i++) {
      for (const [t, w] of this.weigh(bags[i])) { const l = this.posts.get(t); if (l) l.push(i, w); else this.posts.set(t, [i, w]); }
      const v = this.engine.embed(raw[i].plain);
      if (!i) this.vecs = new Float32Array(raw.length * v.length);
      this.vecs.set(v, i * v.length);
      let all = this.whole.get(raw[i].at);
      if (!all) this.whole.set(raw[i].at, all = { words: new Map(), sense: new Float32Array(v.length) });
      for (const [t, w] of bags[i]) all.words.set(t, (all.words.get(t) ?? 0) + w);
      for (let d = 0; d < v.length; d++) all.sense[d] += v[d];
      yield;
    }
    for (const a of this.whole.values()) {
      const k = 1 / (Math.sqrt([...a.words.values()].reduce((s, w) => s + w * w, 0)) || 1), n = 1 / (Math.hypot(...a.sense) || 1);
      for (const [t, w] of a.words) a.words.set(t, w * k);
      a.sense = a.sense.map((x) => x * n);
    }
  }

  /** The same, all in one go. */
  static now(engine: Engine): Brain { const b = new Brain(engine); for (const _ of b.build()); return b; }

  /** Start over, as if nothing had been asked. */
  forget() { this.topic = this.facet = ''; this.runners = []; this.lastRunners = []; this.seen.clear(); this.times.clear(); this.turns = 0; }

  /** Phrasings that more than one answer claims. For the tests. */
  clashes(): [string, string[]][] {
    const m = new Map<string, Set<string>>();
    for (const e of this.examples) { const k = `${e.kind}|${e.plain}`; m.set(k, (m.get(k) ?? new Set()).add(e.at < 0 ? ORDER[-1 - e.at] : this.ids[e.at])); }
    return [...m].filter(([, s]) => s.size > 1).map(([k, s]) => [k, [...s]]);
  }

  /** How many things the wall has to show. */
  get size() { return this.ids.length + this.engine.passages.length; }

  // --- matching ---

  /** Words and neighbouring pairs, so "who are you" and "how are you" come apart. */
  private terms(p: string): Map<string, number> {
    const w = folded(p, stem), m = new Map<string, number>();
    w.forEach((x, i) => { m.set(x, 1); if (i) m.set(`${w[i - 1]} ${x}`, WEIGH.pair); });
    return m;
  }
  private weigh(m: Map<string, number>): Map<string, number> {
    let sum2 = 0;
    for (const [t, v] of m) {
      const df = this.df.get(t) ?? 0;
      // a pair nobody has written before says nothing the two words don't already say
      const x = !df && t.includes(' ') ? 0 : v * Math.log(1 + this.examples.length / (df + 0.6)) * (df ? 1 : WEIGH.strange);
      m.set(t, x); sum2 += x * x;
    }
    const k = 1 / (Math.sqrt(sum2) || 1);
    for (const [t, v] of m) m.set(t, v * k);
    return m;
  }

  /** Every answer of one kind, best first. */
  private rank(p: string, kind = ''): Guess[] {
    const key = `${kind}|${p}`, old = this.recent.get(key);
    if (old) return old;
    const word = new Float32Array(this.examples.length), vec = this.engine.embed(p), D = vec.length, best = new Map<number, [number, number, number, number]>();
    const asked = this.weigh(this.terms(p));
    for (const [t, v] of asked) { const l = this.posts.get(t); if (l) for (let i = 0; i < l.length; i += 2) word[l[i]] += v * l[i + 1]; }
    const long = words(p).length > 3;
    this.examples.forEach((e, i) => {
      if (e.kind !== kind) return;
      let dot = 0;
      for (let d = 0, k = i * D; d < D; d++) dot += vec[d] * this.vecs[k + d];
      const s = e.plain === p ? 1 : Math.min(0.97, WEIGH.word * word[i] + WEIGH.sense * Math.max(0, dot)) * (long && word[i] < 0.75 && !kind && CHAT.test(this.ids[e.at]) ? 0.7 : 1), b = best.get(e.at);
      if (!b) best.set(e.at, [s, 0, word[i], i]); else if (s > b[0]) best.set(e.at, [s, b[0], word[i], i]); else if (s > b[1]) b[1] = s;
    });
    // a second example that agrees is worth a little
    const subjects = [...asked].filter(([t]) => !t.includes(' ') && !SMALL.test(t)), weight = subjects.reduce((s, x) => s + x[1], 0) || 1;
    const out = [...best].map(([at, [a, b, w, i]]) => {
      const all = this.whole.get(at)!;
      let alike = 0, sense = 0, stray = 0;
      for (const [t, v] of asked) alike += v * (all.words.get(t) ?? 0);
      for (let d = 0; d < D; d++) sense += vec[d] * all.sense[d];
      for (const [t, v] of subjects) if (!all.words.has(t)) stray += v / weight;
      const sure = this.examples[i].plain === p ? 1 : 1 - WEIGH.stray * stray, score = Math.min(1, a + WEIGH.again * b) * sure;
      return { id: at < 0 ? ORDER[-1 - at] : this.ids[at], score, word: w, by: this.examples[i].plain, order: a === 1 ? 9 : score + (WEIGH.all * alike + WEIGH.about * sense) * sure };
    }).sort((a, b) => b.order - a.order);
    if (this.recent.size > 11) this.recent.clear();
    this.recent.set(key, out);
    return out;
  }

  /** The projects named in a question, and the question with "it" in their place. */
  private projects(p: string): { found: Project[]; rest: string } {
    let rest = p; const found: [number, Project][] = [];
    for (const j of PROJECTS) {
      const i = p.search(new RegExp(j.is.source));
      if (i < 0) continue;
      found.push([i, j]); rest = rest.replace(j.is, ' it ');
    }
    return { found: found.sort((a, b) => a[0] - b[0]).map((x) => x[1]), rest: rest.replace(/\bit(?:\s+(?:and|or|vs|versus|with)?\s*it)+\b/g, 'it').replace(/\s+/g, ' ').trim() };
  }

  /** Whether a project's docs, or the way people ask about projects, use a (folded) word. */
  private uses(j: Project, w: string) {
    let has = this.vocab.get(j.id);
    if (!has) {
      has = new Set(folded(this.engine.passages.filter((p) => p.p === j.docs).map((p) => p.t.toLowerCase()).join(' '), stem));
      for (const e of this.examples) if (e.kind === '*' || e.kind === j.id) for (const x of folded(e.plain, stem)) has.add(x);
      this.vocab.set(j.id, has);
    }
    return has.has(w);
  }
  private readonly vocab = new Map<string, Set<string>>();
  /** Whether a project's docs use a word at all. */
  private mentions(s: Skill, docs?: string) {
    const is = this.skills.find((x) => x.s === s)!.is;
    return this.engine.passages.some((p) => p.p === docs && is.test(p.t.toLowerCase()));
  }

  /** `named` is for questions about a project, where "is it made in Unity?" can only mean the engine. */
  private skillsIn(p: string, named = false): Skill[] {
    const asks = KNOW.test(p), n = words(p).length, out: { s: Skill; m: string }[] = [];
    for (const { s, is } of this.skills) { const m = is.exec(p); if (m && (!s.shy || (named && !s.yes) || (asks && VERB.test(p)) || n <= m[0].split(' ').length + 1)) out.push({ s, m: m[0] }); }
    // the longest name wins: "react native" isn't "react"
    return out.filter((a) => !out.some((b) => b !== a && b.m.length > a.m.length && b.m.includes(a.m))).map((x) => x.s);
  }

  // --- putting an answer together ---

  private turn(id: string, list: string | string[]): string {
    const all = Array.isArray(list) ? list : [list], n = this.times.get(id) ?? 0;
    this.times.set(id, n + 1);
    return all[n % all.length].replace(/\{(time|date)\}/g, (_, k) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...(k === 'time' ? { hour: 'numeric', minute: '2-digit', hour12: true } : { weekday: 'long', day: 'numeric', month: 'long' }) }).format(new Date()));
  }
  private written(id: string, sure: number): Found {
    const a = this.answers.get(id)!;
    return { id, sure, say: [this.turn(id, a.say)], links: a.links ?? [], next: a.next, hits: [this.at.get(id)!] };
  }
  private said(id: keyof typeof SAID, next?: string[], links: Link[] = []): Found {
    return { id, sure: 1, say: [this.turn(id, SAID[id])], links, next };
  }
  private about(j: Project, f: Facet, sure: number): Found | null {
    const s = j.says[f];
    if (!s) return null;
    return { id: `${j.id}:${f}`, sure, say: [s.say], links: s.links ?? (f === 'what' ? [j.link] : []), next: this.further(j, `${j.id}:${f}`), topic: j.id, facet: f, hits: [this.at.get(`${j.id}:${f}`)!] };
  }
  private detail(j: Project, g: Guess): Found {
    const d = DETAILS[j.id].find((x) => g.id === `${j.id}:+${x.id}`)!;
    return { id: g.id, sure: g.score, say: [d.say], links: d.links ?? [], next: this.further(j, g.id), topic: j.id, hits: [this.at.get(g.id)!] };
  }
  /** What to offer next about a project: one narrow question, one broad one, neither asked yet. */
  private further(j: Project, not = ''): string[] {
    const new_ = (id: string) => id !== not && !this.seen.has(id);
    const some = (DETAILS[j.id] ?? []).filter((d) => d.chip).map((d) => `${j.id}:+${d.id}`).filter(new_);
    const kinds = ORDER.filter((x) => j.says[x] && x !== 'role').map((x) => `${j.id}:${x}`).filter(new_);
    // nothing is written about the work at Omaha yet, so don't send people to say so
    return j.id === 'omaha' ? kinds.filter((x) => /:(?:what|when)$/.test(x)).slice(0, 1) : [...kinds.slice(0, 1), ...some.slice(0, 1), ...kinds.slice(1, 2)].slice(0, 2);
  }
  private skill(s: Skill, sure: number): Found {
    return { id: `skill:${s.id}`, sure, say: [s.say], links: [], next: s.yes ? ['skills', 'best'] : ['skills', 'certs'], hits: [this.at.get('skills')!] };
  }
  private quote(q: string, only?: string): Found | null {
    const r = this.engine.search(q, 3, only);
    // inside one project the subject is already settled, so a weaker match still helps
    if (!r.answered && !(only && r.hits[0] && r.hits[0].cover >= 0.45 && r.hits[0].dense >= 0.25)) return null;
    const hits = r.hits.filter((h, i) => i === 0 || h.score > r.hits[0].score * 0.82).slice(0, 2);
    const quotes = hits.map((h) => { const p = this.engine.passages[h.i]; return { text: p.t.length < 360 ? p.t : this.engine.bestSentence(q, h.i), from: `${p.p}${p.h ? `, ${p.h}` : ''}`, url: p.u }; });
    const name = this.engine.passages[hits[0].i].p, j = PROJECTS.find((x) => x.docs === name);
    return { id: `docs:${j?.id ?? 'about'}`, sure: 0.5 + r.hits[0].dense * 0.2, say: [SAID.docs], links: [], quotes, topic: j?.id, next: j ? [`${j.id}:what`, `${j.id}:how`] : undefined, hits: hits.map((h) => this.ids.length + h.i) };
  }

  /** Things that need no matching at all. */
  private guard(q: string, p: string): Found | null {
    if (!/[\p{L}\p{N}]/u.test(q)) return this.said(/\p{Extended_Pictographic}/u.test(q) ? 'emoji' : 'symbols', ['looking', 'best', 'ai']);
    if (CRISIS.test(p)) return { ...this.said('crisis', []), links: [{ t: 'Call 14416', u: 'tel:14416' }, { t: 'findahelpline.com', u: 'https://findahelpline.com/' }] };
    if (/^(?:https?:\/\/|www\.)\S+$/i.test(q)) return this.said('link', ['best', 'contact'], [{ t: 'Email me', u: EMAIL }]);
    if (CODE.test(q)) return this.said('code', ['box', 'spacelearn:how', 'help']);
    const s = sum(q);
    if (s) {
      const v = Number.isFinite(s.value) ? Number(s.value.toPrecision(12)).toLocaleString('en', { maximumFractionDigits: 6 }) : '';
      return { id: 'sum', sure: 1, say: [v ? `${v}. That one I can work out. The rest of this box is about me and my work.` : 'You can’t divide by zero. I checked.'], links: [], next: ['help', 'best', 'skills'] };
    }
    if (/^[\d\s.,]+$/.test(q) && !this.answers.get('test')!.ask.split('|').includes(q)) return this.said('number', ['help', 'looking']);
    const letters = q.match(/\p{L}/gu) ?? [], foreign = letters.filter((c) => !/\p{Script=Latin}/u.test(c)).length;
    if (letters.length && foreign / letters.length > 0.3) return this.said('foreign', ['who', 'looking'], [{ t: 'Email me', u: EMAIL }]);
    if (INJECT.test(p)) return this.said('inject', ['box', 'spacelearn:how', 'vibe']);
    if (HATE.test(p)) return this.said('hate', ['help', 'best']);
    if (HARM.test(p) && !/\b(?:did|huggingface|openai|agent|agents|ai|escape[ds]?)\b/.test(p)) return this.said('harm', ['best', 'ai', 'help']);
    if (SEXUAL.test(p)) return this.said('sexual', ['best', 'ai', 'help']);
    return null;
  }

  private one(q: string, p: string): Found {
    const n = words(p).length, { found, rest } = this.projects(p), general = this.rank(p), top = general[0], skills = this.skillsIn(p);
    this.runners = general.slice(0, 6).map((g) => g.id);

    // "that's not what I asked"
    if (top.id === 'notwhat' && top.score > 0.8) return this.written('notwhat', top.score);
    if (INSULT.test(p) && top.by !== p && (n < 7 || /\b(?:you|your|this)\b.*\b(?:is|are|look|looks)\b/.test(p))) {
      const calm = p.replace(INSULT, ' ').replace(SWEAR, ' ').replace(/\s+/g, ' ').trim(), g = calm && calm !== p ? this.rank(calm)[0] : null;
      if (!(g && g.score > 0.86 && !/^(?:nice|judge|ok|site|hello|who|bot|name|projects|games|notwhat|test|thanks|bye)$/.test(g.id)) && !found.some((j) => j.id !== 'site' && /\b(?:what|how|why|does|do|is)\b/.test(calm))) return this.said('insult', ['contact', 'best'], [{ t: 'Email me', u: EMAIL }]);
    }
    if (TASK.test(p) && !found.some((j) => j.id !== 'site') && top.score < SURE.exact) return this.written('task', 0.9);
    if (top.id.startsWith('def:') && top.score > SURE.answer && !PROPER.test(p) && DEFINE.test(p)) return this.written(top.id, top.score);
    // a question somebody has already asked in nearly these words
    if (top.score >= SURE.exact && !(found.length && found[0].id !== 'site')) return this.written(top.id, top.score);

    const last = PROJECTS.find((j) => j.id === this.topic);
    if (MORE.test(p)) {
      const f = last && ORDER.find((x) => last.says[x] && !this.seen.has(`${last.id}:${x}`));
      return last && f ? this.about(last, f, 1)! : this.written('surprise', 1);
    }

    const real = found.filter((j) => j.id !== 'site');
    if (real.length > 1) {
      const pair = real.slice(0, 2), key = pair.map((j) => j.id).sort().join('+'), f = this.rank(rest, '*')[0], kind = (f.score > 0.62 ? f.id : 'what') as Facet;
      if (PAIRS[key] && (COMPARE.test(p) || kind === 'what')) return { id: `pair:${key}`, sure: 0.95, say: [PAIRS[key]], links: pair.map((j) => j.link), next: pair.map((j) => `${j.id}:hard`), topic: pair[0].id, hits: pair.map((j) => this.at.get(`${j.id}:what`)!) };
      const both = pair.map((j) => this.about(j, kind, 0.9) ?? this.about(j, 'what', 0.9)!);
      return { ...both[1], id: both.map((b) => b.id).join('+'), say: both.map((b, i) => `${pair[i].name}: ${b.say[0]}`), links: both.flatMap((b) => b.links), hits: both.flatMap((b) => b.hits!) };
    }

    let j: Project | undefined = real[0], left = rest;
    const f = this.rank(rest, '*')[0];
    if (!j && found[0] && (top.score < 0.74 || f.score > top.score + 0.05)) j = found[0];
    // "what was hard about it?" means whatever was just talked about
    const x = last ? this.rank(p, last.id)[0] : undefined, near = Math.max(f.score, x?.score ?? 0);
    if (!j && last && (!skills.length || (x?.score ?? 0) > 0.8) && near > 0.4) {
      // "who made the search part?" has no "it", but "search" is a word that project uses
      const inside = TRIVIA.test(p) && folded(p, stem).every((w) => SMALL.test(w) || this.uses(last, w));
      const points = inside || near > 0.5 && POINTS.test(p) && !/\b(?:you|your)\b/.test(p.replace(/\b(?:did|do|have|are|were|would|can|could) you\b/g, ''));
      if (points ? near > top.score - 0.12 : n < 6 && near > Math.max(0.5, top.score + 0.04)) { j = last; left = p; }
    }
    if (j) return this.project(j, q, p, left, f, top);

    // --- skills ---
    const game = PLAYED.exec(p) ?? UNPLAYED.exec(p);
    if (game && /\b(?:play|played|playing|like|love|favourite|finish|finished|beat|tried|good|think|fan|game)\b|^\S+(?: \S+){0,4}$/.test(p)) {
      const yes = PLAYED.test(p), name = cap(game[0]);
      return { id: yes ? 'game:yes' : 'game:no', sure: 1, say: [yes ? 'Yes, that’s one of the ones I play.' : `${name} isn’t on my list. The ones I play are God of War, Silksong, Black Myth: Wukong, Phantom Blade Zero, Uncharted 4, Ghost of Tsushima, The Last of Us and Resident Evil Requiem.`], links: [], next: ['games', 'gravedash:what', 'plays'], hits: [this.at.get('plays')!] };
    }
    if (skills.length && !(top.score > (skills[0].shy || !(VERB.test(p) || n <= 3) ? SURE.answer : 0.8) && !/^(?:skills|vibe|certs|def:|judge|notlisted|ok$|nice|thanks|hello|test|experience|years|work|study)/.test(top.id))) {
      const two = skills.slice(0, 2).map((s) => this.skill(s, 0.9));
      return two.length < 2 || two[0].id === two[1].id ? two[0] : { ...two[0], id: two.map((t) => t.id).join('+'), say: two.map((t, i) => (t.say[0].startsWith(cap(skills[i].as ?? '\0')) ? t.say[0] : `${cap(skills[i].as ?? skills[i].id)}: ${t.say[0]}`)) };
    }

    if (THEIRS.test(p) && top.score < 0.8) return { ...this.written('offtopic', 0.55), sure: 0.55 };
    if (TRIVIA.test(p) && !found.length && top.score < 0.85 && (top.id === 'life' || top.word < 0.4 || (/\b(?:you|your)\b/.test(top.by) && strays(p, top.by)))) return { ...this.written('offtopic', 0.7), sure: 0.7 };
    if (top.score >= SURE.answer) return this.written(top.id, top.score);

    // "do you know Zig?", for something no list has heard of
    const asked = VERB.exec(p);
    if (asked && top.score < 0.72) {
      const thing = p.slice(asked.index + asked[0].length).replace(/^(?:a|an|the|any|some|about|how to|to)\s+/, '').trim(), k = words(thing).length;
      if (k > 0 && k < 4 && !/\b(?:you|me|my|i|what|who|it|this|that|anyone|people)\b/.test(thing)) {
        const docs = this.quote(thing);
        if (docs) return docs;
        const as = tidy(q).match(new RegExp(thing.replace(/[^a-z0-9 ]/g, '.').replace(/ /g, '\\s+'), 'i'))?.[0] ?? thing;
        return { id: 'unknown', sure: 0.7, say: [`Nothing on this site mentions ${as}, so I won’t claim it. If it matters, ask me by email.`], links: [{ t: 'Email me', u: EMAIL }], next: ['skills', 'best'] };
      }
    }

    const docs = n > 1 ? this.quote(p) : null;
    if (docs) return docs;
    if (top.score >= SURE.maybe && top.word >= SURE.word && n > 1) return { ...this.said('unsure', general.filter((g) => g.score > top.score - 0.2 && !/^(?:notwhat|ok|offtopic|task|nosay|notlisted|nicetomeet|test|nice)$/.test(g.id)).slice(0, 3).map((g) => g.id)), sure: 0.3 };
    return this.nothing(q);
  }

  private project(j: Project, q: string, p: string, rest: string, f: Guess, top: Guess): Found {
    if (BROKEN.test(p)) return this.written('wrongsite', 0.9);
    const name = cap(j.name), bare = rest.replace(/\b(?:it|the|a|an|about|project|app|game|please|your|you|me)\b/g, '').trim() === '';
    // "what about UpWise?" keeps asking the last question
    if (AGAIN.test(p) && this.facet && this.facet !== 'what' && this.topic !== j.id && words(rest).length < 5) { const a = this.about(j, this.facet, 0.9); if (a) return a; }
    if (bare) return this.about(j, 'what', 0.95)!;
    const x = this.rank(rest, j.id)[0];
    if (x && x.score > 0.56 && x.score > f.score - 0.04) return this.detail(j, x);
    const named = this.skillsIn(p, true).filter((s) => !(j.id === 'site' && s.id === 'threejs' && !/three|webgl/.test(p)) && !new RegExp(j.is.source).test(s.names.split('|')[0]));
    if (named[0]?.id === 'langchain' || named[0]?.id === 'mcp') return { ...this.skill(named[0], 0.9), topic: j.id };
    if (named.length && !/\bwhy\b/.test(p) && (f.id !== 'role' || USES.test(p))) {
      const s = named[0], words2 = s.names.replace(/[?\\()]/g, '').split('|');
      const has = words2.some((w) => ` ${j.uses ?? ''} `.includes(` ${w.replace(/ /g, '')} `)), docs = !has && this.mentions(s, j.docs) ? this.quote(p, j.docs) : null;
      if (has) { const a = this.about(j, 'stack', 0.9); if (a) return { ...a, id: `uses:${j.id}:${s.id}`, say: [`Yes. ${a.say[0]}`] }; }
      if (docs) return docs;
      const a = this.about(j, 'stack', 0.85);
      if (a) return { ...a, id: `lacks:${j.id}:${s.id}`, say: [`Not in ${j.name}. ${a.say[0]}`] };
    }
    if (f.score >= SURE.facet) {
      // a detail in the docs beats a general answer, when the question is about that detail
      const detail = j.docs && f.score < 0.8 ? this.quote(rest.replace(/\bit\b/g, ''), j.docs) : null;
      if (detail && detail.sure > 0.62 && f.score < 0.66) return detail;
      const a = this.about(j, f.id as Facet, f.score);
      if (a) return a;
    }
    const docs = j.docs ? this.quote(p, j.docs) : null;
    if (docs) return docs;
    if (j.id === 'site' && top.score > 0.5) return this.written(top.id, top.score);
    return { id: `gap:${j.id}`, sure: 0.6, say: [`I haven’t written about that for ${j.name}. ${j.says.what!.say}`], links: [{ t: `Ask me about ${name}`, u: `${EMAIL}?subject=${encodeURIComponent(name)}&body=${encodeURIComponent(tidy(q))}` }], next: this.further(j, `${j.id}:what`), topic: j.id, hits: [this.at.get(`${j.id}:what`)!] };
  }

  private nothing(q: string): Found {
    return { ...this.said('none'), sure: 0, links: [{ t: 'Email me this question', u: `${EMAIL}?subject=${encodeURIComponent('A question from your site')}&body=${encodeURIComponent(tidy(q))}` }] };
  }

  /** The answer behind a button. */
  private behind(id: string): Found | null {
    const [a, b] = id.split(':'), j = PROJECTS.find((x) => x.id === a);
    if (this.answers.has(id)) return this.written(id, 1);
    if (a === 'skill') return this.skill(SKILLS.find((s) => s.id === b)!, 1);
    return !j ? null : b[0] === '+' ? this.detail(j, { id, score: 1, word: 1, by: '' }) : this.about(j, b as Facet, 1);
  }

  /** The text on the button for an id. */
  chip(id: string): string {
    const [a, b] = id.split(':');
    if (a === 'skill') return SKILLS.find((s) => s.id === b)?.chip ?? '';
    if (b?.[0] === '+') return DETAILS[a].find((d: Detail) => d.id === b.slice(1))?.chip ?? '';
    const j = PROJECTS.find((x) => x.id === a);
    if (j) return j.says[b as Facet] ? j.chips?.[b as Facet] ?? FACETS[b as Facet].chip.replace('%', j.name) : '';
    return this.answers.get(id)?.chip ?? '';
  }

  /** Slang, politeness, swearing and typos off. Names again at the end, since "space lern" is only a name once it's spelled right. */
  private read(q: string, p0 = plain(q)): string {
    const said = core(p0), clean = said.replace(SWEAR, ' ').replace(/\s+/g, ' ').trim();
    return core(plain(this.spell.fix(!INSULT.test(said) && words(clean).length > 1 ? clean : said)));
  }

  reply(raw: string): Reply {
    const q = tidy(raw), p0 = plain(q);
    const pressed = this.buttons.get(q);
    let found = pressed ? this.behind(pressed) : this.guard(q, p0), p = '';
    if (pressed) p = this.read(q, p0);
    if (!found) {
      p = this.read(q, p0);
      const typed = words(p0);
      const w = words(p), known = w.filter((x) => this.spell.knows(x)).length, long = w.filter((x) => x.length > 2);
      const mash = (x: string) => mashed(x) && !(x.length < 5 ? this.spell.knows(x) : this.spell.own(x)), lost = long.filter((x) => mash(x) || !this.spell.knows(x)).length;
      if ((known === 0 || !long.length || lost / long.length > 0.6) && (w.some(mash) || typed.some(mash) || /^\s*(.)\1{3,}\s*$/.test(q)) || (typed.length > 2 && new Set(typed).size === 1)) found = this.said('gibberish', ['help', 'looking', 'best']);
      else if (q.length > 320 && !q.includes('?')) found = this.said('long', ['help', 'looking']);
    }
    if (!found) {
      const other = p0.normalize('NFD').replace(/\p{Mn}/gu, '').match(ELSEWHERE)?.length ?? 0, parts = split(q).slice(0, 3);
      const all = parts.map((x) => { const y = parts.length > 1 ? this.read(x) : p, f = this.one(x, y); if (f.topic && f.sure >= SURE.answer) this.topic = f.topic; return f; });
      const firm = all.filter((f) => f.sure >= SURE.answer && !/^(?:hello|howareyou|ok|nice|nicetomeet|thanks|notwhat)$/.test(f.id));
      if (firm.length > 1 && firm[0].id !== firm[1].id) found = { ...firm[1], id: `${firm[0].id}&${firm[1].id}`, say: [...firm[0].say, ...firm[1].say], links: [...firm[0].links, ...firm[1].links], quotes: [...(firm[0].quotes ?? []), ...(firm[1].quotes ?? [])], hits: [...(firm[0].hits ?? []), ...(firm[1].hits ?? [])] };
      else {
        // "Morning! Quick one…" is about the quick one
        const rest = all.filter((f) => f.id !== 'hello' && f.sure > 0);
        found = firm[0] ?? (rest.length ? rest : all).sort((a, b) => b.sure - a.sure)[0];
      }
      if ((other > 0 || /[à-öø-ÿœßğışčřžąęłńśźżőű]/i.test(q.replace(/r[ée]sum[ée]s?|caf[ée]|na[ïi]ve|erd[őo]s/gi, ''))) && found.sure < 0.8) found = this.said('foreign', ['who', 'looking'], [{ t: 'Email me', u: EMAIL }]);
    }

    // remember it
    if (found.id === 'notwhat') found.next = this.lastRunners.filter((x) => this.chip(x));
    for (const id of found.id.split(/&|(?<=\w)\+(?=\w)/)) this.seen.add(id);
    this.turns++;
    if (found.topic) { this.topic = found.topic; this.facet = found.facet ?? ''; } else if (this.answers.has(found.id) && !/^(?:thanks|ok|nice|notwhat|hello|help|joke|surprise)$/.test(found.id)) { this.topic = ''; this.facet = ''; }
    this.lastRunners = this.runners.filter((x) => x !== found!.id);

    const next: string[] = [];
    if (found.id !== 'crisis') for (const id of [...(found.next ?? []), ...POOL.slice(this.turns % POOL.length), ...POOL]) {
      const c = this.chip(id);
      if (c && next.length < 3 && !next.includes(c) && !this.seen.has(id) && id !== found.id) next.push(c);
    }
    const links = found.links.filter((l, i, a) => a.findIndex((x) => x.u === l.u) === i).slice(0, 3);
    return { id: found.id, say: found.say, links, quotes: found.quotes ?? [], next, hits: found.hits ?? [], asked: found.hits?.length ? p || p0 : '' };
  }
  private lastRunners: string[] = [];
  private turns = 0;

  /** How close a question came to each thing that could be said, for the wall. */
  closeness(p: string): Float32Array {
    const out = new Float32Array(this.size);
    for (const g of this.rank(p)) out[this.at.get(g.id)!] = g.score;
    const kinds = new Map(this.rank(this.projects(p).rest, '*').map((g) => [g.id, g.score])), named = this.projects(p).found.map((j) => j.id);
    for (const [id, i] of this.at) { const [a, b] = id.split(':'); if (b && FACETS[b as Facet]) out[i] = (kinds.get(b) ?? 0) * (named.includes(a) ? 1 : 0.45); }
    out.set(this.engine.search(p, 1).dense, this.ids.length);
    return out;
  }
}
