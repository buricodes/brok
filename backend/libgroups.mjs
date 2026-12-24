const L = (name, words) => [name, new RegExp(`(^|[^a-z])(${words})`, 'i')];
const MOODS = [
  L(
    'Smug',
    'smug|cocky|unbothered|smirk|gloat|arrogan|swagger|confident|cool|flex|sly|mischie|scheming|knowing|satisf|villain',
  ),
  L(
    'Celebrating',
    'celebrat|triumph|ecsta|victor|joy|excite|hype|party|euphor|proud|cheer|happy|delight|worship|elat|glee|win|relief',
  ),
  L(
    'Panicking',
    'panic|dread|fear|scared|terrif|horror|anxi|overwhelm|stress|desper|nervous|alarm|tense|tension|ominous|existential|urgent|franti|worr',
  ),
  L('Confused', 'confus|puzzl|baffl|lost|bewilder|clueless|perplex|calculat'),
  L('Shocked', 'shock|disbelief|speechless|stun|surpris|jaw|awe|amaz|impressed|wow|mind'),
  L(
    'Not convinced',
    'unimpress|skeptic|sceptic|suspic|doubt|judg|disapprov|side.?eye|denial|dismiss|disgust|contempt|cringe',
  ),
  L(
    'Angry',
    'ang(er|ry)|rage|furious|fury|frustrat|exasperat|annoy|irritat|outrage|defian|hostil|confront|fed up',
  ),
  L('Awkward', 'awkward|embarrass|uncomfort|guilt|shame|sheepish|caught|interrogat'),
  L(
    'Sad',
    'sad|cry|grief|heartb|despair|defeat|resign|disappoint|regret|melanchol|lonely|nostalg|exhaust|tired|weary|betray|hopeless',
  ),
  L(
    'Chaos',
    'chao|disaster|destruct|mayhem|absurd|unhinged|crazy|manic|wild|frenz|violent|slapstick|surreal|epic',
  ),
  L(
    'Deadpan',
    'deadpan|bored|blank|calm|stoic|numb|serious|serene|patien|waiting|indifferen|apath|zen|focus|determin|resol',
  ),
  L(
    'Funny',
    'funny|humou?r|sarcas|iron|mock|playful|amus|silly|laugh|comed|goofy|relat|tease|teasing|cheeky',
  ),
  L('Announcements', 'corporate|launch|inform|announce|profession|promotional|sleek|inspir|hopeful|eager'),
];
const TOPICS = [
  L('Outages and bugs', 'outage|down|bug|slow|delay|crash|rate limit|usage limit|incident|broken|error'),
  L('Launches', 'launch|ship|release|rebrand|announce|demo|keynote'),
  L('Security', 'secur|hack|surveil|privacy|leak|age verif|cyber|fraud|scam'),
  L(
    'Pricing and money',
    'pric|money|financ|crypto|fund|token|free|invest|billing|cost|stock|valuation|econom|market crash|earning|credit|giveaway',
  ),
  L('Rivalry', 'rival|compet|benchmark|comparison|claim|copy|drama|feud|vs|comeback|war'),
  L(
    'Work and coding',
    'dev|work|vibe cod|coding|code|layoff|jobs?($|[^a-z])|meeting|burnout|startup|program|hiring|interview|office|open source|github|deadline|boss|career|founder|prompt',
  ),
  L(
    'AI',
    'ai($|[^a-z])|agent|claude|openai|gpt|opus|model|nvidia|anthropic|gemini|llm|grok|robot|jensen|nano banana|agi|math',
  ),
  L(
    'Sport, film and games',
    'sport|football|nba|nfl|game|gaming|gadget|movie|film|tv|music|fandom|xqc|stream|anime|celebr',
  ),
];
const list = v =>
  []
    .concat(v ?? [])
    .flatMap(x => String(x).split(','))
    .map(x => x.trim())
    .filter(Boolean);
const first = (rules, words) => {
  for (const w of words) for (const [name, re] of rules) if (re.test(w)) return name;
  return '';
};
const who = p => {
  const n = p
    .replace(/\((as )?([^)]*)\)/i, (_, _a, x) =>
      /^(as|animated|cartoon|tv|film|host)/i.test(x) ? '' : ` | ${x}`,
    )
    .split('|')[0]
    .replace(/["“”]/g, '')
    .trim();
  return n.length > 1 &&
    n.length < 40 &&
    /^\p{Lu}/u.test(n) &&
    !/^(unknown|unidentified|a |the |two |man|woman|group|crowd|actor|none|various|anonymous)/i.test(n)
    ? n
    : '';
};
export function groupsOf(x) {
  const face = []
    .concat(x.people ?? [])
    .map(p => who(String(p)))
    .find(Boolean);
  const feel = first(MOODS, list(x.emotion));
  const t = list(x.topics);
  const topic = first(
    TOPICS,
    t.filter(w => !/^general$/i.test(w)),
  );
  return {
    ...(feel ? { feel } : list(x.emotion).length ? { feel: 'Something else' } : {}),
    ...(topic ? { topic } : t.length ? { topic: 'Fits anything' } : {}),
    ...(face ? { person: face } : {}),
  };
}
