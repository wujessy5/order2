import { Rule, FieldMapping, TransformStep, RulePreviewResult, OrderItem, SKUItem } from '@/src/types';
import { SheetData } from './fileParser';

export function executeRule(rawData: string[][], rule: Rule, sheetName?: string): RulePreviewResult {
  const result: RulePreviewResult = {
    success: true,
    orders: [],
    rawTableData: [...rawData],
    errors: [],
    warnings: []
  };

  try {
    let processedData = [...rawData];
    
    for (const step of rule.transformSteps) {
      processedData = executeTransform(processedData, step);
    }

    if (rule.id === 'rule-template4') {
      const orders = parseInventorySheet(processedData, rule);
      result.orders = orders;
    } else if (rule.id === 'rule-template5') {
      const order = parseDeliverySheet(processedData, rule);
      if (order) {
        result.orders.push(order);
      }
    } else if (rule.tableLocator.type === 'auto') {
      const cards = detectAndSplitCards(processedData);
      for (const card of cards) {
        const order = parseCardToOrder(card, rule);
        if (order && (order.storeName || order.recipientName || order.skuItems.length > 0)) {
          result.orders.push(order);
        }
      }
    } else {
      const headerRow = processedData[0];
      const dataRows = processedData.slice(1);

      const orderMap = new Map<string, OrderItem>();

      for (const row of dataRows) {
        const order = extractOrderFromRow(row, headerRow, rule);
        if (order) {
          const key = order.externalCode || `order-${Date.now()}-${Math.random()}`;
          if (!orderMap.has(key)) {
            orderMap.set(key, order);
          } else {
            const existingOrder = orderMap.get(key)!;
            existingOrder.skuItems.push(...order.skuItems);
          }
        }
      }

      result.orders = Array.from(orderMap.values());
    }
    
  } catch (error) {
    result.success = false;
    result.errors.push(error instanceof Error ? error.message : '规则执行失败');
  }

  return result;
}

function parseInventorySheet(data: string[][], rule: Rule): OrderItem[] {
  const orders: OrderItem[] = [];
  
  if (data.length < 2) {
    return orders;
  }

  const headerRow = data[0];
  const dataRows = data.slice(1);
  
  const storeColumns: { name: string; index: number }[] = [];
  const knownStoreNames = ['银泰', '金银潭', '金桥', '门店', '分店', '仓库', '配送中心'];
  
  headerRow.forEach((header, index) => {
    const headerText = String(header || '').trim();
    if (knownStoreNames.some(name => headerText.includes(name)) && 
        !['在库数量', '可用数量', '待移入', '分配数量', '冻结数量', '下单后结余'].some(exclude => headerText.includes(exclude))) {
      storeColumns.push({ name: headerText, index });
    }
  });

  const fieldIndexMap = new Map<string, number>();
  headerRow.forEach((header, index) => {
    fieldIndexMap.set(String(header || '').trim().toLowerCase(), index);
  });

  for (const row of dataRows) {
    const skuCodeIndex = fieldIndexMap.get('外部商品编码') ?? fieldIndexMap.get('sku条码');
    const skuNameIndex = fieldIndexMap.get('sku名称');
    const specIndex = fieldIndexMap.get('规格');

    const skuCode = skuCodeIndex !== undefined ? String(row[skuCodeIndex] || '') : '';
    const skuName = skuNameIndex !== undefined ? String(row[skuNameIndex] || '') : '';
    const spec = specIndex !== undefined ? String(row[specIndex] || '') : '';

    if (!skuCode && !skuName) {
      continue;
    }

    for (const storeCol of storeColumns) {
      const quantity = parseFloat(String(row[storeCol.index] || '0')) || 0;
      
      if (quantity > 0) {
        const order: OrderItem = {
          id: `order-${Date.now()}-${Math.random()}`,
          storeName: storeCol.name,
          skuItems: [{
            skuCode,
            skuName,
            quantity,
            spec: spec || undefined
          }],
          status: 'pending'
        };
        orders.push(order);
      }
    }
  }

  return orders;
}

