import { NextResponse } from 'next/server';
import { Rule, RulePreviewResult } from '@/src/types';
import { executeRule } from '@/src/utils/ruleEngine';
import * as XLSX from 'xlsx';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { fileBase64, rule } = body;

    if (!fileBase64 || !rule) {
      return NextResponse.json(
        { success: false, error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(fileBase64, 'base64');
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    
    let rawData: string[][] = [];
    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      rawData = rawData.concat(data as string[][]);
    }

    const result: RulePreviewResult = executeRule(rawData, rule as Rule);

    return NextResponse.json({ success: true, data: result });
    
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '预览失败' },
      { status: 500 }
    );
  }
}
