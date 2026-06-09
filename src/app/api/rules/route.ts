import { NextResponse } from 'next/server';
import { Rule, RuleCreateRequest, RuleUpdateRequest } from '@/src/types';
import { defaultRules, validateRule } from '@/src/utils/ruleEngine';

let rules: Rule[] = [...defaultRules];

export async function GET() {
  return NextResponse.json({ success: true, data: rules });
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as RuleCreateRequest;
    
    const newRule: Rule = {
      id: `rule-${Date.now()}`,
      name: body.name,
      description: body.description || '',
      fileTypes: body.fileTypes || ['excel'],
      tableLocator: body.tableLocator || { type: 'auto', value: '' },
      fieldMappings: body.fieldMappings || [],
      transformSteps: body.transformSteps || [],
      skuFieldMappings: body.skuFieldMappings || [],
      aggregationKey: body.aggregationKey,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const validation = validateRule(newRule);
    if (!validation.valid) {
      return NextResponse.json(
        { success: false, errors: validation.errors },
        { status: 400 }
      );
    }

    rules.push(newRule);

    return NextResponse.json({ success: true, data: newRule });
    
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '创建规则失败' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json() as { id: string } & RuleUpdateRequest;
    const { id, ...updates } = body;

    const index = rules.findIndex(r => r.id === id);
    if (index === -1) {
      return NextResponse.json(
        { success: false, error: '规则不存在' },
        { status: 404 }
      );
    }

    const updatedRule = {
      ...rules[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };

    const validation = validateRule(updatedRule);
    if (!validation.valid) {
      return NextResponse.json(
        { success: false, errors: validation.errors },
        { status: 400 }
      );
    }

    rules[index] = updatedRule;

    return NextResponse.json({ success: true, data: updatedRule });
    
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '更新规则失败' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const { id } = body;

    const index = rules.findIndex(r => r.id === id);
    if (index === -1) {
      return NextResponse.json(
        { success: false, error: '规则不存在' },
        { status: 404 }
      );
    }

    const deletedRule = rules[index];
    rules = rules.filter(r => r.id !== id);

    return NextResponse.json({ success: true, data: deletedRule });
    
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '删除规则失败' },
      { status: 500 }
    );
  }
}