function parseDeliverySheet(data: string[][], rule: Rule): OrderItem | null {
  const order: OrderItem = {
    id: `order-${Date.now()}-${Math.random()}`,
    skuItems: [],
    status: 'pending'
  };

  let headerRow: string[] | null = null;
  let tableStartIndex = -1;
  let tableEndIndex = -1;

  const fullText = data.map(row => row.join('\t')).join('\n');

  for (const mapping of rule.fieldMappings) {
    if (mapping.sourceType === 'regex') {
      const regex = new RegExp(mapping.source, 'g');
      const match = fullText.match(regex);
      if (match) {
        const value = match[1] || match[0];
        setOrderField(order, mapping.fieldName, value);
      }
    }
  }

  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const rowText = row.join('').toLowerCase();
    
    if (!headerRow && rowText.includes('序号') && rowText.includes('物品编码')) {
      headerRow = row;
      tableStartIndex = i + 1;
    } else if (headerRow && tableStartIndex !== -1 && tableEndIndex === -1) {
      if (rowText.includes('合计') || rowText.includes('单据号') || 
          rowText.includes('收货人') || rowText.trim() === '') {
        tableEndIndex = i;
        break;
      }
    }
  }

  if (!headerRow || tableStartIndex === -1) {
    return order.skuItems.length > 0 ? order : null;
  }

  const endIndex = tableEndIndex !== -1 ? tableEndIndex : data.length;

  const fieldIndexMap = new Map<string, number>();
  headerRow.forEach((header, index) => {
    fieldIndexMap.set(String(header || '').trim().toLowerCase(), index);
  });

  for (let i = tableStartIndex; i < endIndex; i++) {
    const row = data[i];
    const rowText = row.join('').toLowerCase();
    
    if (rowText.includes('合计') || rowText.trim() === '') {
      continue;
    }

    const skuItem: SKUItem = {
      skuCode: '',
      skuName: '',
      quantity: 0
    };

    for (const mapping of rule.skuFieldMappings) {
      const value = getSKUValueForDelivery(row, fieldIndexMap, mapping);
      setSKUField(skuItem, mapping.fieldName, value);
    }

    if (skuItem.skuCode || skuItem.skuName || skuItem.quantity > 0) {
      order.skuItems.push(skuItem);
    }
  }

  return order.skuItems.length > 0 ? order : null;
}

function getSKUValueForDelivery(row: string[], fieldIndexMap: Map<string, number>, mapping: FieldMapping): string {
  if (mapping.sourceType === 'direct') {
    const index = fieldIndexMap.get(mapping.source.toLowerCase());
    if (index !== undefined) {
      return String(row[index] || '');
    }
    const idx = parseInt(mapping.source);
    if (!isNaN(idx)) {
      return String(row[idx] || '');
    }
  }
  return '';
}

function detectAndSplitCards(data: string[][]): string[][][] {
  const cards: string[][][] = [];
  let currentCard: string[][] = [];

  for (const row of data) {
    const rowText = row.join('').trim();
    
    if (rowText.startsWith('▶') || rowText.includes('调拨记录') || rowText.includes('配送记录') || 
        rowText.includes('出库记录') || rowText.includes('出库单') || rowText.includes('发货单') ||
        rowText.includes('门店调拨') || rowText.includes('调拨单号') || rowText.includes('调拨单') ||
        rowText.includes('单号') && rowText.length < 50) {
      if (currentCard.length > 0) {
        cards.push(currentCard);
      }
      currentCard = [row];
    } else if (currentCard.length > 0) {
      currentCard.push(row);
    } else if (rowText.length > 0) {
      currentCard.push(row);
    }
  }

  if (currentCard.length > 0) {
    cards.push(currentCard);
  }

  if (cards.length === 0 && data.length > 0) {
    cards.push(data);
  }

  return cards;
}

function parseCardToOrder(card: string[][], rule: Rule): OrderItem | null {
  const order: OrderItem = {
    id: `order-${Date.now()}-${Math.random()}`,
    skuItems: [],
    status: 'pending'
  };

  const cardText = card.map(row => row.join('\t')).join('\n');
  const skuStartIndex = findSkuTableStart(card);

  for (const mapping of rule.fieldMappings) {
    const value = extractValueFromCard(card, cardText, mapping);
    setOrderField(order, mapping.fieldName, value);
  }

  if (skuStartIndex !== -1) {
    const skuTable = card.slice(skuStartIndex);
    const skuHeaders = skuTable[0];
    
    for (let i = 1; i < skuTable.length; i++) {
      const skuRow = skuTable[i];
      const skuItem = parseSKUFromRow(skuRow, skuHeaders, rule);
      if (skuItem && (skuItem.skuCode || skuItem.skuName || skuItem.quantity > 0)) {
        order.skuItems.push(skuItem);
      }
    }
  }

  return order;
}

function findSkuTableStart(card: string[][]): number {
  for (let i = 0; i < card.length; i++) {
    const row = card[i];
    const joined = row.join('').toLowerCase();
    if (joined.includes('物品编码') || joined.includes('sku') || joined.includes('商品编码') ||
        joined.includes('物料编码') || joined.includes('货品编码') || joined.includes('item') ||
        (row.some(cell => cell.toLowerCase().includes('编码') || cell.toLowerCase().includes('名称')) && 
         row.some(cell => cell.toLowerCase().includes('规格') || cell.toLowerCase().includes('数量')))) {
      return i;
    }
  }
  return -1;
}

