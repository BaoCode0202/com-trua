import { Tabs as TabsPrimitive } from '@base-ui/react/tabs';
import { cn } from '@client/lib/utils';

// Tab dạng viên thuốc như thanh điều hướng của header: tab đang chọn nền mực, chữ giấy.

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root className={cn('flex flex-col gap-4', className)} {...props} />;
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      className={cn(
        'inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-full border-2 border-ink bg-paper-raised p-1 shadow-sm',
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      className={cn(
        'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-[18px] text-[15px] font-bold whitespace-nowrap text-ink transition-transform duration-100 hover:bg-paper-deep active:scale-95 data-disabled:cursor-not-allowed data-disabled:text-ink-faint data-active:bg-ink data-active:text-paper-raised',
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel className={cn('flex-1', className)} {...props} />;
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
