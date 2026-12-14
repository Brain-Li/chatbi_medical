import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { PAGE_SIZES, PageSizeSelect } from '../components/ui/page-size-select';

export { PAGE_SIZES } from '../components/ui/page-size-select';

const pageButton = 'inline-flex h-8 shrink-0 items-center justify-center rounded-[8px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/20 disabled:opacity-40';
const inactivePage = 'border-[#f2f3f5] enabled:hover:bg-[#f2f3f5]';

type KnowledgeListPaginationProps = {
  label: string;
  count: number;
  pageSize: number;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  showJump?: boolean;
  nativePageSize?: boolean;
};

export function KnowledgeListPagination({ label, count, pageSize, page, totalPages, onPageChange, onPageSizeChange, showJump, nativePageSize }: KnowledgeListPaginationProps) {
  const [jump, setJump] = useState('');
  const firstMiddlePage = Math.max(2, Math.min(page - 1, totalPages - 3));
  const pageNumbers = totalPages <= 7
    ? Array.from({ length: totalPages }, (_, index) => index + 1)
    : [1, firstMiddlePage, firstMiddlePage + 1, firstMiddlePage + 2, totalPages];
  const changePageSize = (size: number) => { onPageSizeChange(size); setJump(''); };

  return (
    <nav aria-label={label} className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#e5e6eb] bg-[#f7f8fa] px-3 py-3 text-[14px] leading-5 text-[#4e5969] sm:px-4">
      <div className="flex items-center gap-4">
        <span aria-live="polite" className="whitespace-nowrap tabular-nums text-[#1d2129]">共 {count} 条</span>
        {nativePageSize ? <div className="relative">
          <select aria-label="每页条数" value={pageSize} onChange={(event) => changePageSize(Number(event.target.value))} className="h-8 cursor-pointer appearance-none rounded-[8px] border border-[#e5e6eb] bg-transparent pr-8 pl-2 hover:bg-[#f2f3f5] focus-visible:border-[#165dff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#165dff]/20">
            {PAGE_SIZES.map((size) => <option key={size} value={size}>{size} 条/页</option>)}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2" />
        </div> : <PageSizeSelect value={pageSize} onChange={changePageSize} />}
      </div>
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1 sm:gap-2">
        <button type="button" aria-label="上一页" title="上一页" disabled={page === 1} onClick={() => onPageChange(page - 1)} className={`${pageButton} ${inactivePage} w-8`}><ChevronLeft aria-hidden="true" className="size-5" /></button>
        {pageNumbers.map((pageNumber, index) => (
          <div key={pageNumber} className="flex items-center gap-1 sm:gap-2">
            {index > 0 && pageNumber - pageNumbers[index - 1] > 1 && <span aria-hidden="true" className="w-5 text-center sm:w-8">…</span>}
            <button type="button" aria-label={`第 ${pageNumber} 页`} aria-current={pageNumber === page ? 'page' : undefined} onClick={() => onPageChange(pageNumber)} className={`${pageButton} min-w-8 px-2 tabular-nums ${pageNumber === page ? 'border-[#1d2129] bg-[#1d2129] font-medium text-white' : inactivePage}`}>{pageNumber}</button>
          </div>
        ))}
        <button type="button" aria-label="下一页" title="下一页" disabled={page === totalPages} onClick={() => onPageChange(page + 1)} className={`${pageButton} ${inactivePage} w-8`}><ChevronRight aria-hidden="true" className="size-5" /></button>
        {showJump && <form className="ml-1" onSubmit={(event) => { event.preventDefault(); if (jump) { onPageChange(Math.max(1, Math.min(totalPages, Number(jump)))); setJump(''); } }}>
          <label className="flex items-center gap-1.5 whitespace-nowrap">跳至<input aria-label="跳至页码" inputMode="numeric" maxLength={8} value={jump} onChange={(event) => setJump(event.target.value.replace(/\D/g, ''))} className="h-8 w-11 rounded-[8px] border border-[#e5e6eb] bg-transparent px-1 text-center focus-visible:outline-2 focus-visible:outline-[#4e5969]" />页</label>
        </form>}
      </div>
    </nav>
  );
}