function extractValueFromCard(card: string[][], cardText: string, mapping: FieldMapping): string {
  if (mapping.sourceType === 'regex') {
    const regex = new RegExp(mapping.source, 'g');
    const match = cardText.match(regex);
    return match ? match[1] || match[0] : mapping.defaultValue || '';
  }

  if (mapping.sourceType === 'direct') {
    for (const row of card) {
      for (let i = 0; i < row.length; i++) {
        if (row[i] && row[i].toLowerCase().includes(mapping.source.toLowerCase())) {
          return row[i + 1] || row.slice(i + 1).join(' ') || mapping.defaultValue || '';
        }
      }
    }
  }

  if (mapping.sourceType === 'expression') {
    try {
      const lines = cardText.split('\n');
      for (const line of lines) {
        const parts = line.split('\t');
        if (parts.length >= 2) {
          const key = parts[0].trim();
          if (key.toLowerCase().includes(mapping.source.toLowerCase())) {
            return parts.slice(1).join('\t').trim();
          }
        }
      }
    } catch {
      return mapping.defaultValue || '';
    }
  }

  return mapping.defaultValue || '';
}

function parseSKUFromRow(row: string[], headers: string[], rule: Rule): SKUItem | null {
  const sku: SKUItem = {
    skuCode: '',
    skuName: '',
    quantity: 0
  };

  const headerIndexMap = new Map<string, number>();
  headers.forEach((header, index) => {
    headerIndexMap.set(header.trim().toLowerCase(), index);
  });

  for (const mapping of rule.skuFieldMappings) {
    const value = getSKUValue(row, headers, headerIndexMap, mapping);
    setSKUField(sku, mapping.fieldName, value);
  }

  return sku;
}

function getSKUValue(row: string[], headers: string[], headerIndexMap: Map<string, number>, mapping: FieldMapping): string {
  if (mapping.sourceType === 'direct') {
    const index = headerIndexMap.get(mapping.source.toLowerCase());
    if (index !== undefined) {
      return row[index] || '';
    }
    const idx = parseInt(mapping.source);
    if (!isNaN(idx)) {
      return row[idx] || '';
    }
    return '';
  }

  if (mapping.sourceType === 'regex') {
    const rowText = row.join(' | ');
    const regex = new RegExp(mapping.source);
    const match = rowText.match(regex);
    return match ? match[1] || '' : mapping.defaultValue || '';
  }

  return mapping.defaultValue || '';
}

function executeTransform(data: string[][], step: TransformStep): string[][] {
  switch (step.type) {
    case 'filter':
      return filterRows(data, step.config);
    case 'map':
      return mapCells(data, step.config);
    case 'transpose':
      return transposeTable(data);
    case 'merge':
      return mergeCells(data, step.config);
    case 'split':
      return splitCells(data, step.config);
    case 'extract':
      return extractRows(data, step.config);
    case 'cardSplit':
      return cardSplitTransform(data, step.config);
    case 'trim':
      return trimAllCells(data);
    case 'removeEmpty':
      return removeEmptyRows(data);
    default:
      return data;
  }
}

function cardSplitTransform(data: string[][], config: Record<string, any>): string[][] {
  const marker = config.marker || '▶';
  const result: string[][] = [];
  
  for (const row of data) {
    const joined = row.join('').trim();
    if (joined.startsWith(marker) || joined.includes('记录#')) {
      result.push(['---CARD_START---']);
    }
    result.push(row);
  }
  
  return result;
}

function trimAllCells(data: string[][]): string[][] {
  return data.map(row => row.map(cell => (cell || '').trim()));
}

function removeEmptyRows(data: string[][]): string[][] {
  return data.filter(row => row.some(cell => (cell || '').trim().length > 0));
}

function filterRows(data: string[][], config: Record<string, any>): string[][] {
  if (!config.condition) return data;
  return data.filter((row, index) => {
    if (config.skipHeader && index === 0) return true;
    return evaluateCondition(row, config.condition);
  });
}

function mapCells(data: string[][], config: Record<string, any>): string[][] {
  if (!config.mappings) return data;
  return data.map(row => {
    return row.map((cell, colIndex) => {
      const mapping = config.mappings[colIndex];
      if (mapping) {
        return applyMapping(cell, mapping);
      }
      return cell;
    });
  });
}

function transposeTable(data: string[][]): string[][] {
  if (data.length === 0) return data;
  const cols = data[0].length;
  const result: string[][] = [];
  for (let i = 0; i < cols; i++) {
    result.push(data.map(row => row[i] || ''));
  }
  return result;
}

function mergeCells(data: string[][], config: Record<string, any>): string[][] {
  if (!config.columns || !config.separator) return data;
  const colsToMerge = config.columns as number[];
  return data.map(row => {
    const mergedValue = colsToMerge.map(i => row[i] || '').join(config.separator);
    const newRow = row.filter((_, i) => !colsToMerge.includes(i));
    if (config.insertAt !== undefined) {
      newRow.splice(config.insertAt, 0, mergedValue);
    } else {
      newRow.push(mergedValue);
    }
    return newRow;
  });
}

function splitCells(data: string[][], config: Record<string, any>): string[][] {
  if (!config.column || !config.separator) return data;
  const colIndex = config.column as number;
  const separator = config.separator as string;
  return data.map(row => {
    const cellValue = row[colIndex] || '';
    const parts = cellValue.split(separator);
    const newRow = [...row];
    newRow.splice(colIndex, 1, ...parts);
    return newRow;
  });
}

