import type { ApiFormattedText, ApiMessageEntity } from '../../api/types';

const RE_MARK = /⟦(\/?)(\d+)⟧/g;

/** Wraps formatted parts in neutral marks, which a language model keeps where they belong in a rewritten text */
export function addEntityMarks({ text, entities = [] }: ApiFormattedText) {
  if (!entities.length) return text;

  const marks = entities.flatMap(({ offset, length }, index) => [
    { position: offset, isClosing: false, length, index },
    { position: offset + length, isClosing: true, length, index },
  ]).sort((a, b) => (
    a.position - b.position
    || Number(b.isClosing) - Number(a.isClosing)
    // Outer entities open first and close last
    || (a.isClosing ? a.length - b.length || b.index - a.index : b.length - a.length || a.index - b.index)
  ));

  let result = '';
  let lastPosition = 0;
  marks.forEach(({ position, isClosing, index }) => {
    result += `${text.slice(lastPosition, position)}⟦${isClosing ? '/' : ''}${index}⟧`;
    lastPosition = position;
  });

  return result + text.slice(lastPosition);
}

/** Turns the marks back into the entities they stood for. Marks the model broke are dropped */
export function parseEntityMarks(marked: string, sourceEntities: ApiMessageEntity[] = []): ApiFormattedText {
  const entities: ApiMessageEntity[] = [];
  const openOffsets = new Map<number, number>();
  let text = '';
  let lastIndex = 0;

  for (const match of marked.matchAll(RE_MARK)) {
    text += marked.slice(lastIndex, match.index);
    lastIndex = match.index + match[0].length;

    const index = Number(match[2]);
    if (!match[1]) {
      openOffsets.set(index, text.length);
      continue;
    }

    const offset = openOffsets.get(index);
    openOffsets.delete(index);
    const source = sourceEntities[index];
    if (offset === undefined || !source || offset === text.length) continue;
    entities.push({ ...source, offset, length: text.length - offset });
  }
  text += marked.slice(lastIndex);

  return {
    text,
    entities: entities.length ? entities.sort((a, b) => a.offset - b.offset || b.length - a.length) : undefined,
  };
}
