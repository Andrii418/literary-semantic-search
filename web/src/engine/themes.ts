const FAR = 5;

export function closeness(vector: Float32Array, themes: Int8Array): Float32Array {
  const size = vector.length;
  const scores = new Float32Array(themes.length / size);
  let sum = 0;
  let squares = 0;
  for (let theme = 0; theme < scores.length; theme++) {
    let score = 0;
    for (let place = 0; place < size; place++) score += vector[place] * themes[theme * size + place];
    scores[theme] = score;
    sum += score;
    squares += score * score;
  }
  const mean = sum / scores.length;
  const spread = Math.sqrt(Math.max(0, squares / scores.length - mean * mean)) || 1;
  return scores.map((score) => Math.min(1, Math.max(0, (score - mean) / spread / FAR)));
}

export function closest(near: Float32Array, count: number): number[] {
  return Array.from(near.keys())
    .filter((theme) => near[theme] > 0)
    .sort((a, b) => near[b] - near[a])
    .slice(0, count);
}