function extractRows(data: string[][], config: Record<string, any>): string[][] {
  if (!config.startRow && config.startRow !== 0) return data;
  const start = config.startRow as number;
  const end = config.endRow as number;
  if (end !== undefined) {
    return data.slice(start, end + 1);
  }
  return data.slice(start);
}

function evaluateCondition(row: string[], condition: string): boolean {
  try {
    const values: Record<string, string> = {};
    row.forEach((value, index) => {
      values[`col${index}`] = value || '';
    });
    const expr = condition.replace(/col(\d+)/g, (_, num) => {
      const val = values[`col${num}`];
      return val ? `"${val}"` : '""';
    });
    return eval(expr) === true;
  } catch {
    return true;
  }
}

function applyMapping(value: string, mapping: Record<string, any>): string {
  if (mapping.type === 'trim') return value.trim();
  if (mapping.type === 'uppercase') return value.toUpperCase();
  if (mapping.type === 'lowercase') return value.toLowerCase();
  if (mapping.type === 'regexReplace') {
    const regex = new RegExp(mapping.pattern, mapping.flags);
    return value.replace(regex, mapping.replacement);
  }
  if (mapping.type === 'substring') {
    return value.substring(mapping.start || 0, mapping.end);
  }
  return value;
}

function extractOrderFromRow(row: string[], headers: string[], rule: Rule): OrderItem | null {
  const order: OrderItem = {
    id: `order-${Date.now()}-${Math.random()}`,
    skuItems: [],
    status: 'pending'
  };

  const fieldIndexMap = new Map<string, number>();
  headers.forEach((header, index) => {
    fieldIndexMap.set(header.trim().toLowerCase(), index);
  });

  for (const mapping of rule.fieldMappings) {
    const value = getFieldValue(row, headers, fieldIndexMap, mapping);
    setOrderField(order, mapping.fieldName, value);
  }

  const skuItem: SKUItem = {
    skuCode: '',
    skuName: '',
    quantity: 0
  };

  for (const mapping of rule.skuFieldMappings) {
    const value = getFieldValue(row, headers, fieldIndexMap, mapping);
    setSKUField(skuItem, mapping.fieldName, value);
  }

  if (skuItem.skuCode || skuItem.skuName || skuItem.quantity > 0) {
    order.skuItems.push(skuItem);
  }

  if (order.storeName || order.recipientName || order.skuItems.length > 0) {
    return order;
  }

  return null;
}

function getFieldValue(row: string[], headers: string[], fieldIndexMap: Map<string, number>, mapping: FieldMapping): string {
  if (mapping.sourceType === 'direct') {
    const index = fieldIndexMap.get(mapping.source.toLowerCase());
    if (index !== undefined) {
      return row[index] || '';
    }
    const idx = parseInt(mapping.source);
    if (!isNaN(idx)) {
      return row[idx] || '';
    }
    return '';
  }

  if (mapping.sourceType === 'expression') {
    try {
      const values: Record<string, string> = {};
      headers.forEach((header, index) => {
        values[header.trim().toLowerCase()] = row[index] || '';
        values[`col${index}`] = row[index] || '';
      });
      const expr = mapping.source.replace(/(\w+)/g, (match) => {
        const val = values[match.toLowerCase()];
        return val ? `"${val}"` : '""';
      });
      return eval(expr) || '';
    } catch {
      return mapping.defaultValue || '';
    }
  }

  if (mapping.sourceType === 'regex') {
    const rowText = row.join(' | ');
    const regex = new RegExp(mapping.source);
    const match = rowText.match(regex);
    return match ? match[1] || '' : mapping.defaultValue || '';
  }

  if (mapping.sourceType === 'composite') {
    const parts = mapping.source.split('+');
    return parts.map(part => {
      const index = fieldIndexMap.get(part.trim().toLowerCase());
      return index !== undefined ? row[index] || '' : '';
    }).join('');
  }

  return mapping.defaultValue || '';
}

function setOrderField(order: OrderItem, fieldName: string, value: string): void {
  switch (fieldName) {
    case 'externalCode':
      order.externalCode = value || undefined;
      break;
    case 'storeName':
      order.storeName = value || undefined;
      break;
    case 'recipientName':
      order.recipientName = value || undefined;
      break;
    case 'recipientPhone':
      order.recipientPhone = value || undefined;
      break;
    case 'recipientAddress':
      order.recipientAddress = value || undefined;
      break;
    case 'remark':
      order.remark = value || undefined;
      break;
  }
}

function setSKUField(sku: SKUItem, fieldName: string, value: string): void {
  switch (fieldName) {
    case 'skuCode':
      sku.skuCode = value || '';
      break;
    case 'skuName':
      sku.skuName = value || '';
      break;
    case 'quantity':
      sku.quantity = parseInt(value) || 0;
      break;
    case 'spec':
      sku.spec = value || undefined;
      break;
    case 'batchNo':
      sku.batchNo = value || undefined;
      break;
    case 'productionDate':
      sku.productionDate = value || undefined;
      break;
    case 'auxiliaryUnit':
      sku.auxiliaryUnit = value || undefined;
      break;
    case 'auxiliaryQuantity':
      sku.auxiliaryQuantity = parseFloat(value) || undefined;
      break;
    case 'lineNumber':
      sku.lineNumber = parseInt(value) || undefined;
      break;
  }
}

