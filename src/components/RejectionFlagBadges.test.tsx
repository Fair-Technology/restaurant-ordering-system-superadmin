import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { RejectionFlagBadges } from './RejectionFlagBadges';

describe('RejectionFlagBadges', () => {
  it('uses the plural wording with the real count', () => {
    const html = renderToStaticMarkup(<RejectionFlagBadges flags={['spike_near_limit']} recentRejections={3} />);
    expect(html).toContain('3 declines in 7 days while close to the limit');
  });

  it('uses the singular wording for one decline', () => {
    const html = renderToStaticMarkup(<RejectionFlagBadges flags={['spike_near_limit']} recentRejections={1} />);
    expect(html).toContain('1 decline in 7 days while close to the limit');
    expect(html).not.toContain('1 declines');
  });

  it('keeps the high_rate label static regardless of the count', () => {
    const html = renderToStaticMarkup(<RejectionFlagBadges flags={['high_rate']} recentRejections={5} />);
    expect(html).toContain('High decline rate');
    expect(html).not.toContain('in 7 days');
  });

  it('shows a dash when there are no flags', () => {
    expect(renderToStaticMarkup(<RejectionFlagBadges flags={[]} recentRejections={0} />)).toContain('—');
  });
});
