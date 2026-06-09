'use client';

import { useState, useCallback } from 'react';
import { Send, RefreshCw, CheckCircle, AlertCircle, FileText, Info, Plus, Trash2, Download, Wand2 } from 'lucide-react';
import Header from '@/src/components/Header';
import FileUploader from '@/src/components/FileUploader';
import OrderList from '@/src/components/OrderList';
import RuleSelector from '@/src/components/RuleSelector';
import RuleEditor from '@/src/components/RuleEditor';
import { OrderItem, Rule, SKUItem } from '@/src/types';
import { validateAllOrders } from '@/src/utils/validator';
import { defaultRules } from '@/src/utils/ruleEngine';

export default function Home() {
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showError, setShowError] = useState<string | null>(null);
  const template5Rule = defaultRules.find(r => r.id === 'rule-template5');
const [selectedRule, setSelectedRule] = useState<Rule | null>(template5Rule || defaultRules[0] || null);
  const [showRuleEditor, setShowRuleEditor] = useState(false);
  const [editingRule, setEditingRule] = useState<Rule | null>(null);
  const [rawContent, setRawContent] = useState<string>('');

  const handleFileSelect = useCallback(async (file: File) => {
    setIsLoading(true);
    setShowError(null);
    setUploadedFileName(file.name);

    try {
      const formData = new FormData();
      formData.append('file', file);
      
      if (selectedRule) {
        formData.append('ruleId', selectedRule.id);
      }

      const response = await fetch('/api/parse', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        setOrders(result.orders);
        setRawContent(result.rawContent || '');
      } else {
        setShowError(result.error || '解析失败');
      }
    } catch (error) {
      setShowError(error instanceof Error ? error.message : '上传失败');
    } finally {
      setIsLoading(false);
    }
  }, [selectedRule]);

  const handleUpdateOrder = useCallback((id: string, updates: Partial<OrderItem>) => {
    setOrders(prev => prev.map(order => {
      if (order.id === id) {
        const updated = { ...order, ...updates };
        const validated = validateAllOrders([updated]);
        return validated[0];
      }
      return order;
    }));
  }, []);

  const handleDeleteOrder = useCallback((id: string) => {
    setOrders(prev => prev.filter(order => order.id !== id));
  }, []);

  const handleAddOrder = useCallback(() => {
    const newOrder: OrderItem = {
      id: `order-${Date.now()}`,
      skuItems: [{ skuCode: '', skuName: '', quantity: 1 }],
      status: 'pending'
    };
    setOrders(prev => [...prev, newOrder]);
  }, []);

  const handleReValidate = useCallback(() => {
    setOrders(prev => validateAllOrders([...prev]));
  }, []);

  const handleExport = useCallback(() => {
    const validOrders = orders.filter(o => o.status === 'validated');
    if (validOrders.length === 0) {
      setShowError('没有有效的订单可以导出');
      return;
    }

    let csvContent = '外部编码,收货门店,收件人姓名,收件人电话,收件人地址,SKU编码,SKU名称,规格,数量,备注\n';
    
    validOrders.forEach(order => {
      order.skuItems.forEach(sku => {
        csvContent += [
          order.externalCode || '',
          order.storeName || '',
          order.recipientName || '',
          order.recipientPhone || '',
          order.recipientAddress || '',
          sku.skuCode,
          sku.skuName,
          sku.spec || '',
          sku.quantity,
          order.remark || ''
        ].map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',') + '\n';
      });
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `orders_${Date.now()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [orders]);

  const handleSubmit = useCallback(async () => {
    const validOrders = orders.filter(o => o.status === 'validated');
    
    if (validOrders.length === 0) {
      setShowError('没有有效的订单可以提交');
      return;
    }

    setIsSubmitting(true);
    setShowError(null);

    try {
      const response = await fetch('/api/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ orders: validOrders }),
      });

      const result = await response.json();

      if (result.success) {
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
      } else {
        setShowError(result.error || '提交失败');
      }
    } catch (error) {
      setShowError(error instanceof Error ? error.message : '提交失败');
    } finally {
      setIsSubmitting(false);
    }
  }, [orders]);

  const handleClear = useCallback(() => {
    setOrders([]);
    setUploadedFileName(null);
    setShowError(null);
    setRawContent('');
  }, []);

  const handleSelectRule = useCallback((rule: Rule) => {
    setSelectedRule(rule);
  }, []);

  const handleCreateRule = useCallback(() => {
    const newRule: Rule = {
      id: `rule-${Date.now()}`,
      name: '新规则',
      description: '',
      fileTypes: ['excel'],
      tableLocator: { type: 'auto', value: '' },
      fieldMappings: [],
      transformSteps: [],
      skuFieldMappings: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setEditingRule(newRule);
    setShowRuleEditor(true);
  }, []);

  const handleGenerateRule = useCallback(async () => {
    if (!rawContent) {
      setShowError('请先上传文件以分析结构');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/rules/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawContent })
      });

      const result = await response.json();
      if (result.success) {
        setEditingRule(result.data);
        setShowRuleEditor(true);
      } else {
        setShowError(result.error || '生成规则失败');
      }
    } catch (error) {
      setShowError(error instanceof Error ? error.message : '生成规则失败');
    } finally {
      setIsLoading(false);
    }
  }, [rawContent]);

  const handleSaveRule = useCallback((rule: Rule) => {
    setSelectedRule(rule);
    setShowRuleEditor(false);
    setEditingRule(null);
  }, []);

  const handleDeleteRule = useCallback(async (id: string) => {
    try {
      const response = await fetch('/api/rules', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });

      const result = await response.json();
      if (result.success) {
        if (selectedRule?.id === id) {
          setSelectedRule(null);
        }
        setShowRuleEditor(false);
        setEditingRule(null);
      }
    } catch (error) {
      console.error('删除规则失败:', error);
    }
  }, [selectedRule]);

  const handleCopyRule = useCallback((rule: Rule) => {
    setEditingRule(rule);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <main className="max-w-7xl mx-auto px-4 py-8">
        {showSuccess && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-green-500" />
            <span className="text-green-700">操作成功！</span>
          </div>
        )}

        {showError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-red-500" />
            <span className="text-red-700">{showError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
          <div className="xl:col-span-1 space-y-6">
            <RuleSelector
              selectedRule={selectedRule}
              onSelectRule={handleSelectRule}
              onCreateRule={handleCreateRule}
              onGenerateRule={handleGenerateRule}
            />

            <div className="card">
              <h2 className="text-lg font-medium text-gray-800 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary-500" />
                文件上传
              </h2>
              <FileUploader onFileSelect={handleFileSelect} isLoading={isLoading} />
              
              {uploadedFileName && (
                <div className="mt-4 p-3 bg-gray-50 rounded-lg flex items-center justify-between">
                  <span className="text-sm text-gray-600">{uploadedFileName}</span>
                  <button
                    onClick={handleClear}
                    className="text-sm text-gray-500 hover:text-red-500 transition-colors flex items-center gap-1"
                  >
                    <RefreshCw className="w-4 h-4" />
                    重新上传
                  </button>
                </div>
              )}
            </div>

            <div className="card bg-primary-50 border-primary-100">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-primary-500 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-gray-600 space-y-2">
                  <p><strong>A组（门店模式）：</strong>只需填写"收货门店"</p>
                  <p><strong>B组（收件人模式）：</strong>需填写"收件人姓名 + 电话 + 地址"</p>
                  <p><strong>必填项：</strong>SKU编码、SKU名称、发货数量</p>
                </div>
              </div>
            </div>
          </div>

          <div className="xl:col-span-3">
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-4">
                  <h2 className="text-lg font-medium text-gray-800">订单列表</h2>
                  <span className="text-sm text-gray-500">
                    共 {orders.length} 条 | 
                    <span className="text-green-600 font-medium ml-1">
                      {orders.filter(o => o.status === 'validated').length} 有效
                    </span> |
                    <span className="text-red-500 font-medium ml-1">
                      {orders.filter(o => o.status === 'error').length} 错误
                    </span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExport}
                    disabled={orders.filter(o => o.status === 'validated').length === 0}
                    className="btn-secondary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Download className="w-4 h-4" />
                    导出CSV
                  </button>
                  <button
                    onClick={handleReValidate}
                    disabled={orders.length === 0}
                    className="btn-secondary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className="w-4 h-4" />
                    重新验证
                  </button>
                  <button
                    onClick={handleAddOrder}
                    className="btn-secondary flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    添加订单
                  </button>
                  {orders.length > 0 && (
                    <button
                      onClick={handleSubmit}
                      disabled={isSubmitting || orders.filter(o => o.status === 'validated').length === 0}
                      className="btn-primary flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          提交中...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          提交订单
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
              <OrderList 
                orders={orders} 
                onUpdateOrder={handleUpdateOrder}
                onDeleteOrder={handleDeleteOrder}
              />
            </div>
          </div>
        </div>
      </main>

      {showRuleEditor && editingRule && (
        <RuleEditor
          rule={editingRule}
          onClose={() => {
            setShowRuleEditor(false);
            setEditingRule(null);
          }}
          onSave={handleSaveRule}
          onDelete={handleDeleteRule}
          onCopy={handleCopyRule}
        />
      )}
    </div>
  );
}
