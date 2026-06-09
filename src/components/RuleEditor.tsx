import { useState, useEffect } from 'react';
import { X, Save, Trash2, Copy, AlertCircle } from 'lucide-react';
import { Rule, FieldMapping, TransformStep, TableLocator } from '@/src/types';

interface RuleEditorProps {
  rule: Rule;
  onClose: () => void;
  onSave: (rule: Rule) => void;
  onDelete: (id: string) => void;
  onCopy: (rule: Rule) => void;
}

export default function RuleEditor({ rule, onClose, onSave, onDelete, onCopy }: RuleEditorProps) {
  const [formData, setFormData] = useState<Rule>(rule);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    setFormData(rule);
  }, [rule]);

  const handleFieldChange = (field: keyof Rule, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const addFieldMapping = () => {
    const newMapping: FieldMapping = {
      fieldName: '',
      displayName: '',
      required: false,
      sourceType: 'direct',
      source: '',
      description: ''
    };
    setFormData(prev => ({ ...prev, fieldMappings: [...prev.fieldMappings, newMapping] }));
  };

  const updateFieldMapping = (index: number, updates: Partial<FieldMapping>) => {
    setFormData(prev => ({
      ...prev,
      fieldMappings: prev.fieldMappings.map((m, i) => i === index ? { ...m, ...updates } : m)
    }));
  };

  const removeFieldMapping = (index: number) => {
    setFormData(prev => ({
      ...prev,
      fieldMappings: prev.fieldMappings.filter((_, i) => i !== index)
    }));
  };

  const addSKUMapping = () => {
    const newMapping: FieldMapping = {
      fieldName: '',
      displayName: '',
      required: false,
      sourceType: 'direct',
      source: '',
      description: ''
    };
    setFormData(prev => ({ ...prev, skuFieldMappings: [...prev.skuFieldMappings, newMapping] }));
  };

  const updateSKUMapping = (index: number, updates: Partial<FieldMapping>) => {
    setFormData(prev => ({
      ...prev,
      skuFieldMappings: prev.skuFieldMappings.map((m, i) => i === index ? { ...m, ...updates } : m)
    }));
  };

  const removeSKUMapping = (index: number) => {
    setFormData(prev => ({
      ...prev,
      skuFieldMappings: prev.skuFieldMappings.filter((_, i) => i !== index)
    }));
  };

  const addTransformStep = () => {
    const newStep: TransformStep = {
      type: 'trim',
      config: {},
      description: ''
    };
    setFormData(prev => ({ ...prev, transformSteps: [...prev.transformSteps, newStep] }));
  };

  const updateTransformStep = (index: number, updates: Partial<TransformStep>) => {
    setFormData(prev => ({
      ...prev,
      transformSteps: prev.transformSteps.map((s, i) => i === index ? { ...s, ...updates } : s)
    }));
  };

  const removeTransformStep = (index: number) => {
    setFormData(prev => ({
      ...prev,
      transformSteps: prev.transformSteps.filter((_, i) => i !== index)
    }));
  };

  const handleTableLocatorChange = (updates: Partial<TableLocator>) => {
    setFormData(prev => ({
      ...prev,
      tableLocator: { ...prev.tableLocator, ...updates }
    }));
  };

  const handleSave = async () => {
    const validationErrors: string[] = [];
    
    if (!formData.name.trim()) {
      validationErrors.push('规则名称不能为空');
    }
    
    if (formData.fieldMappings.length === 0) {
      validationErrors.push('至少需要配置一个字段映射');
    }
    
    if (formData.skuFieldMappings.length === 0) {
      validationErrors.push('至少需要配置一个SKU字段映射');
    }
    
    const requiredSkuFields = ['skuCode', 'skuName', 'quantity'];
    const mappedSkuFields = formData.skuFieldMappings.map(m => m.fieldName);
    for (const field of requiredSkuFields) {
      if (!mappedSkuFields.includes(field)) {
        validationErrors.push(`SKU字段映射缺少必填字段: ${field}`);
      }
    }

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    try {
      const response = await fetch('/api/rules', {
        method: formData.id.startsWith('rule-') ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      const result = await response.json();
      if (result.success) {
        onSave(result.data);
      } else {
        setErrors(result.errors || ['保存失败']);
      }
    } catch (error) {
      setErrors(['保存失败']);
    }
  };

  const handleDelete = () => {
    if (confirm(`确定要删除规则 "${formData.name}" 吗？`)) {
      onDelete(formData.id);
    }
  };

  const handleCopy = () => {
    const copyRule = {
      ...formData,
      id: `rule-${Date.now()}`,
      name: `${formData.name} (副本)`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      aiGenerated: false
    };
    onCopy(copyRule);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] overflow-auto">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-800">编辑规则</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="p-2 text-gray-500 hover:text-primary-500 hover:bg-primary-50 rounded-lg transition-colors"
              title="复制规则"
            >
              <Copy className="w-5 h-5" />
            </button>
            {!rule.aiGenerated && (
              <button
                onClick={handleDelete}
                className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                title="删除规则"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {errors.length > 0 && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2 text-red-600 mb-2">
                <AlertCircle className="w-5 h-5" />
                <span className="font-medium">验证错误</span>
              </div>
              <ul className="text-sm text-red-500 space-y-1">
                {errors.map((error, index) => (
                  <li key={index}>- {error}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">规则名称 *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => handleFieldChange('name', e.target.value)}
              className="input-field"
              placeholder="输入规则名称"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">规则描述</label>
            <textarea
              value={formData.description}
              onChange={(e) => handleFieldChange('description', e.target.value)}
              className="input-field"
              rows={2}
              placeholder="输入规则描述"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">支持的文件类型</label>
            <div className="flex gap-3">
              {(['excel', 'word', 'pdf'] as const).map((type) => (
                <label key={type} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.fileTypes.includes(type)}
                    onChange={(e) => {
                      const types = formData.fileTypes.includes(type)
                        ? formData.fileTypes.filter(t => t !== type)
                        : [...formData.fileTypes, type];
                      handleFieldChange('fileTypes', types);
                    }}
                    className="w-4 h-4 text-primary-500 rounded"
                  />
                  <span className="text-sm text-gray-700">
                    {type === 'excel' ? 'Excel' : type === 'word' ? 'Word' : 'PDF'}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">表格定位方式</label>
            <div className="grid grid-cols-2 gap-4">
              <select
                value={formData.tableLocator.type}
                onChange={(e) => handleTableLocatorChange({ type: e.target.value as TableLocator['type'] })}
                className="input-field"
              >
                <option value="auto">自动识别（卡片式结构）</option>
                <option value="byKeyword">按关键字</option>
                <option value="byPosition">按位置</option>
                <option value="byRegex">按正则表达式</option>
              </select>
              <input
                type="text"
                value={String(formData.tableLocator.value)}
                onChange={(e) => handleTableLocatorChange({ value: formData.tableLocator.type === 'byPosition' ? Number(e.target.value) : e.target.value })}
                className="input-field"
                placeholder={formData.tableLocator.type === 'byPosition' ? '行号' : '关键字/正则'}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">字段映射</label>
              <button
                onClick={addFieldMapping}
                className="text-sm text-primary-500 hover:text-primary-600"
              >
                + 添加字段
              </button>
            </div>
            <div className="space-y-3">
              {formData.fieldMappings.map((mapping, index) => (
                <div key={index} className="p-3 border border-gray-200 rounded-lg">
                  <div className="grid grid-cols-3 gap-3 mb-2">
                    <select
                      value={mapping.fieldName}
                      onChange={(e) => updateFieldMapping(index, { fieldName: e.target.value })}
                      className="input-field text-sm"
                    >
                      <option value="">选择字段</option>
                      <option value="externalCode">外部编码</option>
                      <option value="storeName">收货门店</option>
                      <option value="recipientName">收件人姓名</option>
                      <option value="recipientPhone">收件人电话</option>
                      <option value="recipientAddress">收件人地址</option>
                      <option value="remark">备注</option>
                    </select>
                    <input
                      type="text"
                      value={mapping.displayName}
                      onChange={(e) => updateFieldMapping(index, { displayName: e.target.value })}
                      className="input-field text-sm"
                      placeholder="显示名称"
                    />
                    <select
                      value={mapping.sourceType}
                      onChange={(e) => updateFieldMapping(index, { sourceType: e.target.value as FieldMapping['sourceType'] })}
                      className="input-field text-sm"
                    >
                      <option value="direct">直接映射</option>
                      <option value="regex">正则提取</option>
                      <option value="expression">表达式</option>
                      <option value="composite">组合字段</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    value={mapping.source}
                    onChange={(e) => updateFieldMapping(index, { source: e.target.value })}
                    className="input-field text-sm mb-2"
                    placeholder={mapping.sourceType === 'regex' ? '正则表达式，如：(订单号)[:：]?\\s*(\\S+)' : '字段名或列索引'}
                  />
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mapping.required}
                        onChange={(e) => updateFieldMapping(index, { required: e.target.checked })}
                        className="w-4 h-4 text-primary-500 rounded"
                      />
                      <span className="text-sm text-gray-600">必填</span>
                    </label>
                    <button
                      onClick={() => removeFieldMapping(index)}
                      className="text-sm text-red-500 hover:text-red-600"
                    >
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">SKU字段映射</label>
              <button
                onClick={addSKUMapping}
                className="text-sm text-primary-500 hover:text-primary-600"
              >
                + 添加字段
              </button>
            </div>
            <div className="space-y-3">
              {formData.skuFieldMappings.map((mapping, index) => (
                <div key={index} className="p-3 border border-gray-200 rounded-lg">
                  <div className="grid grid-cols-3 gap-3 mb-2">
                    <select
                      value={mapping.fieldName}
                      onChange={(e) => updateSKUMapping(index, { fieldName: e.target.value })}
                      className="input-field text-sm"
                    >
                      <option value="">选择字段</option>
                      <option value="skuCode">SKU编码 *</option>
                      <option value="skuName">SKU名称 *</option>
                      <option value="quantity">数量 *</option>
                      <option value="spec">规格型号</option>
                    </select>
                    <input
                      type="text"
                      value={mapping.displayName}
                      onChange={(e) => updateSKUMapping(index, { displayName: e.target.value })}
                      className="input-field text-sm"
                      placeholder="显示名称"
                    />
                    <select
                      value={mapping.sourceType}
                      onChange={(e) => updateSKUMapping(index, { sourceType: e.target.value as FieldMapping['sourceType'] })}
                      className="input-field text-sm"
                    >
                      <option value="direct">直接映射</option>
                      <option value="regex">正则提取</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    value={mapping.source}
                    onChange={(e) => updateSKUMapping(index, { source: e.target.value })}
                    className="input-field text-sm mb-2"
                    placeholder="列名或列索引"
                  />
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mapping.required}
                        onChange={(e) => updateSKUMapping(index, { required: e.target.checked })}
                        className="w-4 h-4 text-primary-500 rounded"
                      />
                      <span className="text-sm text-gray-600">必填</span>
                    </label>
                    <button
                      onClick={() => removeSKUMapping(index)}
                      className="text-sm text-red-500 hover:text-red-600"
                    >
                      删除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">数据转换步骤</label>
              <button
                onClick={addTransformStep}
                className="text-sm text-primary-500 hover:text-primary-600"
              >
                + 添加步骤
              </button>
            </div>
            <div className="space-y-3">
              {formData.transformSteps.map((step, index) => (
                <div key={index} className="p-3 border border-gray-200 rounded-lg">
                  <div className="flex items-center gap-3 mb-2">
                    <select
                      value={step.type}
                      onChange={(e) => updateTransformStep(index, { type: e.target.value as TransformStep['type'] })}
                      className="input-field text-sm flex-1"
                    >
                      <option value="trim">去除空格</option>
                      <option value="removeEmpty">移除空行</option>
                      <option value="filter">条件过滤</option>
                      <option value="transpose">矩阵转置</option>
                      <option value="merge">合并列</option>
                      <option value="split">拆分列</option>
                      <option value="extract">提取行</option>
                    </select>
                    <button
                      onClick={() => removeTransformStep(index)}
                      className="text-sm text-red-500 hover:text-red-600"
                    >
                      删除
                    </button>
                  </div>
                  <input
                    type="text"
                    value={step.description}
                    onChange={(e) => updateTransformStep(index, { description: e.target.value })}
                    className="input-field text-sm"
                    placeholder="步骤描述"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button onClick={onClose} className="btn-secondary">取消</button>
            <button onClick={handleSave} className="btn-primary flex items-center gap-2">
              <Save className="w-4 h-4" />
              保存规则
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
