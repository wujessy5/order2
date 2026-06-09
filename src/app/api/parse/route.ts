import { NextResponse } from 'next/server';
import { parseFile, parseExcelWithSheets } from '@/src/utils/fileParser';
import { extractOrderData } from '@/src/utils/llmService';
import { validateAllOrders } from '@/src/utils/validator';
import { executeRule, executeRuleForMultiSheet, defaultRules } from '@/src/utils/ruleEngine';
import * as XLSX from 'xlsx';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const ruleId = formData.get('ruleId') as string | null;
    
    if (!file) {
      return NextResponse.json(
        { success: false, error: '请选择要上传的文件' },
        { status: 400 }
      );
    }
    
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: `文件大小不能超过 ${MAX_FILE_SIZE / (1024 * 1024)}MB` },
        { status: 400 }
      );
    }
    
    const buffer = Buffer.from(await file.arrayBuffer());
    const parseResult = await parseFile(buffer, file.name);
    
    if (!parseResult.success) {
      return NextResponse.json(
        { success: false, error: parseResult.error },
        { status: 400 }
      );
    }
    
    let orders: any[];
    
    if (ruleId) {
      const rule = defaultRules.find(r => r.id === ruleId);
      
      if (rule) {
        const isExcel = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls');
        
        if (isExcel) {
          const sheetsResult = await parseExcelWithSheets(buffer);
          
          if (sheetsResult.success && sheetsResult.sheets.length > 1) {
            const ruleResult = executeRuleForMultiSheet(sheetsResult.sheets, rule);
            orders = ruleResult.success ? ruleResult.orders : [];
          } else if (sheetsResult.success && sheetsResult.sheets.length === 1) {
            const rawData = sheetsResult.sheets[0].data;
            const ruleResult = executeRule(rawData, rule);
            orders = ruleResult.success ? ruleResult.orders : [];
          } else {
            let rawData: string[][] = [];
            const workbook = XLSX.read(buffer, { type: 'buffer' });
            for (const sheetName of workbook.SheetNames) {
              const worksheet = workbook.Sheets[sheetName];
              const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
              rawData = rawData.concat(data as string[][]);
            }
            const ruleResult = executeRule(rawData, rule);
            orders = ruleResult.success ? ruleResult.orders : [];
          }
        } else {
          const rawData = parseResult.content.split('\n').map(line => line.split('\t'));
          const ruleResult = executeRule(rawData, rule);
          orders = ruleResult.success ? ruleResult.orders : [];
        }
      } else {
        const llmResult = await extractOrderData(parseResult.content);
        orders = llmResult.success ? llmResult.orders : [];
      }
    } else {
      const llmResult = await extractOrderData(parseResult.content);
      orders = llmResult.success ? llmResult.orders : [];
    }
    
    const validatedOrders = validateAllOrders(orders);
    
    return NextResponse.json({
      success: true,
      orders: validatedOrders,
      rawContent: parseResult.content
    });
    
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '服务器错误' },
      { status: 500 }
    );
  }
}
