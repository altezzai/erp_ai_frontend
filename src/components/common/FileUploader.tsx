import React, { useRef } from 'react';
import { UploadCloud } from 'lucide-react';

export interface FileUploaderProps {
  accept?: string;
  label?: string;
  helperText?: string;
  isLoading?: boolean;
  onFileSelect: (file: File) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  accept,
  label = 'Upload file',
  helperText = 'Max size 5MB',
  isLoading,
  onFileSelect,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onFileSelect(file);
            e.target.value = '';
          }
        }}
      />
      <button
        type="button"
        disabled={isLoading}
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-5 text-sm text-[#788096] transition hover:border-[#635BDB]/50 hover:bg-[#F1F0FE]/40 hover:text-[#635BDB] disabled:opacity-50"
      >
        <UploadCloud className="h-5 w-5" />
        <div className="text-left">
          <p className="font-medium text-[#20243A]">{isLoading ? 'Uploading...' : label}</p>
          <p className="text-xs text-[#788096]">{helperText}</p>
        </div>
      </button>
    </div>
  );
};
