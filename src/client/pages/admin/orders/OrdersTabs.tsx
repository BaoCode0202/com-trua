import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { useRef, type ReactNode, type RefObject } from 'react';
import { cn } from '@client/lib/utils';
import { ORDERS_TABS, tabLabel, type BacklogCounts, type OrdersTab } from './orders-view';

interface OrdersTabsProps {
  tab: OrdersTab;
  counts: BacklogCounts;
  onTabChange: (tab: OrdersTab) => void;
  /** Nội dung tab đang mở; `fallbackRef` là khung tab để đặt focus khi một dòng biến mất. */
  renderPanel: (tab: OrdersTab, fallbackRef: RefObject<HTMLDivElement | null>) => ReactNode;
}

// Desktop: tab dạng thẻ hồ sơ như mockup (tab đang mở nền giấy nổi, đè lên gạch chân). Dưới 768px
// bốn tab không đủ một hàng nên xếp lưới 2 × 2 dạng nút, tab đang mở nền mực.
const LIST_CLASS =
  'grid grid-cols-2 gap-1.5 border-b-2 border-ink p-2 md:flex md:flex-wrap md:gap-1 md:px-3 md:pt-2.5 md:pb-0';
const TAB_CLASS = cn(
  'min-h-11 cursor-pointer rounded-lg border-2 px-2 py-1 text-[13.5px] leading-tight font-bold',
  'md:-mb-0.5 md:rounded-b-none md:border-b-0 md:px-4 md:py-0 md:text-[14.5px] md:whitespace-nowrap',
  'data-active:border-ink data-active:bg-ink data-active:text-paper-raised',
  'md:data-active:bg-paper-raised md:data-active:text-ink',
  'not-data-active:border-transparent not-data-active:bg-paper not-data-active:text-ink-muted not-data-active:hover:text-ink md:not-data-active:bg-transparent',
);

const isOrdersTab = (value: unknown): value is OrdersTab =>
  ORDERS_TABS.some((tab) => tab === value);

/** Thẻ bốn tab của trang (role tablist/tab/tabpanel, phím mũi tên đổi tab). */
export function OrdersTabs({ tab, counts, onTabChange, renderPanel }: OrdersTabsProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  return (
    <TabsPrimitive.Root
      value={tab}
      onValueChange={(value) => {
        if (isOrdersTab(value)) onTabChange(value);
      }}
      className="relative overflow-hidden rounded-3xl border-2 border-ink bg-paper-raised shadow-lg"
    >
      <TabsPrimitive.List aria-label="Xem đơn theo" className={LIST_CLASS}>
        {ORDERS_TABS.map((item) => (
          <TabsPrimitive.Tab key={item} value={item} className={TAB_CLASS}>
            {tabLabel(item, counts)}
          </TabsPrimitive.Tab>
        ))}
      </TabsPrimitive.List>
      {/* Khung tab nhận focus bằng Tab (mẫu ARIA): viền focus vẽ vào trong để thẻ bo góc không cắt. */}
      <TabsPrimitive.Panel
        key={tab}
        value={tab}
        className="rounded-b-3xl focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring"
      >
        <div ref={panelRef} tabIndex={-1} className="outline-none">
          {renderPanel(tab, panelRef)}
        </div>
      </TabsPrimitive.Panel>
    </TabsPrimitive.Root>
  );
}
