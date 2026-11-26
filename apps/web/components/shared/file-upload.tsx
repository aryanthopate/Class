"use client";

import { useRef, useState } from "react";
import { UploadCloud, FileVideo, RotateCcw, X, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FileUpload({
  accept = "video/mp4,video/webm,video/quicktime",
  maxSizeBytes = 4 * 1024 * 1024 * 1024,
  progress = 0,
  status = "idle",
  errorMessage,
  selectedFileName,
  onSelectFile,
  onRetry,
  onAbort,
}: {
  accept?: string;
  maxSizeBytes?: number;
  progress?: number;
  status?: "idle" | "uploading" | "completed" | "error";
  errorMessage?: string;
  selectedFileName?: string | null;
  onSelectFile: (file: File) => void;
  onRetry?: () => void;
  onAbort?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (file.size > maxSizeBytes) {
      return;
    }
    onSelectFile(file);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={cn(
        "rounded-lg border-2 border-dashed p-6 text-center transition-colors",
        dragOver ? "border-primary bg-secondary/50" : "border-border bg-card",
        status === "error" && "border-red-300 bg-red-50/40 dark:border-red-900"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {status === "idle" && (
        <div className="flex flex-col items-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-secondary text-primary">
            <UploadCloud className="size-6" />
          </div>
          <p className="text-sm font-medium text-foreground">
            {selectedFileName ?? "Drag & drop lecture recording here"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            MP4, WebM, MOV up to 4 GB · Resumable multipart upload
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => inputRef.current?.click()}
          >
            Choose file
          </Button>
        </div>
      )}

      {status === "uploading" && (
        <div className="space-y-3 text-left">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileVideo className="size-4 shrink-0 text-primary" />
              <span className="truncate text-xs font-medium text-foreground">
                {selectedFileName ?? "Uploading recording..."}
              </span>
            </div>
            <span className="text-xs font-semibold tabular-nums text-primary">
              {Math.round(progress)}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
          {onAbort && (
            <div className="flex justify-end">
              <Button type="button" variant="ghost" size="xs" onClick={onAbort}>
                <X className="size-3.5" />
                Cancel upload
              </Button>
            </div>
          )}
        </div>
      )}

      {status === "completed" && (
        <div className="flex flex-col items-center gap-2">
          <CheckCircle2 className="size-7 text-[#16A36A]" />
          <p className="text-sm font-medium text-foreground">
            Upload complete{selectedFileName ? `: ${selectedFileName}` : ""}
          </p>
        </div>
      )}

      {status === "error" && (
        <div className="flex flex-col items-center gap-2">
          <AlertCircle className="size-7 text-[#DC5353]" />
          <p className="text-sm font-medium text-foreground">Upload interrupted</p>
          {errorMessage && (
            <p className="text-xs text-muted-foreground">{errorMessage}</p>
          )}
          {onRetry && (
            <Button type="button" variant="outline" size="sm" onClick={onRetry} className="mt-2">
              <RotateCcw className="size-3.5" />
              Resume / Retry
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
