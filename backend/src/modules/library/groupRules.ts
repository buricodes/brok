export type Rule = [name: string, fits: RegExp];
const rule = (name: string, words: string): Rule => [name, new RegExp(`(^|[^a-z])(${words})`, 'i')];

export const MOODS = [
  rule(
    'Smug',
    'smug|cocky|unbothered|smirk|gloat|arrogan|swagger|confident|cool|flex|sly|mischie|scheming|knowing|satisf|villain',
  ),
  rule(
    'Celebrating',
    'celebrat|triumph|ecsta|victor|joy|excite|hype|party|euphor|proud|cheer|happy|delight|worship|elat|glee|win|relief',
  ),
  rule(
    'Panicking',
    'panic|dread|fear|scared|terrif|horror|anxi|overwhelm|stress|desper|nervous|alarm|tense|tension|ominous|existential|urgent|franti|worr',
  ),
  rule('Confused', 'confus|puzzl|baffl|lost|bewilder|clueless|perplex|calculat'),
  rule('Shocked', 'shock|disbelief|speechless|stun|surpris|jaw|awe|amaz|impressed|wow|mind'),
  rule(
    'Not convinced',
    'unimpress|skeptic|sceptic|suspic|doubt|judg|disapprov|side.?eye|denial|dismiss|disgust|contempt|cringe',
  ),
  rule(
    'Angry',
    'ang(er|ry)|rage|furious|fury|frustrat|exasperat|annoy|irritat|outrage|defian|hostil|confront|fed up',
  ),
  rule('Awkward', 'awkward|embarrass|uncomfort|guilt|shame|sheepish|caught|interrogat'),
  rule(
    'Sad',
    'sad|cry|grief|heartb|despair|defeat|resign|disappoint|regret|melanchol|lonely|nostalg|exhaust|tired|weary|betray|hopeless',
  ),
  rule(
    'Chaos',
    'chao|disaster|destruct|mayhem|absurd|unhinged|crazy|manic|wild|frenz|violent|slapstick|surreal|epic',
  ),
  rule(
    'Deadpan',
    'deadpan|bored|blank|calm|stoic|numb|serious|serene|patien|waiting|indifferen|apath|zen|focus|determin|resol',
  ),
  rule(
    'Funny',
    'funny|humou?r|sarcas|iron|mock|playful|amus|silly|laugh|comed|goofy|relat|tease|teasing|cheeky',
  ),
  rule('Announcements', 'corporate|launch|inform|announce|profession|promotional|sleek|inspir|hopeful|eager'),
];

export const TOPICS = [
  rule('Outages and bugs', 'outage|down|bug|slow|delay|crash|rate limit|usage limit|incident|broken|error'),
  rule('Launches', 'launch|ship|release|rebrand|announce|demo|keynote'),
  rule('Security', 'secur|hack|surveil|privacy|leak|age verif|cyber|fraud|scam'),
  rule(
    'Pricing and money',
    'pric|money|financ|crypto|fund|token|free|invest|billing|cost|stock|valuation|econom|market crash|earning|credit|giveaway',
  ),
  rule('Rivalry', 'rival|compet|benchmark|comparison|claim|copy|drama|feud|vs|comeback|war'),
  rule(
    'Work and coding',
    'dev|work|vibe cod|coding|code|layoff|jobs?($|[^a-z])|meeting|burnout|startup|program|hiring|interview|office|open source|github|deadline|boss|career|founder|prompt',
  ),
  rule(
    'AI',
    'ai($|[^a-z])|agent|claude|openai|gpt|opus|model|nvidia|anthropic|gemini|llm|grok|robot|jensen|nano banana|agi|math',
  ),
  rule(
    'Sport, film and games',
    'sport|football|nba|nfl|game|gaming|gadget|movie|film|tv|music|fandom|xqc|stream|anime|celebr',
  ),
];
