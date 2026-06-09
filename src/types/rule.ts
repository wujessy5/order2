export interface FieldMapping {
  fieldName: string;
  displayName: string;
  required: boolean;
  sourceType: 'direct' | 'expression' | 'regex' | 'composite';
  source: string;
  defaultValue?: string;
  description?: string;
}

export interface TransformStep {
  type: 'filter' | 'map' | 'reduce' | 'join' | 'split' | 'transpose' | 'merge' | 'extract' | 'cardSplit' | 'trim' | 'removeEmpty';
  config: Record<string, any>;
  description?: string;
}

export interface TableLocator {
  type: 'auto' | 'byKeyword' | 'byPosition' | 'byRegex';
  value: string | number;
}

export interface Rule {
  id: string;
  name: string;
  description: string;
  fileTypes: Array<'excel' | 'word' | 'pdf'>;
  tableLocator: TableLocator;
  fieldMappings: FieldMapping[];
  transformSteps: TransformStep[];
  skuFieldMappings: FieldMapping[];
  aggregationKey?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
  aiGenerated?: boolean;
  aiConfidence?: number;
}

export interface RulePreviewResult {
  success: boolean;
  orders: any[];
  rawTableData: any[][];
  errors: string[];
  warnings: string[];
}

export interface RuleCreateRequest {
  name: string;
  description?: string;
  fileTypes: Array<'excel' | 'word' | 'pdf'>;
  tableLocator?: TableLocator;
  fieldMappings?: FieldMapping[];
  transformSteps?: TransformStep[];
  skuFieldMappings?: FieldMapping[];
  aggregationKey?: string;
}

export interface RuleUpdateRequest {
  name?: string;
  description?: string;
  fileTypes?: Array<'excel' | 'word' | 'pdf'>;
  tableLocator?: TableLocator;
  fieldMappings?: FieldMapping[];
  transformSteps?: TransformStep[];
  skuFieldMappings?: FieldMapping[];
  aggregationKey?: string;
}
