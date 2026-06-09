import { OrderItem } from '@/src/types';

export function validateOrder(order: OrderItem): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!order.skuItems || order.skuItems.length === 0) {
    errors.push('至少需要一个SKU物品');
  } else {
    order.skuItems.forEach((item, index) => {
      if (!item.skuCode?.trim()) {
        errors.push(`SKU行${index + 1}：物品编码不能为空`);
      }
      if (!item.skuName?.trim()) {
        errors.push(`SKU行${index + 1}：物品名称不能为空`);
      }
      if (!item.quantity || item.quantity <= 0) {
        errors.push(`SKU行${index + 1}：发货数量必须为正数`);
      }
    });
  }
  
  const hasGroupA = !!order.storeName?.trim();
  const hasGroupB = !!order.recipientName?.trim() && 
                   !!order.recipientPhone?.trim() && 
                   !!order.recipientAddress?.trim();
  
  if (!hasGroupA && !hasGroupB) {
    errors.push('必须填写收货门店（A组）或收件人信息（B组）');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
}

export function validateAllOrders(orders: OrderItem[]): OrderItem[] {
  return orders.map(order => {
    const { valid, errors } = validateOrder(order);
    return {
      ...order,
      status: valid ? 'validated' : 'error',
      error: valid ? undefined : errors.join('; ')
    };
  });
}