export function generateRuleFromLLM(rawContent: string): Rule {
  const hasCardStructure = rawContent.includes('▶') || rawContent.includes('调拨记录') || 
                          rawContent.includes('配送记录') || rawContent.includes('出库记录');

  return {
    id: `rule-auto-${Date.now()}`,
    name: 'AI自动生成规则',
    description: '由AI分析文件结构后自动生成的解析规则',
    fileTypes: ['excel', 'word', 'pdf'],
    tableLocator: {
      type: hasCardStructure ? 'auto' : 'byKeyword',
      value: hasCardStructure ? '' : '出库|订单|配送'
    },
    fieldMappings: [
      {
        fieldName: 'externalCode',
        displayName: '外部编码',
        required: false,
        sourceType: 'regex',
        source: '(调拨单号|订单号|配送单号|外部编码)[：:]?\\s*(\\S+)',
        description: '从文本中提取外部编码'
      },
      {
        fieldName: 'storeName',
        displayName: '收货门店',
        required: false,
        sourceType: 'regex',
        source: '(调入门店|收货门店|门店|店铺)[：:]?\\s*(.+)',
        description: '从文本中提取门店名称'
      },
      {
        fieldName: 'recipientName',
        displayName: '收件人姓名',
        required: false,
        sourceType: 'regex',
        source: '(收货人|收件人|联系人|姓名)[：:]?\\s*(.+)',
        description: '从文本中提取收件人姓名'
      },
      {
        fieldName: 'recipientPhone',
        displayName: '收件人电话',
        required: false,
        sourceType: 'regex',
        source: '(电话|手机|联系电话)[：:]?\\s*(\\d{11})',
        description: '从文本中提取手机号码'
      },
      {
        fieldName: 'recipientAddress',
        displayName: '收件人地址',
        required: false,
        sourceType: 'regex',
        source: '(收货地址|地址)[：:]?\\s*(.+)',
        description: '从文本中提取地址'
      }
    ],
    transformSteps: [
      {
        type: 'trim',
        config: {},
        description: '去除所有单元格首尾空格'
      },
      {
        type: 'removeEmpty',
        config: {},
        description: '移除空行'
      }
    ],
    skuFieldMappings: [
      {
        fieldName: 'skuCode',
        displayName: 'SKU编码',
        required: true,
        sourceType: 'direct',
        source: '物品编码',
        description: '物品编码列作为SKU编码'
      },
      {
        fieldName: 'skuName',
        displayName: 'SKU名称',
        required: true,
        sourceType: 'direct',
        source: '物品名称',
        description: '物品名称列作为SKU名称'
      },
      {
        fieldName: 'quantity',
        displayName: '数量',
        required: true,
        sourceType: 'direct',
        source: '数量',
        description: '数量列作为发货数量'
      },
      {
        fieldName: 'spec',
        displayName: '规格',
        required: false,
        sourceType: 'direct',
        source: '规格',
        description: '规格列作为规格型号'
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    aiGenerated: true,
    aiConfidence: 0.85
  };
}

export const defaultRules: Rule[] = [
  {
    id: 'rule-multi-store-sheet',
    name: '多门店多Sheet模板',
    description: '适用于包含多个门店工作表的出库单，每个Sheet对应一个门店',
    fileTypes: ['excel'],
    tableLocator: {
      type: 'auto',
      value: ''
    },
    fieldMappings: [
      {
        fieldName: 'storeName',
        displayName: '收货门店',
        required: false,
        sourceType: 'direct',
        source: '收货门店',
        description: '从Sheet名称获取门店名称'
      },
      {
        fieldName: 'recipientName',
        displayName: '联系人',
        required: false,
        sourceType: 'regex',
        source: '(联系人|收货人)[：:]?\\s*(.+)',
        description: '提取联系人姓名'
      },
      {
        fieldName: 'recipientPhone',
        displayName: '联系电话',
        required: false,
        sourceType: 'regex',
        source: '(联系电话|电话)[：:]?\\s*(\\d{11})',
        description: '提取联系电话'
      },
      {
        fieldName: 'recipientAddress',
        displayName: '收货地址',
        required: false,
        sourceType: 'regex',
        source: '(收货地址|地址)[：:]?\\s*(.+)',
        description: '提取收货地址'
      }
    ],
    transformSteps: [
      {
        type: 'trim',
        config: {},
        description: '去除首尾空格'
      },
      {
        type: 'removeEmpty',
        config: {},
        description: '移除空行'
      }
    ],
    skuFieldMappings: [
      {
        fieldName: 'skuCode',
        displayName: '物品编码',
        required: true,
        sourceType: 'direct',
        source: '物品编码',
        description: '物品编码列'
      },
      {
        fieldName: 'skuName',
        displayName: '物品名称',
        required: true,
        sourceType: 'direct',
        source: '物品名称',
        description: '物品名称列'
      },
      {
        fieldName: 'spec',
        displayName: '规格型号',
        required: false,
        sourceType: 'direct',
        source: '规格型号',
        description: '规格型号列'
      },
      {
        fieldName: 'quantity',
        displayName: '出库数量',
        required: true,
        sourceType: 'direct',
        source: '出库数量',
        description: '出库数量列'
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'rule-store-transfer',
    name: '门店调拨单模板',
    description: '适用于武汉配送中心门店调拨单格式，支持卡片式分段结构',
    fileTypes: ['excel'],
    tableLocator: {
      type: 'auto',
      value: ''
    },
    fieldMappings: [
      {
        fieldName: 'externalCode',
        displayName: '调拨单号',
        required: false,
        sourceType: 'regex',
        source: '(调拨单号)[：:]?\\s*(\\S+)',
        description: '提取调拨单号'
      },
      {
        fieldName: 'storeName',
        displayName: '调入门店',
        required: false,
        sourceType: 'regex',
        source: '(调入门店)[：:]?\\s*(.+)',
        description: '提取调入门店名称'
      },
      {
        fieldName: 'recipientName',
        displayName: '收货人',
        required: false,
        sourceType: 'regex',
        source: '(收货人)[：:]?\\s*(.+)',
        description: '提取收货人姓名'
      },
      {
        fieldName: 'recipientPhone',
        displayName: '电话',
        required: false,
        sourceType: 'regex',
        source: '(电话)[：:]?\\s*(\\d{11})',
        description: '提取联系电话'
      },
      {
        fieldName: 'recipientAddress',
        displayName: '收货地址',
        required: false,
        sourceType: 'regex',
        source: '(收货地址)[：:]?\\s*(.+)',
        description: '提取收货地址'
      }
    ],
    transformSteps: [
      {
        type: 'trim',
        config: {},
        description: '去除首尾空格'
      },
      {
        type: 'removeEmpty',
        config: {},
        description: '移除空行'
      }
    ],
    skuFieldMappings: [
      {
        fieldName: 'skuCode',
        displayName: '物品编码',
        required: true,
        sourceType: 'direct',
        source: '物品编码',
        description: '第一列物品编码'
      },
      {
        fieldName: 'skuName',
        displayName: '物品名称',
        required: true,
        sourceType: 'direct',
        source: '物品名称',
        description: '第二列物品名称'
      },
      {
        fieldName: 'spec',
        displayName: '规格',
        required: false,
        sourceType: 'direct',
        source: '规格',
        description: '第三列规格'
      },
      {
        fieldName: 'quantity',
        displayName: '数量',
        required: true,
        sourceType: 'direct',
        source: '数量',
        description: '第四列数量'
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'rule-simple-list',
    name: '简单列表模板',
    description: '适用于标准表格格式的出库单，一行一条记录',
    fileTypes: ['excel', 'word'],
    tableLocator: {
      type: 'byKeyword',
      value: '出库单|订单明细'
    },
    fieldMappings: [
      {
        fieldName: 'externalCode',
        displayName: '订单号',
        required: false,
        sourceType: 'direct',
        source: '订单号',
        description: '订单号列'
      },
      {
        fieldName: 'recipientName',
        displayName: '收件人',
        required: false,
        sourceType: 'direct',
        source: '收件人',
        description: '收件人列'
      },
      {
        fieldName: 'recipientPhone',
        displayName: '电话',
        required: false,
        sourceType: 'direct',
        source: '电话',
        description: '电话列'
      },
      {
        fieldName: 'recipientAddress',
        displayName: '地址',
        required: false,
        sourceType: 'direct',
        source: '地址',
        description: '地址列'
      }
    ],
    transformSteps: [
      {
        type: 'trim',
        config: {},
        description: '去除首尾空格'
      }
    ],
    skuFieldMappings: [
      {
        fieldName: 'skuCode',
        displayName: 'SKU编码',
        required: true,
        sourceType: 'direct',
        source: 'SKU编码',
        description: 'SKU编码列'
      },
      {
        fieldName: 'skuName',
        displayName: '商品名称',
        required: true,
        sourceType: 'direct',
        source: '商品名称',
        description: '商品名称列'
      },
      {
        fieldName: 'quantity',
        displayName: '数量',
        required: true,
        sourceType: 'direct',
        source: '数量',
        description: '数量列'
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'rule-template5',
    name: '模板5 - 配送发货单',
    description: '适用于黎明屯铁锅炖配送中心格式的发货单，支持头部信息提取和物品明细表格',
    fileTypes: ['excel'],
    tableLocator: {
      type: 'byKeyword',
      value: '序号'
    },
    fieldMappings: [
      {
        fieldName: 'storeName',
        displayName: '收货机构',
        required: false,
        sourceType: 'regex',
        source: '(收货机构)[：:]?\\s*(.+)',
        description: '提取收货机构名称'
      },
      {
        fieldName: 'externalCode',
        displayName: '单据号',
        required: false,
        sourceType: 'regex',
        source: '(单据号|配送单号)[：:]?\\s*(\\S+)',
        description: '提取单据号'
      },
      {
        fieldName: 'recipientName',
        displayName: '收货人',
        required: false,
        sourceType: 'regex',
        source: '(收货人)[：:]?\\s*(.+)',
        description: '提取收货人姓名'
      },
      {
        fieldName: 'recipientPhone',
        displayName: '收货电话',
        required: false,
        sourceType: 'regex',
        source: '(收货电话)[：:]?\\s*(\\d{11})',
        description: '提取收货电话'
      },
      {
        fieldName: 'recipientAddress',
        displayName: '收货地址',
        required: false,
        sourceType: 'regex',
        source: '(收货地址)[：:]?\\s*(.+)',
        description: '提取收货地址'
      }
    ],
    transformSteps: [
      {
        type: 'trim',
        config: {},
        description: '去除首尾空格'
      }
    ],
    skuFieldMappings: [
      {
        fieldName: 'skuCode',
        displayName: '物品编码',
        required: true,
        sourceType: 'direct',
        source: '物品编码',
        description: '物品编码（必填）'
      },
      {
        fieldName: 'skuName',
        displayName: '物品名称',
        required: false,
        sourceType: 'direct',
        source: '物品名称',
        description: '物品名称'
      },
      {
        fieldName: 'spec',
        displayName: '规格型号',
        required: false,
        sourceType: 'direct',
        source: '规格型号',
        description: '规格型号'
      },
      {
        fieldName: 'quantity',
        displayName: '发货数量',
        required: true,
        sourceType: 'direct',
        source: '发货数量',
        description: '发货数量（必填）'
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'rule-template4',
    name: '模板4 - 库存查询单',
    description: '适用于库存查询格式的出库单，支持多门店库存列自动拆分生成订单',
    fileTypes: ['excel'],
    tableLocator: {
      type: 'byKeyword',
      value: '仓库名称'
    },
    fieldMappings: [
      {
        fieldName: 'remark',
        displayName: '仓库名称',
        required: false,
        sourceType: 'direct',
        source: '仓库名称',
        description: '仓库名称'
      }
    ],
    transformSteps: [
      {
        type: 'trim',
        config: {},
        description: '去除首尾空格'
      }
    ],
    skuFieldMappings: [
      {
        fieldName: 'skuCode',
        displayName: '外部商品编码',
        required: true,
        sourceType: 'direct',
        source: '外部商品编码',
        description: '外部商品编码（必填）'
      },
      {
        fieldName: 'skuName',
        displayName: 'SKU名称',
        required: false,
        sourceType: 'direct',
        source: 'SKU名称',
        description: 'SKU名称'
      },
      {
        fieldName: 'spec',
        displayName: '规格',
        required: false,
        sourceType: 'direct',
        source: '规格',
        description: '规格'
      }
    ],
    aggregationKey: 'warehouse_store',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'rule-template3',
    name: '模板3 - 配送出库单',
    description: '适用于配送汇总单号格式的出库单，支持批次号、生产日期、辅助单位等字段',
    fileTypes: ['excel'],
    tableLocator: {
      type: 'byKeyword',
      value: '收货机构'
    },
    fieldMappings: [
      {
        fieldName: 'storeName',
        displayName: '收货机构',
        required: false,
        sourceType: 'direct',
        source: '收货机构',
        description: '收货机构/门店名称'
      },
      {
        fieldName: 'externalCode',
        displayName: '配送汇总单号',
        required: false,
        sourceType: 'direct',
        source: '配送汇总单号',
        description: '配送汇总单号'
      },
      {
        fieldName: 'recipientName',
        displayName: '收货人',
        required: false,
        sourceType: 'direct',
        source: '收货人',
        description: '收货人姓名'
      },
      {
        fieldName: 'recipientPhone',
        displayName: '收货电话',
        required: false,
        sourceType: 'direct',
        source: '收货电话',
        description: '收货联系电话'
      },
      {
        fieldName: 'recipientAddress',
        displayName: '收货地址',
        required: false,
        sourceType: 'direct',
        source: '收货地址',
        description: '收货地址'
      },
      {
        fieldName: 'remark',
        displayName: '单据备注',
        required: false,
        sourceType: 'direct',
        source: '单据备注',
        description: '单据备注信息'
      }
    ],
    transformSteps: [
      {
        type: 'trim',
        config: {},
        description: '去除首尾空格'
      }
    ],
    skuFieldMappings: [
      {
        fieldName: 'lineNumber',
        displayName: '物品行号',
        required: false,
        sourceType: 'direct',
        source: '物品行号',
        description: '物品行号，用于匹配多行发货'
      },
      {
        fieldName: 'skuCode',
        displayName: '物品编码',
        required: true,
        sourceType: 'direct',
        source: '物品编码',
        description: '物品编码（必填）'
      },
      {
        fieldName: 'skuName',
        displayName: '物品名称',
        required: false,
        sourceType: 'direct',
        source: '物品名称',
        description: '物品名称'
      },
      {
        fieldName: 'spec',
        displayName: '规格型号',
        required: false,
        sourceType: 'direct',
        source: '规格型号',
        description: '规格型号'
      },
      {
        fieldName: 'quantity',
        displayName: '发货数量',
        required: true,
        sourceType: 'direct',
        source: '发货数量',
        description: '发货数量（必填）'
      },
      {
        fieldName: 'batchNo',
        displayName: '批次号',
        required: false,
        sourceType: 'direct',
        source: '批次号',
        description: '批次号（批次管理时必填）'
      },
      {
        fieldName: 'productionDate',
        displayName: '生产日期',
        required: false,
        sourceType: 'direct',
        source: '生产日期',
        description: '生产日期（批次管理时必填）'
      },
      {
        fieldName: 'auxiliaryUnit',
        displayName: '辅助单位',
        required: false,
        sourceType: 'direct',
        source: '辅助单位',
        description: '辅助单位'
      },
      {
        fieldName: 'auxiliaryQuantity',
        displayName: '辅助单位发货数量',
        required: false,
        sourceType: 'direct',
        source: '辅助单位发货数量',
        description: '辅助单位发货数量（有辅助单位时必填）'
      }
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

export function validateRule(rule: Rule): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!rule.name || rule.name.trim().length === 0) {
    errors.push('规则名称不能为空');
  }

  if (!rule.fieldMappings || rule.fieldMappings.length === 0) {
    errors.push('至少需要配置一个字段映射');
  }

  if (!rule.skuFieldMappings || rule.skuFieldMappings.length === 0) {
    errors.push('至少需要配置一个SKU字段映射');
  }

  const requiredSkuFields = ['skuCode', 'skuName', 'quantity'];
  const mappedSkuFields = rule.skuFieldMappings.map(m => m.fieldName);
  for (const field of requiredSkuFields) {
    if (!mappedSkuFields.includes(field)) {
      errors.push(`SKU字段映射缺少必填字段: ${field}`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function executeRuleForMultiSheet(sheets: SheetData[], rule: Rule): RulePreviewResult {
  const result: RulePreviewResult = {
    success: true,
    orders: [],
    rawTableData: [],
    errors: [],
    warnings: []
  };

  for (const sheet of sheets) {
    const sheetResult = executeRule(sheet.data, rule, sheet.name);
    
    for (const order of sheetResult.orders) {
      if (!order.storeName && sheet.name) {
        order.storeName = sheet.name;
      }
      result.orders.push(order);
    }
    
    result.rawTableData.push(...sheetResult.rawTableData);
    result.errors.push(...sheetResult.errors);
    result.warnings.push(...sheetResult.warnings);
  }

  return result;
}

function parseMultiStoreOrder(sheetData: SheetData, rule: Rule): OrderItem | null {
  const order: OrderItem = {
    id: `order-${Date.now()}-${Math.random()}`,
    storeName: sheetData.name,
    skuItems: [],
    status: 'pending'
  };

  const data = sheetData.data;
  
  let headerRow: string[] | null = null;
  let skuStartIndex = -1;
  let footerStartIndex = -1;

  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const rowText = row.join('').toLowerCase();
    
    if (!headerRow && (rowText.includes('物品编码') || rowText.includes('序号'))) {
      headerRow = row;
      skuStartIndex = i + 1;
    }
    
    if (rowText.includes('合计') || rowText.includes('收货门店')) {
      footerStartIndex = i;
      break;
    }
  }

  if (!headerRow || skuStartIndex === -1) {
    return null;
  }

  const endIndex = footerStartIndex !== -1 ? footerStartIndex : data.length;
  
  for (let i = skuStartIndex; i < endIndex; i++) {
    const row = data[i];
    const skuItem = parseSKUFromRow(row, headerRow, rule);
    if (skuItem && (skuItem.skuCode || skuItem.skuName || skuItem.quantity > 0)) {
      order.skuItems.push(skuItem);
    }
  }

  const footerData = footerStartIndex !== -1 ? data.slice(footerStartIndex) : [];
  const footerText = footerData.map(row => row.join('\t')).join('\n');

  for (const mapping of rule.fieldMappings) {
    if (mapping.fieldName === 'storeName') continue;
    
    let value = '';
    
    if (mapping.sourceType === 'regex') {
      const regex = new RegExp(mapping.source, 'g');
      const match = footerText.match(regex);
      value = match ? match[1] || match[0] : mapping.defaultValue || '';
    } else if (mapping.sourceType === 'direct') {
      for (const row of footerData) {
        for (let j = 0; j < row.length; j++) {
          if (row[j] && row[j].toLowerCase().includes(mapping.source.toLowerCase())) {
            value = row[j + 1] || row.slice(j + 1).join(' ') || mapping.defaultValue || '';
            break;
          }
        }
      }
    }
    
    setOrderField(order, mapping.fieldName, value);
  }

  if (order.skuItems.length === 0) {
    return null;
  }

  return order;
}
