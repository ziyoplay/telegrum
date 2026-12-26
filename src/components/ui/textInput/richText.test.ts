import type { ApiInputRichMessage } from '../../../api/types';
import { ApiMessageEntityTypes } from '../../../api/types';

import { getRichMessageUsage } from '../../../global/helpers/richMessage';
import { getRichInputAsFormatted } from './richText';

const RICH = {
  blocks: [
    { type: 'heading1', text: { type: 'plain', text: 'Title' } },
    { type: 'paragraph', text: { type: 'bold', text: { type: 'plain', text: 'free' } } },
    { type: 'list', items: [{ type: 'text', text: { type: 'plain', text: 'one' } }] },
  ],
} as ApiInputRichMessage;

describe('sending rich formatting without Premium', () => {
  it('keeps all of the text and the free formatting', () => {
    expect(getRichInputAsFormatted(RICH)).toBeUndefined();

    const formatted = getRichInputAsFormatted(RICH, { isApproximate: true })!;
    expect(formatted.text).toBe('Title\nfree\n- one');
    expect(formatted.entities).toContainEqual({ type: ApiMessageEntityTypes.Bold, offset: 6, length: 4 });
  });

  it('sees files inside the text, which must not be dropped', () => {
    const caption = { text: { type: 'empty' }, credit: { type: 'empty' } };
    const withPhoto = { blocks: [...RICH.blocks, { type: 'photo', photoId: '1', caption }] };
    expect(getRichMessageUsage(withPhoto as unknown as ApiInputRichMessage).mediaCount).toBe(1);
    expect(getRichMessageUsage(RICH).mediaCount).toBe(0);
  });
});
