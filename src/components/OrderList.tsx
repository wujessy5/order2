import { useState } from 'react';
import { Package, Store, User, Phone, MapPin, AlertCircle, CheckCircle, ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { OrderItem } from '@/src/types';

interface OrderListProps {
  orders: OrderItem[];
  onUpdateOrder: (id: string, updates: Partial<OrderItem>) => void;
  onDeleteOrder?: (id: string) => void;
}

export default function OrderList({ orders, onUpdateOrder, onDeleteOrder }: OrderListProps) {
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedOrder(expandedOrder === id ? null : id);
  };

  if (orders.length === 0) {
    return (
      <div className="text-center py-12">
        <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-500">暂无订单数据</p>
      </div>
    );
  }

  const validCount = orders.filter(o => o.status === 'validated').length;
  const errorCount = orders.filter(o => o.status === 'error').length;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-medium text-gray-800">
          解析结果 ({orders.length} 条)
        </h3>
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1 text-green-600">
            <CheckCircle className="w-4 h-4" />
            {validCount} 有效
          </span>
          <span className="flex items-center gap-1 text-red-500">
            <AlertCircle className="w-4 h-4" />
            {errorCount} 错误
          </span>
        </div>
      </div>

      <div className="space-y-4">
        {orders.map((order) => (
          <div
            key={order.id}
            className={`card ${order.status === 'error' ? 'border-red-100 bg-red-50/30' : ''}`}
          >
            <div className="flex items-center justify-between">
              <div
                className="flex items-center gap-3 cursor-pointer flex-1"
                onClick={() => toggleExpand(order.id)}
              >
                {order.status === 'validated' ? (
                  <CheckCircle className="w-5 h-5 text-green-500" />
                ) : order.status === 'error' ? (
                  <AlertCircle className="w-5 h-5 text-red-500" />
                ) : (
                  <Package className="w-5 h-5 text-gray-400" />
                )}
                <div>
                  <div className="font-medium text-gray-800">
                    {order.externalCode || `订单 ${order.id.split('-')[1]}`}
                  </div>
                  <div className="text-sm text-gray-500">
                    {order.storeName || order.recipientName} | {order.skuItems.length} 个SKU
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {onDeleteOrder && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteOrder(order.id);
                    }}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    title="删除订单"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                {expandedOrder === order.id ? (
                  <ChevronUp className="w-5 h-5 text-gray-400 cursor-pointer" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400 cursor-pointer" />
                )}
              </div>
            </div>

            {expandedOrder === order.id && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                {order.status === 'error' && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-lg">
                    <p className="text-sm text-red-600">{order.error}</p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                  {order.externalCode && (
                    <div className="flex items-center gap-2 text-sm">
                      <Package className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-600">外部编码: {order.externalCode}</span>
                    </div>
                  )}
                  {order.storeName && (
                    <div className="flex items-center gap-2 text-sm">
                      <Store className="w-4 h-4 text-primary-500" />
                      <span className="text-gray-600">{order.storeName}</span>
                    </div>
                  )}
                  {order.recipientName && (
                    <div className="flex items-center gap-2 text-sm">
                      <User className="w-4 h-4 text-primary-500" />
                      <span className="text-gray-600">{order.recipientName}</span>
                    </div>
                  )}
                  {order.recipientPhone && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="w-4 h-4 text-primary-500" />
                      <span className="text-gray-600">{order.recipientPhone}</span>
                    </div>
                  )}
                  {order.recipientAddress && (
                    <div className="flex items-start gap-2 text-sm">
                      <MapPin className="w-4 h-4 text-primary-500 mt-0.5" />
                      <span className="text-gray-600">{order.recipientAddress}</span>
                    </div>
                  )}
                  {order.remark && (
                    <div className="text-sm text-gray-600">备注: {order.remark}</div>
                  )}
                </div>

                <div className="bg-gray-50 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-700 mb-3">SKU物品列表</h4>
                  <table className="table">
                    <thead>
                      <tr>
                        <th className="text-xs">SKU编码</th>
                        <th className="text-xs">物品名称</th>
                        <th className="text-xs">规格</th>
                        <th className="text-xs">数量</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.skuItems.map((item, index) => (
                        <tr key={index}>
                          <td className="text-sm">
                            <input
                              type="text"
                              value={item.skuCode}
                              onChange={(e) => {
                                const newItems = [...order.skuItems];
                                newItems[index] = { ...item, skuCode: e.target.value };
                                onUpdateOrder(order.id, { skuItems: newItems });
                              }}
                              className="input-field text-sm"
                            />
                          </td>
                          <td className="text-sm">
                            <input
                              type="text"
                              value={item.skuName}
                              onChange={(e) => {
                                const newItems = [...order.skuItems];
                                newItems[index] = { ...item, skuName: e.target.value };
                                onUpdateOrder(order.id, { skuItems: newItems });
                              }}
                              className="input-field text-sm"
                            />
                          </td>
                          <td className="text-sm">
                            <input
                              type="text"
                              value={item.spec || ''}
                              onChange={(e) => {
                                const newItems = [...order.skuItems];
                                newItems[index] = { ...item, spec: e.target.value };
                                onUpdateOrder(order.id, { skuItems: newItems });
                              }}
                              className="input-field text-sm"
                            />
                          </td>
                          <td className="text-sm">
                            <input
                              type="number"
                              value={item.quantity}
                              onChange={(e) => {
                                const newItems = [...order.skuItems];
                                newItems[index] = { ...item, quantity: Number(e.target.value) };
                                onUpdateOrder(order.id, { skuItems: newItems });
                              }}
                              className="input-field text-sm w-20"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">收货门店</label>
                      <input
                        type="text"
                        value={order.storeName || ''}
                        onChange={(e) => onUpdateOrder(order.id, { storeName: e.target.value })}
                        className="input-field text-sm"
                        placeholder="A组：门店模式"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">收件人姓名</label>
                      <input
                        type="text"
                        value={order.recipientName || ''}
                        onChange={(e) => onUpdateOrder(order.id, { recipientName: e.target.value })}
                        className="input-field text-sm"
                        placeholder="B组：收件人模式"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">收件人电话</label>
                      <input
                        type="text"
                        value={order.recipientPhone || ''}
                        onChange={(e) => onUpdateOrder(order.id, { recipientPhone: e.target.value })}
                        className="input-field text-sm"
                        placeholder="B组必填"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">收件人地址</label>
                      <input
                        type="text"
                        value={order.recipientAddress || ''}
                        onChange={(e) => onUpdateOrder(order.id, { recipientAddress: e.target.value })}
                        className="input-field text-sm"
                        placeholder="B组必填"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">外部编码</label>
                    <input
                      type="text"
                      value={order.externalCode || ''}
                      onChange={(e) => onUpdateOrder(order.id, { externalCode: e.target.value })}
                      className="input-field text-sm"
                      placeholder="用于去重和聚合"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">备注</label>
                    <textarea
                      value={order.remark || ''}
                      onChange={(e) => onUpdateOrder(order.id, { remark: e.target.value })}
                      className="input-field text-sm"
                      rows={2}
                      placeholder="附加说明"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
