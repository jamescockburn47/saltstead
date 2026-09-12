// binary min-heap of [f, seq, col, row] — seq keeps ties deterministic
export class Heap {
  constructor() { this.a = []; }
  push(v) {
    const a = this.a;
    let i = a.length;
    a.push(v);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] < v[0] || (a[p][0] === v[0] && a[p][1] < v[1])) break;
      a[i] = a[p]; i = p;
    }
    a[i] = v;
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        if (l >= a.length) break;
        let c = l;
        if (r < a.length && (a[r][0] < a[l][0] || (a[r][0] === a[l][0] && a[r][1] < a[l][1]))) c = r;
        if (last[0] < a[c][0] || (last[0] === a[c][0] && last[1] <= a[c][1])) break;
        a[i] = a[c]; i = c;
      }
      a[i] = last;
    }
    return top;
  }
  get size() { return this.a.length; }
}
