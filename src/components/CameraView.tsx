import { useEffect, useCallback } from "react";
import { useCamera } from "../hooks/useCamera";

interface CameraViewProps {
  message: string;
  onMessageChange: (message: string) => void;
  onCapture: (imageData: string) => void;
}

function CameraView({ message, onMessageChange, onCapture }: CameraViewProps) {
  const {
    videoRef,
    canvasRef,
    isStreaming,
    error,
    startCamera,
    stopCamera,
    capturePhoto,
  } = useCamera();

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const handleCapture = useCallback(() => {
    const imageData = capturePhoto();
    if (imageData) {
      onCapture(imageData);
    }
  }, [capturePhoto, onCapture]);

  // Spacebar to capture
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only capture on spacebar when not typing in input
      if (e.code === "Space" && e.target === document.body && isStreaming) {
        e.preventDefault();
        handleCapture();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCapture, isStreaming]);

  return (
    <div className="h-full flex flex-col p-4 gap-4">
      {/* Camera Preview - takes most space */}
      <div className="flex-1 relative border border-border-gray overflow-hidden bg-card-black min-h-0">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover"
          style={{ transform: "scaleX(-1)" }}
        />
        {!isStreaming && !error && (
          <div className="absolute inset-0 flex items-center justify-center bg-card-black text-light-gray">
            <div className="flex items-center gap-2">
              <svg
                className="animate-spin h-5 w-5 text-accent-green"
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
              <span>Starting camera...</span>
            </div>
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-card-black text-light-gray p-4">
            <div className="text-center border border-border-gray p-6">
              <p className="font-bold text-pure-white mb-2">Camera Error</p>
              <p className="text-sm text-muted-gray mb-4">{error}</p>
              <button
                type="button"
                onClick={startCamera}
                className="px-4 py-2 border border-accent-green text-accent-green hover:bg-accent-green hover:text-deep-black transition-colors"
              >
                Retry
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hidden canvas for capturing */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Bottom controls - fixed height */}
      <div className="flex-shrink-0 flex items-center gap-4">
        {/* Message Input */}
        <div className="flex-1">
          <input
            id="message"
            type="text"
            value={message}
            onChange={(e) => onMessageChange(e.target.value)}
            placeholder="Add a message (or leave empty for date)"
            className="w-full px-4 py-3 bg-card-black border border-border-gray text-pure-white placeholder-muted-gray focus:border-accent-green focus:outline-none transition-colors text-sm"
            maxLength={50}
          />
        </div>

        {/* Capture Button */}
        <button
          id="capture-btn"
          type="button"
          onClick={handleCapture}
          disabled={!isStreaming}
          className="flex-shrink-0 flex items-center gap-2 px-6 py-3 bg-accent-green text-deep-black font-semibold hover:bg-accent-green-hover disabled:bg-border-gray disabled:text-muted-gray disabled:cursor-not-allowed transition-all"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
          Capture
        </button>
      </div>
    </div>
  );
}

export default CameraView;
