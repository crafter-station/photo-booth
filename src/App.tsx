import { useState, useCallback, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import CameraView from "./components/CameraView";
import PhotoPreview from "./components/PhotoPreview";
import Gallery from "./components/Gallery";
import type { AppView, PhotoInfo } from "./types";

type CameraState = "capture" | "preview";

function App() {
  const [view, setView] = useState<AppView>("camera");
  const [cameraState, setCameraState] = useState<CameraState>("capture");
  const [message, setMessage] = useState("");
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [galleryRefresh, setGalleryRefresh] = useState(0);
  const [photoCount, setPhotoCount] = useState(0);

  const loadPhotoCount = useCallback(async () => {
    try {
      const photos = await invoke<PhotoInfo[]>("list_photos");
      setPhotoCount(photos.length);
    } catch {
      setPhotoCount(0);
    }
  }, []);

  // Load photo count on mount
  useEffect(() => {
    loadPhotoCount();
  }, [loadPhotoCount]);

  const handleCapture = useCallback((imageData: string) => {
    setCapturedImage(imageData);
    setCameraState("preview");
  }, []);

  const handleRetake = useCallback(() => {
    setCapturedImage(null);
    setCameraState("capture");
  }, []);

  const handleSaved = useCallback((photo: PhotoInfo) => {
    console.log("Photo saved:", photo);
    setCapturedImage(null);
    setCameraState("capture");
    setMessage("");
    setGalleryRefresh((prev) => prev + 1);
    setPhotoCount((prev) => prev + 1);
  }, []);

  return (
    <div className="h-screen bg-deep-black flex flex-col overflow-hidden">
      {/* Header */}
      <header className="border-b border-border-gray flex-shrink-0">
        <div className="max-w-4xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-accent-green"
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
            <span className="text-pure-white font-bold text-sm">photo booth</span>
          </div>

          {/* Tab Navigation */}
          <nav className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setView("camera")}
              className={`px-4 py-2 text-sm font-medium transition-colors ${
                view === "camera"
                  ? "text-pure-white"
                  : "text-muted-gray hover:text-light-gray"
              }`}
            >
              Camera
            </button>
            <button
              type="button"
              onClick={() => setView("gallery")}
              className={`px-4 py-2 text-sm font-medium transition-colors flex items-center gap-2 ${
                view === "gallery"
                  ? "text-pure-white"
                  : "text-muted-gray hover:text-light-gray"
              }`}
            >
              Gallery
              {photoCount > 0 && (
                <span className="px-1.5 py-0.5 text-xs font-mono bg-card-black border border-border-gray text-light-gray">
                  {photoCount}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden">
        {view === "camera" && (
          <>
            {cameraState === "capture" && (
              <CameraView
                message={message}
                onMessageChange={setMessage}
                onCapture={handleCapture}
              />
            )}
            {cameraState === "preview" && capturedImage && (
              <PhotoPreview
                imageData={capturedImage}
                message={message}
                onRetake={handleRetake}
                onSaved={handleSaved}
              />
            )}
          </>
        )}
        {view === "gallery" && <Gallery refreshTrigger={galleryRefresh} />}
      </main>
    </div>
  );
}

export default App;
