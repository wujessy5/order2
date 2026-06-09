import { NextResponse } from 'next/server';
import { generateRuleFromLLM } from '@/src/utils/ruleEngine';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { rawContent } = body;

    if (!rawContent) {
      return NextResponse.json(
        { success: false, error: '请提供文件内容' },
        { status: 400 }
      );
    }

    const rule = generateRuleFromLLM(rawContent);

    return NextResponse.json({ success: true, data: rule });
    
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '生成规则失败' },
      { status: 500 }
    );
  }
}
