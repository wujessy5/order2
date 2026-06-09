import { Truck, Package } from 'lucide-react';

export default function Header() {
  return (
    <header className="bg-white border-b border-gray-100 sticky top-0 z-10">
      <div className="max-w-6xl mx-auto px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary-500 rounded-lg flex items-center justify-center">
            <Truck className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-800">智能出库单导入系统</h1>
            <p className="text-sm text-gray-500">支持 Excel / Word / PDF 批量下单</p>
          </div>
        </div>
      </div>
    </header>
  );
}
