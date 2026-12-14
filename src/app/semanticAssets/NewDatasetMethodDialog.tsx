import { useState } from 'react';
import { Database, FileSpreadsheet, Table2 } from 'lucide-react';
import { createUuid } from '../utils/createUuid';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../components/ui/dialog';
import type { Dataset } from './catalog';

const methods = [
  { id: 'quick', title: '快速创建', description: '选择数据表，自动读取字段并生成语义配置。', icon: Database },
  { id: 'manual', title: '手工添加', description: '选择数据表，手动配置字段语义、分类和聚合。', icon: Table2 },
  { id: 'file', title: '通过文件创建', description: '上传 CSV，自动识别表头与字段类型。', icon: FileSpreadsheet },
] as const;

export function NewDatasetMethodDialog({ onClose, onChoose }: { onClose: () => void; onChoose: (method: typeof methods[number]['id']) => void }) {
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border-[#e5e6eb] bg-white p-6 text-[#1d2129] sm:max-w-[700px]">
      <div className="pr-8">
        <DialogTitle className="text-xl leading-7">新建数据集</DialogTitle>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {methods.map(({ id, title, description, icon: Icon }, index) => <button key={id} type="button" onClick={() => onChoose(id)} className="group flex min-h-[156px] flex-col items-stretch rounded-xl border border-[#e5e6eb] bg-white p-4 text-left transition-colors hover:border-[#b8c8e8] hover:bg-[#fafcff] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#165dff]">
          <span className="flex items-center gap-3">
            <span className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${index === 0 ? 'bg-[#eef4ff] text-[#315efb]' : index === 1 ? 'bg-[#f2f3f5] text-[#4e5969]' : 'bg-[#f3efff] text-[#7355c7]'}`}><Icon aria-hidden="true" className="size-5" /></span>
            <span className="text-[15px] font-semibold leading-5 text-[#1d2129]">{title}</span>
          </span>
          <span className="mt-4 block text-sm leading-[22px] text-[#86909c]">{description}</span>
        </button>)}
      </div>
    </DialogContent>
  </Dialog>;
}


export function QuickDatasetSourceDialog({ connections, datasets, onClose, onCreate }: { connections: string[]; datasets: Dataset[]; onClose: () => void; onCreate: (dataset: Dataset) => void }) {
  const [connection, setConnection] = useState(connections[0] ?? '');
  const [schema, setSchema] = useState('public');
  const [selected, setSelected] = useState(datasets[0]?.id ?? '');
  const source = datasets.find(({ id }) => id === selected);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border-[#e5e6eb] bg-white p-6 text-[#1d2129] sm:max-w-[900px]">
      <div className="pr-8"><DialogTitle className="text-xl">新建数据集 · 快速创建</DialogTitle><DialogDescription className="mt-1 text-sm text-[#86909c]">选择数据库、Schema 和数据表，扫描字段后配置语义。</DialogDescription></div>
      <section className="mt-2 rounded-2xl bg-[#f7f8fa] p-5"><h3 className="font-semibold">来源配置</h3><p className="mt-1 text-sm text-[#86909c]">选择数据库与库/Schema，勾选要导入的数据表。</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-medium text-[#4e5969]">数据库连接<select value={connection} onChange={(event) => setConnection(event.target.value)} className="h-10 rounded-lg border border-[#e5e6eb] bg-white px-3">{connections.map((name) => <option key={name}>{name}</option>)}</select></label><label className="grid gap-1.5 text-sm font-medium text-[#4e5969]">库 / Schema<input value={schema} onChange={(event) => setSchema(event.target.value)} placeholder="例如 public" className="h-10 rounded-lg border border-[#e5e6eb] bg-white px-3" /></label></div>
      </section>
      <section className="rounded-2xl border border-[#f0f1f3] p-4"><h3 className="font-semibold">选择数据表 <span className="ml-1 text-sm font-normal text-[#86909c]">单选，点击一行即选中</span></h3><div className="mt-3 max-h-64 overflow-auto rounded-lg border border-[#e5e6eb]"><table className="w-full text-left text-sm"><thead className="bg-[#f7f8fa] text-[#86909c]"><tr><th className="w-12 p-3"></th><th className="p-3">数据表</th><th className="p-3">类型</th></tr></thead><tbody>{datasets.map((dataset) => <tr key={dataset.id} onClick={() => setSelected(dataset.id)} className="cursor-pointer border-t border-[#f0f1f3] hover:bg-[#fafbfc]"><td className="p-3"><input type="radio" checked={selected === dataset.id} onChange={() => setSelected(dataset.id)} aria-label={`选择${dataset.source || dataset.name}`} /></td><td className="p-3 font-mono">{dataset.source || dataset.name}</td><td className="p-3 text-[#86909c]">BASE TABLE</td></tr>)}</tbody></table>{!datasets.length && <p className="p-6 text-center text-sm text-[#86909c]">暂无可导入的数据表</p>}</div></section>
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="h-9 rounded-lg border border-[#e5e6eb] px-4 text-sm">取消</button><button type="button" disabled={!source || !schema.trim()} onClick={() => source && onCreate({ ...source, id: createUuid(), name: '', key: '', connection, schema, source: source.source || source.name, updatedAt: '' })} className="h-9 rounded-lg bg-[#1d2129] px-5 text-sm text-white disabled:opacity-40">扫描表</button></div>
    </DialogContent>
  </Dialog>;
}
