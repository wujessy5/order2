export interface SKUItem {
  skuCode: string;
  skuName: string;
  quantity: number;
  spec?: string;
  batchNo?: string;
  productionDate?: string;
  auxiliaryUnit?: string;
  auxiliaryQuantity?: number;
  lineNumber?: number;
}

export interface OrderItem {
  id: string;
  externalCode?: string;
  storeName?: string;
  recipientName?: string;
  recipientPhone?: string;
  recipientAddress?: string;
  skuItems: SKUItem[];
  remark?: string;
  status: 'pending' | 'validated' | 'error';
  error?: string;
}

export interface ParsedData {
  orders: OrderItem[];
  rawContent: string;
}

export interface LLMResponse {
  success: boolean;
  orders: OrderItem[];
  error?: string;
}

export type FileType = 'excel' | 'word' | 'pdf';

export interface ParsingResult {
  success: boolean;
  content: string;
  error?: string;
}

export * from './rule';

