import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import { ParsingResult, FileType } from '@/src/types';

export interface SheetData {
  name: string;
  data: string[][];
}

export async function parseFile(file: Buffer, filename: string): Promise<ParsingResult> {
  const fileType = detectFileType(filename);
  
  try {
    switch (fileType) {
      case 'excel':
        return await parseExcel(file);
      case 'word':
        return await parseWord(file);
      case 'pdf':
        return await parsePdf(file);
      default:
        return { success: false, content: '', error: '不支持的文件格式' };
    }
  } catch (error) {
    return {
      success: false,
      content: '',
      error: error instanceof Error ? error.message : '文件解析失败'
    };
  }
}

export async function parseExcelWithSheets(file: Buffer): Promise<{ success: boolean; sheets: SheetData[]; error?: string }> {
  try {
    const workbook = XLSX.read(file, { type: 'buffer' });
    const sheets: SheetData[] = [];
    
    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      sheets.push({
        name: sheetName,
        data: data as string[][]
      });
    }
    
    return { success: true, sheets };
  } catch (error) {
    return { 
      success: false, 
      sheets: [], 
      error: error instanceof Error ? error.message : 'Excel解析失败' 
    };
  }
}

function detectFileType(filename: string): FileType | 'unknown' {
  const lowerName = filename.toLowerCase();
  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
    return 'excel';
  }
  if (lowerName.endsWith('.docx')) {
    return 'word';
  }
  if (lowerName.endsWith('.pdf')) {
    return 'pdf';
  }
  return 'unknown';
}

async function parseExcel(file: Buffer): Promise<ParsingResult> {
  const workbook = XLSX.read(file, { type: 'buffer' });
  let content = '';
  
  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    content += `=== Sheet: ${sheetName} ===\n`;
    for (const row of data as string[][]) {
      content += row.map(cell => String(cell ?? '')).join('\t') + '\n';
    }
    content += '\n';
  }
  
  return { success: true, content };
}

async function parseWord(file: Buffer): Promise<ParsingResult> {
  const result = await mammoth.extractRawText({ buffer: file });
  return { success: true, content: result.value };
}

async function parsePdf(file: Buffer): Promise<ParsingResult> {
  const data = await pdfParse(file);
  return { success: true, content: data.text };
}
