// Topics supported by StepLens, with detection hints and example working.
export const TOPICS = [
  {
    id: 'linear-equations',
    name: 'Linear equations in one variable',
    short: 'Linear equations',
    example: '2x + 3 = 11\n2x = 11 - 3\n2x = 8\nx = 4',
    keywords: ['solve', 'equation', 'find x', 'value of x'],
  },
  {
    id: 'simplifying-expressions',
    name: 'Simplifying algebraic expressions',
    short: 'Simplifying expressions',
    example: '3(x + 2) - 4x\n3x + 6 - 4x\n-x + 6',
    keywords: ['simplify', 'expression', 'expand', 'collect'],
  },
  {
    id: 'fractions',
    name: 'Fractions',
    short: 'Fractions',
    example: '1/2 + 1/3\n3/6 + 2/6\n5/6',
    keywords: ['fraction', 'add fractions', 'simplify fraction'],
  },
  {
    id: 'percentages',
    name: 'Percentages',
    short: 'Percentages',
    example: 'Discount = 20% of 800\n= 20/100 × 800\n= 160',
    keywords: ['percent', 'percentage', 'discount', 'increase', 'decrease'],
  },
  {
    id: 'ratio-proportion',
    name: 'Ratio and proportion',
    short: 'Ratio and proportion',
    example: '4 : 6\n= 2 : 3',
    keywords: ['ratio', 'proportion', 'share in the ratio'],
  },
  {
    id: 'bodmas',
    name: 'Order of operations (BODMAS)',
    short: 'BODMAS',
    example: '2 + 3 × 4\n2 + 12\n14',
    keywords: ['bodmas', 'order of operations', 'simplify the expression', 'evaluate'],
  },
  {
    id: 'area-perimeter',
    name: 'Area and perimeter of simple shapes',
    short: 'Area and perimeter',
    example: 'Area = 8 × 5 = 40 cm^2\nPerimeter = 2 × (8 + 5) = 2 × 13 = 26 cm',
    keywords: ['area', 'perimeter', 'rectangle', 'triangle', 'circle', 'square'],
  },
];

export function topicName(id) {
  return TOPICS.find((t) => t.id === id)?.short ?? 'General';
}

// Heuristic topic guess from the working text. Returns a topic id or null.
export function detectTopic(text) {
  const t = String(text ?? '').toLowerCase();
  if (!t.trim()) return null;
  const hasVar = /[a-z]/.test(t.replace(/\b(cm|mm|km|sq|units|rupees|of|percent|area|perimeter|length|breadth|radius|square|triangle|circle|discount|price|increase|decrease|total|parts|step|line|final|cost|marked|selling|number|boys|girls|ratio|simplify|solve|find|the|and|is|are|from|into)\b/g, ''));
  if (/\b(area|perimeter)\b/.test(t)) return 'area-perimeter';
  if (/\b(ratio|proportion)\b|:/.test(t) && !/^[^:]*=[^:]*$/.test(t)) {
    if (/\d\s*:\s*\d/.test(t)) return 'ratio-proportion';
  }
  if (/%/.test(t) || /\bpercent(age)?\b/.test(t)) return 'percentages';
  if (/\bbodmas\b|\border of operations\b/.test(t)) return 'bodmas';
  if (hasVar && t.includes('=')) return 'linear-equations';
  if (hasVar) return 'simplifying-expressions';
  if (/^\s*\d+\s*\/\s*\d+\s*[+-]\s*\d+\s*\/\s*\d+/m.test(t)) return 'fractions';
  if (/[+×*÷\/^]/.test(t)) return 'bodmas';
  return null;
}
