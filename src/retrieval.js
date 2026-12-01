const stopWords = new Set(`a al algo alguna algun como con cual cuales cuando cuanto cuanta de del desde donde el ella en entre es esa ese esta este esto ha hay la las le lo los me mi no nos o para por que quien se si sin sobre son su sus te tiene tu un una unas uno unos y ya an and are as at be by can do does for from how i in is it of on or the to was were what when where which who with you`.split(' '));

function terms(text) {
  const normalized = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return (normalized.match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((word) => word.length > 1 && !stopWords.has(word));
}

export function chunkDocuments(documents) {
  return documents.flatMap(({ name, text }) => {
    const words = text.match(/\S{1,64}/gu) ?? [];
    const chunks = [];
    let start = 0;
    while (start < words.length) {
      let end = start;
      let length = 0;
      while (end < words.length && end - start < 100 && length + words[end].length <= 900) {
        length += words[end].length + 1;
        end += 1;
      }
      chunks.push({ name, section: chunks.length + 1, text: words.slice(start, end).join(' ') });
      if (end >= words.length) break;
      const overlap = Math.min(20, Math.floor((end - start) / 4));
      start = end - overlap;
    }
    return chunks;
  });
}

export function retrieve(question, documents) {
  const queryTerms = [...new Set(terms(question))];
  const chunks = chunkDocuments(documents);
  if (queryTerms.length === 0 || chunks.length === 0) return [];

  const indexed = chunks.map((chunk) => {
    const tokens = terms(chunk.text);
    const frequencies = new Map();
    for (const token of tokens) frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
    return { chunk, frequencies, length: tokens.length };
  });
  const averageLength = indexed.reduce((total, item) => total + item.length, 0) / indexed.length;
  if (averageLength === 0) return [];

  const weights = queryTerms.map((term) => {
    const matchingCount = indexed.filter(({ frequencies }) => frequencies.has(term)).length;
    return { term, idf: Math.log1p((indexed.length - matchingCount + 0.5) / (matchingCount + 0.5)) };
  });

  return indexed.map(({ chunk, frequencies, length }) => {
    const normalization = 1.2 * (0.25 + 0.75 * length / averageLength);
    const score = weights.reduce((total, { term, idf }) => {
      const frequency = frequencies.get(term) ?? 0;
      return total + idf * (frequency * 2.2) / (frequency + normalization);
    }, 0);
    return { ...chunk, score };
  }).filter(({ score }) => score > 0)
    .sort((first, second) => second.score - first.score)
    .slice(0, 3)
    .map(({ name, section, text }, index) => ({ id: index + 1, name, section, text }));
}
