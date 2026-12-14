import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';

export function TaskText({ text, className }: { text: string; className: string }) {
  return <Tooltip delayDuration={240}>
    <TooltipTrigger asChild>
      <span tabIndex={0} className={`block truncate focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/30 ${className}`}>{text}</span>
    </TooltipTrigger>
    <TooltipContent side="top" align="start" sideOffset={8} collisionPadding={12} showArrow={false}
      className="max-h-[min(320px,calc(100vh-32px))] w-max max-w-[min(280px,calc(100vw-32px))] overflow-y-auto whitespace-pre-wrap text-wrap break-words rounded-[6px] bg-[#1d2129] px-3 py-2 text-[13px] leading-5 text-white shadow-md">
      {text}
    </TooltipContent>
  </Tooltip>;
}
