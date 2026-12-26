// Exact rational numbers on BigInt. No floating point surprises in the parser.
function babs(x) {
  return x < 0n ? -x : x;
}
function gcd(a, b) {
  a = babs(a);
  b = babs(b);
  while (b) {
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}

export class Rat {
  constructor(n, d = 1n) {
    n = BigInt(n);
    d = BigInt(d);
    if (d === 0n) throw new Error('Division by zero');
    if (d < 0n) {
      n = -n;
      d = -d;
    }
    const g = gcd(n, d) || 1n;
    this.n = n / g;
    this.d = d / g;
  }
  static of(x) {
    if (x instanceof Rat) return x;
    return typeof x === 'number' ? Rat.fromNumber(x) : new Rat(x);
  }
  static fromNumber(x) {
    if (!Number.isFinite(x)) throw new Error('Bad number');
    if (Number.isInteger(x)) return new Rat(BigInt(x));
    const s = x.toFixed(10).replace(/0+$/, '').replace(/\.$/, '');
    return Rat.parse(s);
  }
  static parse(str) {
    // "12", "-3.5", "1.25"
    const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(str.trim());
    if (!m) throw new Error('Bad number: ' + str);
    const sign = m[1] === '-' ? -1n : 1n;
    const frac = m[3] || '';
    const den = 10n ** BigInt(frac.length);
    const num = BigInt(m[2] + frac) * sign;
    return new Rat(num, den);
  }
  add(o) {
    o = Rat.of(o);
    return new Rat(this.n * o.d + o.n * this.d, this.d * o.d);
  }
  sub(o) {
    o = Rat.of(o);
    return new Rat(this.n * o.d - o.n * this.d, this.d * o.d);
  }
  mul(o) {
    o = Rat.of(o);
    return new Rat(this.n * o.n, this.d * o.d);
  }
  div(o) {
    o = Rat.of(o);
    if (o.n === 0n) throw new Error('Division by zero');
    return new Rat(this.n * o.d, this.d * o.n);
  }
  neg() {
    return new Rat(-this.n, this.d);
  }
  abs() {
    return new Rat(babs(this.n), this.d);
  }
  pow(k) {
    k = Number(k);
    if (!Number.isInteger(k) || Math.abs(k) > 50) throw new Error('Bad exponent');
    if (k === 0) return new Rat(1n);
    if (k < 0) return new Rat(1n).div(this.pow(-k));
    return new Rat(this.n ** BigInt(k), this.d ** BigInt(k));
  }
  isZero() {
    return this.n === 0n;
  }
  equals(o) {
    o = Rat.of(o);
    return this.n === o.n && this.d === o.d;
  }
  toNumber() {
    return Number(this.n) / Number(this.d);
  }
  toString() {
    return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`;
  }
}
