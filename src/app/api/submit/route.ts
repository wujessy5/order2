import { NextResponse } from 'next/server';
import { OrderItem } from '@/src/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const orders: OrderItem[] = body.orders;
    
    if (!orders || orders.length === 0) {
      return NextResponse.json(
        { success: false, error: '没有可提交的订单' },
        { status: 400 }
      );
    }
    
    const validOrders = orders.filter(o => o.status === 'validated');
    
    if (validOrders.length === 0) {
      return NextResponse.json(
        { success: false, error: '没有有效的订单可以提交' },
        { status: 400 }
      );
    }
    
    console.log('提交订单:', JSON.stringify(validOrders, null, 2));
    
    return NextResponse.json({
      success: true,
      message: `成功提交 ${validOrders.length} 条订单`,
      submittedCount: validOrders.length
    });
    
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '服务器错误' },
      { status: 500 }
    );
  }
}
