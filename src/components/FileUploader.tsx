import { useState, useCallback } from 'react';
import { Upload, FileText, Loader2 } from 'lucide-react';

interface FileUploaderProps {
  onFileSelect: (file: File) => void;
  isLoading: boolean;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export default function FileUploader({ onFileSelect, isLoading }: FileUploaderProps) {
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.size > MAX_FILE_SIZE) {
        setError(`文件大小不能超过 ${MAX_FILE_SIZE / (1024 * 1024)}MB`);
        setTimeout(() => setError(null), 5000);
        return;
      }
      setError(null);
      onFileSelect(file);
    }
  }, [onFileSelect]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.size > MAX_FILE_SIZE) {
        setError(`文件大小不能超过 ${MAX_FILE_SIZE / (1024 * 1024)}MB`);
        setTimeout(() => setError(null), 5000);
        return;
      }
      setError(null);
      onFileSelect(file);
    }
  }, [onFileSelect]);

  const allowedTypes = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 
                       'application/vnd.ms-excel',
                       'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                       'application/pdf'];

  return (
    <div
      className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 cursor-pointer ${
        dragOver
          ? 'border-primary-500 bg-primary-500/5'
          : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
      } ${isLoading ? 'pointer-events-none opacity-50' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        type="file"
        accept=".xlsx,.xls,.docx,.pdf"
        className="hidden"
        onChange={handleFileChange}
        id="file-upload"
      />
      <label htmlFor="file-upload" className="cursor-pointer">
        <div className="flex flex-col items-center gap-4">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center ${
            dragOver ? 'bg-primary-500 text-white' : 'bg-primary-50 text-primary-500'
          }`}>
            {isLoading ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : (
              <Upload className="w-8 h-8" />
            )}
          </div>
          <div>
            <p className="text-lg font-medium text-gray-800">
              {isLoading ? '正在解析文件...' : '拖拽文件到此处上传'}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              支持 Excel (.xlsx/.xls)、Word (.docx)、PDF 格式
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <FileText className="w-4 h-4" />
            <span>或点击选择文件</span>
          </div>
          {error && (
            <p className="text-sm text-red-500 mt-2">{error}</p>
          )}
        </div>
      </label>
    </div>
  );
}
