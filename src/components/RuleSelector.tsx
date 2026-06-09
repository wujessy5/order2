import { useState, useEffect } from 'react';
import { Settings, Plus, RefreshCw } from 'lucide-react';
import { Rule } from '@/src/types';

interface RuleSelectorProps {
  selectedRule: Rule | null;
  onSelectRule: (rule: Rule) => void;
  onCreateRule: () => void;
  onGenerateRule: () => void;
}

export default function RuleSelector({ selectedRule, onSelectRule, onCreateRule, onGenerateRule }: RuleSelectorProps) {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadRules();
  }, []);

  async function loadRules() {
    setLoading(true);
    try {
      const response = await fetch('/api/rules');
      const result = await response.json();
      if (result.success) {
        setRules(result.data);
      }
    } catch (error) {
      console.error('加载规则失败:', error);
    } finally {
      setLoading(false);
    }
  }

  const handleRefresh = () => {
    loadRules();
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-medium text-gray-800 flex items-center gap-2">
          <Settings className="w-5 h-5 text-primary-500" />
          解析规则
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={onGenerateRule}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            AI生成
          </button>
          <button
            onClick={onCreateRule}
            className="btn-primary flex items-center gap-2 text-sm"
          >
            <Plus className="w-4 h-4" />
            新建规则
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-4">
          <RefreshCw className="w-5 h-5 text-primary-500 animate-spin mx-auto mb-2" />
          <p className="text-sm text-gray-500">加载中...</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rules.map((rule) => (
            <button
              key={rule.id}
              onClick={() => onSelectRule(rule)}
              className={`w-full text-left p-3 rounded-lg border transition-all duration-200 ${
                selectedRule?.id === rule.id
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-gray-800">{rule.name}</div>
                  <div className="text-xs text-gray-500 mt-1">{rule.description}</div>
                </div>
                {rule.aiGenerated && (
                  <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">
                    AI生成
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-2">
                {rule.fileTypes.map((type) => (
                  <span
                    key={type}
                    className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded"
                  >
                    {type === 'excel' ? 'Excel' : type === 'word' ? 'Word' : 'PDF'}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
