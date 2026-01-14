import { useState, useEffect, useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { PhotoInfo } from "../types";

interface GalleryProps {
  refreshTrigger?: number;
}

interface PhotoWithData extends PhotoInfo {
  imageData?: string;
}

function Gallery({ refreshTrigger }: GalleryProps) {
  const [photos, setPhotos] = useState<PhotoWithData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoWithData | null>(null);
  const [deletingPhoto, setDeletingPhoto] = useState<string | null>(null);

  const loadPhotos = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await invoke<PhotoInfo[]>("list_photos");
      
      const photosWithData = await Promise.all(
        result.map(async (photo) => {
          try {
            const imageData = await invoke<string>("get_photo_data", { 
              filename: photo.filename 
            });
            return { ...photo, imageData };
          } catch {
            return { ...photo, imageData: undefined };
          }
        })
      );
      
      setPhotos(photosWithData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPhotos();
  }, [loadPhotos]);

  useEffect(() => {
    if (refreshTrigger !== undefined) {
      loadPhotos();
    }
  }, [refreshTrigger, loadPhotos]);

  const handleDelete = async (photo: PhotoWithData) => {
    if (!confirm(`Delete ${photo.filename}?`)) {
      return;
    }

    setDeletingPhoto(photo.filename);

    try {
      await invoke("delete_photo", { filename: photo.filename });
      setPhotos((prev) => prev.filter((p) => p.filename !== photo.filename));
      if (selectedPhoto?.filename === photo.filename) {
        setSelectedPhoto(null);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      alert(`Failed to delete: ${errorMessage}`);
    } finally {
      setDeletingPhoto(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex items-center gap-2 text-light-gray">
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
          <span>Loading gallery...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <div className="text-center">
          <p className="font-bold text-pure-white">Error loading gallery</p>
          <p className="text-sm text-muted-gray">{error}</p>
        </div>
        <button
          type="button"
          onClick={loadPhotos}
          className="px-4 py-2 border border-accent-green text-accent-green hover:bg-accent-green hover:text-deep-black transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-gray">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-16 w-16 mb-4 text-border-gray"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1}
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
        <p className="text-lg font-medium text-off-white">No photos yet</p>
        <p className="text-sm">Take your first photo to see it here</p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col p-4 overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 flex justify-between items-center mb-4 border-b border-border-gray pb-3">
        <div>
          <h2 className="text-pure-white text-lg font-bold">Gallery</h2>
          <p className="text-muted-gray text-xs font-mono">
            {photos.length} {photos.length === 1 ? "photo" : "photos"}
          </p>
        </div>
        <button
          type="button"
          onClick={loadPhotos}
          className="px-3 py-1.5 text-sm border border-border-gray text-light-gray hover:border-light-gray hover:text-pure-white transition-colors"
        >
          Refresh
        </button>
      </div>

      {/* Photo Grid - scrollable */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {photos.map((photo) => (
          <button
            type="button"
            key={photo.filename}
            className="relative group text-left border border-border-gray bg-card-black hover:border-accent-green transition-colors"
            onClick={() => setSelectedPhoto(photo)}
          >
            <div className="p-2">
              {photo.imageData ? (
                <img
                  src={photo.imageData}
                  alt={`Polaroid from ${photo.created_at}`}
                  className="w-full aspect-[4/5] object-cover"
                />
              ) : (
                <div className="w-full aspect-[4/5] bg-deep-black flex items-center justify-center">
                  <span className="text-muted-gray text-xs">Failed to load</span>
                </div>
              )}
            </div>
            <div className="px-2 pb-2">
              <p className="text-[10px] text-muted-gray font-mono truncate">
                {photo.created_at}
              </p>
            </div>
            {/* Delete button on hover */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDelete(photo);
              }}
              disabled={deletingPhoto === photo.filename}
              className="absolute top-2 right-2 p-2 bg-deep-black border border-border-gray text-muted-gray opacity-0 group-hover:opacity-100 transition-opacity hover:border-red-500 hover:text-red-500 disabled:opacity-50"
              aria-label={`Delete ${photo.filename}`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </button>
        ))}
        </div>
      </div>

      {/* Lightbox Modal */}
      {selectedPhoto && selectedPhoto.imageData && (
        <dialog
          open
          className="fixed inset-0 bg-deep-black/95 flex items-center justify-center z-50 p-4 w-full h-full max-w-none max-h-none m-0"
          onClick={() => setSelectedPhoto(null)}
          onKeyDown={(e) => e.key === "Escape" && setSelectedPhoto(null)}
          aria-label="View full size polaroid"
        >
          <div className="relative max-w-3xl max-h-full">
            <img
              src={selectedPhoto.imageData}
              alt={`Full size polaroid from ${selectedPhoto.created_at}`}
              className="max-w-full max-h-[80vh] object-contain border border-border-gray"
            />
            <button
              type="button"
              onClick={() => setSelectedPhoto(null)}
              className="absolute -top-4 -right-4 p-2 bg-card-black border border-border-gray text-light-gray hover:border-accent-green hover:text-accent-green transition-colors"
              aria-label="Close"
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
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
            <div className="mt-4 text-center">
              <p className="font-mono text-accent-green">{selectedPhoto.filename}</p>
              <p className="text-sm text-muted-gray">{selectedPhoto.created_at}</p>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}

export default Gallery;
