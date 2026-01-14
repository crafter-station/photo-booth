import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { PhotoInfo } from "../types";

interface ProcessedPhoto {
  image_data: string;
  message: string;
}

interface PhotoPreviewProps {
  imageData: string;
  message: string;
  onRetake: () => void;
  onSaved: (photo: PhotoInfo) => void;
}

function PhotoPreview({ imageData, message, onRetake, onSaved }: PhotoPreviewProps) {
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function processPhoto() {
      setIsProcessing(true);
      setError(null);

      try {
        const result = await invoke<ProcessedPhoto>("process_photo", {
          imageData,
          message,
        });
        setProcessedImage(result.image_data);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        setError(`Failed to process photo: ${errorMessage}`);
      } finally {
        setIsProcessing(false);
      }
    }

    processPhoto();
  }, [imageData, message]);

  const handleSave = async () => {
    if (!processedImage) return;

    setIsSaving(true);
    setError(null);

    try {
      const result = await invoke<PhotoInfo>("save_processed_photo", {
        imageData: processedImage,
      });
      onSaved(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="h-full flex flex-col p-4 gap-4">
      {/* Preview area - takes most space */}
      <div className="flex-1 flex items-center justify-center border border-border-gray bg-card-black min-h-0 overflow-hidden">
        {/* Processing State */}
        {isProcessing && (
          <div className="flex flex-col items-center gap-4">
            <svg
              className="animate-spin h-8 w-8 text-accent-green"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <p className="text-light-gray">Processing image...</p>
          </div>
        )}

        {/* Processed Photo Preview */}
        {!isProcessing && processedImage && (
          <img
            src={processedImage}
            alt="Polaroid preview"
            className="max-w-full max-h-full object-contain p-4"
          />
        )}

        {/* Error Message */}
        {error && !isProcessing && (
          <div className="text-center p-6">
            <p className="font-bold text-pure-white mb-1">Error</p>
            <p className="text-sm text-muted-gray">{error}</p>
          </div>
        )}
      </div>

      {/* Action Buttons - fixed height */}
      <div className="flex-shrink-0 flex justify-center gap-4">
        <button
          type="button"
          onClick={onRetake}
          disabled={isSaving || isProcessing}
          className="px-6 py-3 border border-border-gray text-light-gray font-medium hover:border-light-gray hover:text-pure-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          Retake
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving || isProcessing || !processedImage}
          className="px-6 py-3 bg-accent-green text-deep-black font-semibold hover:bg-accent-green-hover disabled:bg-border-gray disabled:text-muted-gray disabled:cursor-not-allowed transition-all flex items-center gap-2"
        >
          {isSaving ? (
            <>
              <svg
                className="animate-spin h-5 w-5"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              Saving...
            </>
          ) : (
            <>
              <span>→</span>
              Save
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default PhotoPreview;
