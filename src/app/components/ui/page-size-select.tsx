import { ChevronDown } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';

export const PAGE_SIZES = [10, 20, 50];

export function PageSizeSelect({ value, onChange }: { value: number; onChange: (size: number) => void }) {
  return (
    <Select value={String(value)} onValueChange={(size) => onChange(Number(size))}>
      <SelectTrigger
        aria-label="每页条数"
        size="sm"
        className="group w-[108px] shrink-0 cursor-pointer gap-2 rounded-[8px] border-[#e5e6eb] bg-white px-2.5 py-0 text-sm leading-5 text-[#4e5969] shadow-none transition-colors hover:border-[#c9cdd4] hover:bg-[#f7f8fa] focus-visible:border-[#165dff] focus-visible:ring-2 focus-visible:ring-[#165dff]/20 data-[state=open]:border-[#165dff]"
        icon={<ChevronDown aria-hidden="true" className="size-4 text-[#646a73] motion-safe:transition-transform group-data-[state=open]:rotate-180" />}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        position="popper"
        side="top"
        sideOffset={4}
        align="start"
        viewportClassName="h-auto min-h-0 p-0"
        className="w-[var(--radix-select-trigger-width)] rounded-[8px] border-[#e5e6eb] bg-white p-1 shadow-[0_4px_12px_rgba(29,33,41,0.08)] data-[side=bottom]:translate-y-0 data-[side=top]:translate-y-0"
      >
        {PAGE_SIZES.map((size) => (
          <SelectItem key={size} value={String(size)} className="h-8 cursor-pointer whitespace-nowrap rounded-[6px] py-0 text-sm leading-5 text-[#4e5969] data-[state=checked]:bg-[#f2f3f5] data-[state=checked]:text-[#1d2129] data-[highlighted]:bg-[#e8f0ff] data-[highlighted]:text-[#1d2129]">
            {size} 条/页
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
