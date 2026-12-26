const CENTROIDS = 256;

export class VectorIndex {
  private readonly rough: Float32Array;
  private readonly fine: Float32Array;
  private readonly scales: Float32Array;
  private readonly means: Int8Array;

  constructor(
    private readonly codes: Uint8Array,
    centroids: ArrayBuffer,
    means: ArrayBuffer,
    private readonly first: Uint32Array,
    private readonly parts: number,
    private readonly dimensions: number,
  ) {
    const works = first.length - 1;
    const size = CENTROIDS * dimensions;
    this.rough = new Float32Array(centroids, 0, size);
    this.fine = new Float32Array(centroids, 4 * size, size);
    this.scales = new Float32Array(means, 0, works);
    this.means = new Int8Array(means, 4 * works, works * dimensions);
  }

  scores(query: Float32Array): Float32Array {
    const { codes, rough, means, scales, first, parts, dimensions } = this;
    const works = first.length - 1;
    const count = first[works];
    const width = dimensions / parts;
    const total = new Float32Array(count);
    for (let work = 0; work < works; work++) {
      const row = work * dimensions;
      let sum = 0;
      for (let place = 0; place < dimensions; place++) sum += means[row + place] * query[place];
      total.fill(sum * scales[work], first[work], first[work + 1]);
    }
    const table = new Float32Array(CENTROIDS);
    for (let part = 0; part < parts; part++) {
      for (let code = 0; code < CENTROIDS; code++) {
        const at = (part * CENTROIDS + code) * width;
        let sum = 0;
        for (let place = 0; place < width; place++) sum += rough[at + place] * query[part * width + place];
        table[code] = sum;
      }
      const row = part * count;
      for (let number = 0; number < count; number++) total[number] += table[codes[row + number]];
    }
    return total;
  }

  restored(passage: number, work: number, details: Uint8Array): Float32Array {
    const { codes, rough, fine, means, scales, first, parts, dimensions } = this;
    const count = first[first.length - 1];
    const width = dimensions / parts;
    const fineWidth = dimensions / details.length;
    return Float32Array.from({ length: dimensions }, (_, place) => {
      const part = Math.floor(place / width);
      const finePart = Math.floor(place / fineWidth);
      return (
        means[work * dimensions + place] * scales[work] +
        rough[(part * CENTROIDS + codes[part * count + passage]) * width + (place % width)] +
        fine[(finePart * CENTROIDS + details[finePart]) * fineWidth + (place % fineWidth)]
      );
    });
  }
}

export function top(scores: Float32Array, size: number, allowed: Uint8Array | null): number[] {
  const heap: number[] = [];
  const lighter = (a: number, b: number) => scores[a] < scores[b] || (scores[a] === scores[b] && a > b);
  const sink = (at: number) => {
    const item = heap[at];
    for (;;) {
      let child = 2 * at + 1;
      if (child >= heap.length) break;
      if (child + 1 < heap.length && lighter(heap[child + 1], heap[child])) child++;
      if (!lighter(heap[child], item)) break;
      heap[at] = heap[child];
      at = child;
    }
    heap[at] = item;
  };
  for (let number = 0; number < scores.length; number++) {
    if (allowed && !allowed[number]) continue;
    if (heap.length < size) {
      heap.push(number);
      let at = heap.length - 1;
      while (at > 0) {
        const parent = (at - 1) >> 1;
        if (!lighter(heap[at], heap[parent])) break;
        [heap[at], heap[parent]] = [heap[parent], heap[at]];
        at = parent;
      }
    } else if (lighter(heap[0], number)) {
      heap[0] = number;
      sink(0);
    }
  }
  return heap.sort((a, b) => scores[b] - scores[a] || a - b);
}

export function dot(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  for (let place = 0; place < a.length; place++) sum += a[place] * b[place];
  return sum;
}
