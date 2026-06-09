import { GoogleGenerativeAI } from '@google/generative-ai';
import { LLMResponse, OrderItem } from '@/src/types';

const SYSTEM_PROMPT = `
你是一个专业的物流订单数据提取助手。请从提供的文本中提取出库单信息，并按照指定的JSON格式输出。

出库单字段定义：
- 外部编码：外部系统订单唯一编号（如配送单号），用于去重和聚合
- 收货门店：收货门店/机构名称
- 收件人姓名：收货人姓名
- 收件人电话：收货人联系方式
- 收件人地址：收货人完整地址
- SKU物品编码：SKU唯一编码（必填）
- SKU物品名称：SKU名称（必填）
- SKU发货数量：发货数量，必须为正数（必填）
- SKU规格型号：物品规格描述
- 备注：附加说明

注意事项：
1. 每条出库单根据外部编码聚合，同一个外部编码下的多个SKU行共享一组收发货信息
2. A组（门店模式）：只需填写"收货门店"，不要求收件人姓名/电话/地址
3. B组（收件人模式）：需填写"收件人姓名 + 收件人电话 + 收件人地址"三个字段，不要求收货门店
4. 两组都填也可以，但至少填一组；两组都没填则校验不通过

请仔细分析文本内容，识别表格结构，提取所有有效的出库单数据。

输出格式：
{
  "orders": [
    {
      "externalCode": "外部编码",
      "storeName": "收货门店",
      "recipientName": "收件人姓名",
      "recipientPhone": "收件人电话",
      "recipientAddress": "收件人地址",
      "skuItems": [
        {
          "skuCode": "SKU物品编码",
          "skuName": "SKU物品名称",
          "quantity": 数量,
          "spec": "SKU规格型号"
        }
      ],
      "remark": "备注"
    }
  ]
}
`;

export async function extractOrderData(rawContent: string): Promise<LLMResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    return {
      success: false,
      orders: [],
      error: '未配置LLM API密钥'
    };
  }
  
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
    
    const prompt = `${SYSTEM_PROMPT}\n\n请解析以下文本内容并提取出库单数据：\n\n${rawContent}`;
    
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return {
        success: false,
        orders: [],
        error: '无法解析LLM返回的JSON格式'
      };
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    const orders: OrderItem[] = parsed.orders.map((order: any, index: number) => ({
      id: `order-${index + 1}-${Date.now()}`,
      externalCode: order.externalCode || undefined,
      storeName: order.storeName || undefined,
      recipientName: order.recipientName || undefined,
      recipientPhone: order.recipientPhone || undefined,
      recipientAddress: order.recipientAddress || undefined,
      skuItems: (order.skuItems || []).map((item: any) => ({
        skuCode: item.skuCode || '',
        skuName: item.skuName || '',
        quantity: Number(item.quantity) || 0,
        spec: item.spec || undefined
      })),
      remark: order.remark || undefined,
      status: 'pending',
      error: undefined
    }));
    
    return { success: true, orders };
  } catch (error) {
    return {
      success: false,
      orders: [],
      error: error instanceof Error ? error.message : 'LLM调用失败'
    };
  }
}
