// @vitest-environment jsdom
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render as rtlRender, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ShopUsageSection } from './ShopUsageSection';
import { useGetShopUsageQuery, useReconcileShopUsageMutation } from '../../services/api';

// The generated API client imports the MSAL config, which reads `window` at module load,
// so stub the hooks the page uses.
vi.mock('../../services/api', () => ({
  useGetShopUsageQuery: vi.fn(() => ({
    isLoading: false,
    isError: false,
    data: {
      usage: { periodKey: '2026-11', acceptedOrderCount: 12, lastReconciled: null },
      ordersPerMonthLimit: 500,
      orderLimit: { warningLevel: 0, limitReached: false },
      rejections: {
        windowDays: 30,
        accepted: 12,
        rejectedByRestaurant: 1,
        rate: 0.08,
        recentRejections: 0,
        flags: [],
      },
    },
  })),
  useReconcileShopUsageMutation: vi.fn(() => [vi.fn(), { isLoading: false, data: undefined, isError: false }]),
}));
vi.mock('../../auth/WriteOnly', () => ({
  WriteOnly: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function render() {
  return renderToStaticMarkup(
    <ShopUsageSection shopId="shop-uuid-123" />,
  );
}

describe('ShopUsageSection', () => {
  describe('usage card copy', () => {
    function usageData(over: { limit?: number | null; count?: number; limitReached?: boolean }) {
      const count = over.count ?? 12;
      return {
        isLoading: false,
        isError: false,
        data: {
          usage: { periodKey: '2026-11', acceptedOrderCount: count, lastReconciled: null },
          ordersPerMonthLimit: over.limit === undefined ? 500 : over.limit,
          orderLimit: { warningLevel: 0, limitReached: over.limitReached ?? false },
          rejections: { windowDays: 30, accepted: 12, rejectedByRestaurant: 1, rate: 0.08, recentRejections: 0, flags: [] },
        },
      } as never;
    }

    it('shows month label, count / limit, remaining orders and a single card', () => {
      const html = render();
      expect(html).toContain('Orders this month (November 2026)');
      expect(html).toContain('12');
      expect(html).toContain('/ 500');
      expect(html).toContain('Taking orders · 488 left before ordering pauses');
      expect(html).toContain('Not counted yet');
      expect(html).toContain('0 declines in the last 7 days · 8% decline rate (last 30 days)');
      expect(html.match(/rounded-2xl border border-line bg-white/g)).toHaveLength(1);
    });

    it('unlimited plan: no "/ limit" suffix and "no limit" status', () => {
      vi.mocked(useGetShopUsageQuery).mockReturnValueOnce(usageData({ limit: null }));
      const html = render();
      expect(html).toContain('Taking orders · no limit');
      expect(html).not.toContain('/ 500');
      expect(html).not.toMatch(/>\s*\/\s/);
      expect(html).not.toContain('left before ordering pauses');
    });

    it('shows ordering paused when the limit is reached', () => {
      vi.mocked(useGetShopUsageQuery).mockReturnValueOnce(usageData({ count: 500, limitReached: true }));
      const html = render();
      expect(html).toContain('Ordering paused: monthly limit reached');
      expect(html).not.toContain('Taking orders');
    });
  });

  describe('auto-reconcile', () => {
    afterEach(cleanup);

    // A stateful stand-in for the RTK mutation: the trigger stores the result as `data`
    // (or flags an error when `fail` is set).
    function useFakeMutation(trigger: (arg: { shopId: string }) => void, fail = false) {
      const [data, setData] = useState<unknown>(undefined);
      const [isError, setIsError] = useState(false);
      return [
        (arg: { shopId: string }) => {
          trigger(arg);
          if (fail) {
            setData(undefined);
            setIsError(true);
            return;
          }
          setIsError(false);
          setData({
            reconciledCount: 14,
            usage: { periodKey: '2026-11', acceptedOrderCount: 14, lastReconciled: '2026-11-24T00:00:00Z' },
          });
        },
        { isLoading: false, data, isError },
      ] as never;
    }

    function mountPage() {
      return rtlRender(
        <ShopUsageSection shopId="shop-uuid-123" />,
      );
    }

    it('reconciles once on mount, shows "Counted just now", and recounts on click', () => {
      const trigger = vi.fn();
      vi.mocked(useReconcileShopUsageMutation).mockImplementation(() => useFakeMutation(trigger));

      mountPage();
      expect(trigger).toHaveBeenCalledTimes(1);
      expect(trigger).toHaveBeenCalledWith({ shopId: 'shop-uuid-123' });
      expect(screen.getByText('Counted just now')).toBeTruthy();
      // Freshest usage is still displayed.
      expect(screen.getByText(/14/)).toBeTruthy();

      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Recount' }));
      });
      expect(trigger).toHaveBeenCalledTimes(2);
      expect(screen.getByText('Counted just now')).toBeTruthy();
    });

    it('reconciles only once even when effects run twice (StrictMode) with the usage already loaded', () => {
      const trigger = vi.fn();
      vi.mocked(useReconcileShopUsageMutation).mockImplementation(() => [trigger, { isLoading: false, data: undefined, isError: false }] as never);
      rtlRender(
        <StrictMode>
          <ShopUsageSection shopId="shop-uuid-123" />
        </StrictMode>,
      );
      expect(trigger).toHaveBeenCalledTimes(1);
    });

    it('shows "Recounting…" disabled while a reconcile is in flight', () => {
      vi.mocked(useReconcileShopUsageMutation).mockImplementation(
        () => [vi.fn(), { isLoading: true, data: undefined, isError: false }] as never,
      );
      mountPage();
      const btn = screen.getByRole('button', { name: 'Recounting…' }) as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
    });

    it('shows an error, not "Counted just now", when the reconcile fails', () => {
      const trigger = vi.fn();
      vi.mocked(useReconcileShopUsageMutation).mockImplementation(() => useFakeMutation(trigger, true));

      mountPage();
      expect(trigger).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Couldn't recount — showing the last known count.")).toBeTruthy();
      expect(screen.queryByText('Counted just now')).toBeNull();
      expect(screen.queryByText('Not counted yet')).toBeNull();
    });
  });
});
