import { useCallback, useRef } from "react";
import { Footer } from "./components/Footer";
import {
  InfiniteGallery,
  type InfiniteGalleryHandle,
} from "./components/InfiniteGallery";
import { PageVignette } from "./components/PageVignette";
import { DEFAULT_SETTINGS, type GallerySettings } from "./data/galleryData";
import { useGalleryPane } from "./hooks/useGalleryPane";

export default function App() {
  const settingsRef = useRef<GallerySettings>({ ...DEFAULT_SETTINGS });
  const galleryRef = useRef<InfiniteGalleryHandle | null>(null);

  const handleLayoutChange = useCallback(() => {
    galleryRef.current?.refreshLayout();
  }, []);

  const handleResetView = useCallback(() => {
    galleryRef.current?.resetView();
  }, []);

  const { togglePaneVisibility } = useGalleryPane({
    settingsRef,
    onLayoutChange: handleLayoutChange,
    onResetView: handleResetView,
  });

  return (
    <main>
      <Footer onTogglePane={togglePaneVisibility} />
      <InfiniteGallery
        ref={galleryRef}
        settingsRef={settingsRef}
        activeCategory="all"
      />
      <PageVignette />
    </main>
  );
}
