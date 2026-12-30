// Lightweight mantissa-exponent BigNumber supporting 0 to 1e10000+
// Avoids 64-bit float precision loss past 2^53 (~9e15) on the path to 1e24+ stars.

export class BigNum {
  constructor(m = 0, e = 0) {
    if (m instanceof BigNum) {
      this.m = m.m;
      this.e = m.e;
      return;
    }
    if (typeof m === 'string') {
      const parsed = BigNum.fromString(m);
      this.m = parsed.m;
      this.e = parsed.e;
      return;
    }
    this.m = Number(m) || 0;
    this.e = Number(e) || 0;
    this.normalize();
  }

  static from(val) {
    if (val instanceof BigNum) return new BigNum(val.m, val.e);
    if (val && typeof val === 'object' && 'm' in val && 'e' in val) {
      return new BigNum(val.m, val.e);
    }
    return new BigNum(val, 0);
  }

  static fromString(str) {
    const num = Number(str);
    if (Number.isFinite(num) && num !== 0) return new BigNum(num, 0);
    const parts = String(str).toLowerCase().split('e');
    if (parts.length === 2) {
      return new BigNum(parseFloat(parts[0]) || 0, parseInt(parts[1], 10) || 0);
    }
    return new BigNum(0, 0);
  }

  normalize() {
    if (!Number.isFinite(this.m) || this.m === 0) {
      this.m = 0;
      this.e = 0;
      return this;
    }
    const sign = this.m < 0 ? -1 : 1;
    let absM = Math.abs(this.m);
    const shift = Math.floor(Math.log10(absM));
    if (shift !== 0 && Number.isFinite(shift)) {
      absM /= Math.pow(10, shift);
      this.e += shift;
    }
    this.m = sign * absM;
    return this;
  }

  clone() {
    return new BigNum(this.m, this.e);
  }

  toNumber() {
    if (this.m === 0) return 0;
    if (this.e > 308) return Infinity;
    if (this.e < -308) return 0;
    return this.m * Math.pow(10, this.e);
  }

  log10() {
    if (this.m <= 0) return -Infinity;
    return this.e + Math.log10(this.m);
  }

  cmp(other) {
    const b = BigNum.from(other);
    if (this.m === 0 && b.m === 0) return 0;
    if (this.m <= 0 && b.m > 0) return -1;
    if (this.m > 0 && b.m <= 0) return 1;
    if (this.e !== b.e) return this.e > b.e ? 1 : -1;
    if (Math.abs(this.m - b.m) < 1e-11) return 0;
    return this.m > b.m ? 1 : -1;
  }

  gte(other) { return this.cmp(other) >= 0; }
  gt(other) { return this.cmp(other) > 0; }
  lt(other) { return this.cmp(other) < 0; }

  add(other) {
    const b = BigNum.from(other);
    if (this.m === 0) return b;
    if (b.m === 0) return this.clone();
    const diff = this.e - b.e;
    if (diff > 15) return this.clone();
    if (diff < -15) return b;
    if (diff >= 0) {
      return new BigNum(this.m + b.m * Math.pow(10, -diff), this.e);
    }
    return new BigNum(b.m + this.m * Math.pow(10, diff), b.e);
  }

  sub(other) {
    const b = BigNum.from(other);
    return this.add(new BigNum(-b.m, b.e));
  }

  mul(other) {
    const b = BigNum.from(other);
    if (this.m === 0 || b.m === 0) return new BigNum(0, 0);
    return new BigNum(this.m * b.m, this.e + b.e);
  }

  div(other) {
    const b = BigNum.from(other);
    if (b.m === 0) return new BigNum(0, 0);
    if (this.m === 0) return new BigNum(0, 0);
    return new BigNum(this.m / b.m, this.e - b.e);
  }

  pow(exp) {
    if (this.m <= 0) return new BigNum(0, 0);
    const l = this.log10() * exp;
    const newE = Math.floor(l);
    const newM = Math.pow(10, l - newE);
    return new BigNum(newM, newE);
  }

  format(decimals = 2) {
    if (this.m === 0) return '0';
    if (this.e < 3) {
      const val = this.toNumber();
      if (val < 10 && val % 1 !== 0) return val.toFixed(1);
      return Math.floor(val).toLocaleString('en-US');
    }
    const suffixes = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
    const tier = Math.floor(this.e / 3);
    if (tier < suffixes.length) {
      const scaled = this.m * Math.pow(10, this.e - tier * 3);
      return `${scaled.toFixed(decimals)} ${suffixes[tier]}`;
    }
    return `${this.m.toFixed(decimals)}e${this.e}`;
  }
}
