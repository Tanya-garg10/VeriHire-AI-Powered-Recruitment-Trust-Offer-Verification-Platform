import React, { useState } from 'react';
import { motion } from 'motion/react';
import { FileUp, FileCheck2, Fingerprint, ScanLine } from 'lucide-react';

interface DocumentUploaderProps {
  fileName: string;
  localHash: string;
  uploadProgress: number;
  onFileSelected: (file: File) => void;
}

export const DocumentUploader: React.FC<DocumentUploaderProps> = ({
  fileName,
  localHash,
  uploadProgress,
  onFileSelected,
}) => {
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`relative overflow-hidden block rounded-md border-2 border-dashed p-7 text-center cursor-pointer transition-all duration-150 ${
        dragging
          ? 'border-[#345BFF] bg-[#DCD6FF]/45 shadow-[4px_4px_0px_#345BFF]'
          : fileName
            ? 'border-[#111A35] bg-[#C5F36A]/35 shadow-[3px_3px_0px_#111A35]'
            : 'border-[#111A35]/45 bg-[#F5F3EA] hover:border-[#111A35] hover:bg-[#DCD6FF]/25'
      }`}
    >
      <input
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.txt"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFileSelected(f);
        }}
        className="hidden"
      />
      <motion.div
        animate={{ y: dragging ? -3 : 0 }}
        transition={{ duration: 0.15 }}
        className="relative z-10 flex flex-col items-center gap-2.5"
      >
        <div
          className={`w-12 h-12 rounded-sm border border-[#111A35] flex items-center justify-center shadow-[2px_2px_0px_#111A35] ${
            fileName ? 'bg-[#C5F36A] text-[#111A35]' : 'bg-[#111A35] text-[#C5F36A]'
          }`}
        >
          {fileName ? <FileCheck2 className="w-5 h-5" /> : <FileUp className="w-5 h-5" />}
        </div>
        <div className="text-sm font-display font-bold text-[#111A35]">
          {fileName ? fileName : 'Drop offer letter here, or click to browse'}
        </div>
        <div className="text-xs text-[#111A35]/70 flex items-center gap-1.5">
          <ScanLine className="w-3.5 h-3.5 text-[#345BFF]" />
          <span>Supports PDF, PNG, JPG, and TXT up to 15 MB · Client-side SHA-256</span>
        </div>

        {localHash && (
          <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-sm bg-[#FFFFFF] border border-[#111A35] font-mono text-[11px] font-semibold text-[#111A35] tabular-nums">
            <Fingerprint className="w-3.5 h-3.5 text-[#345BFF] shrink-0" />
            <span>SHA-256: {localHash.slice(0, 22)}...</span>
          </div>
        )}

        {uploadProgress > 0 && uploadProgress < 100 && (
          <div className="w-full max-w-xs mt-2 space-y-1">
            <div className="h-2 rounded-sm bg-[#FFFFFF] border border-[#111A35] overflow-hidden">
              <div
                className="h-full bg-[#345BFF] transition-all duration-200"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
            <div className="text-[11px] font-mono font-semibold text-[#111A35] tabular-nums">
              {uploadProgress}% prepared
            </div>
          </div>
        )}
      </motion.div>
    </label>
  );
};
