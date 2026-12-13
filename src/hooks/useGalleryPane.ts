import { useCallback, useEffect, useRef, type MutableRefObject } from "react";
import { Pane } from "tweakpane";
import type { GallerySettings } from "../data/galleryData";

interface TypedBindingApi {
  on: (event: "change", handler: () => void) => TypedBindingApi;
}

interface TypedButtonApi {
  on: (event: "click", handler: () => void) => TypedButtonApi;
}

interface TypedFolderApi {
  addBinding: <K extends keyof GallerySettings>(
    object: GallerySettings,
    key: K,
    params: {
      label?: string;
      min?: number;
      max?: number;
      step?: number;
    }
  ) => TypedBindingApi;
  addButton: (params: { title: string }) => TypedButtonApi;
}

interface TypedPaneApi extends TypedFolderApi {
  element: HTMLElement;
  dispose: () => void;
  addFolder: (params: { title: string; expanded?: boolean }) => TypedFolderApi;
}

export function applyGalleryCssVariables(settings: GallerySettings): void {
  const root = document.documentElement.style;

  root.setProperty("--border-radius", `${settings.borderRadius}px`);
  root.setProperty("--vignette-size", `${settings.itemVignetteSize}px`);
  root.setProperty("--hover-scale", `${settings.hoverScale}`);

  const strength = settings.vignetteStrength;
  const sizeRatio = Math.min(1, Math.max(0, settings.pageVignetteSize / 500));
  const innerStop = Math.round(72 - sizeRatio * 42);
  const midStop = Math.round(92 - sizeRatio * 26);

  root.setProperty("--vignette-strength", `${strength}`);
  root.setProperty("--vignette-inner-stop", `${innerStop}%`);
  root.setProperty("--vignette-mid-stop", `${midStop}%`);
}

interface UseGalleryPaneOptions {
  settingsRef: MutableRefObject<GallerySettings>;
  onLayoutChange: () => void;
  onResetView: () => void;
}

export function useGalleryPane({
  settingsRef,
  onLayoutChange,
  onResetView,
}: UseGalleryPaneOptions) {
  const paneRef = useRef<TypedPaneApi | null>(null);
  const onLayoutChangeRef = useRef(onLayoutChange);
  const onResetViewRef = useRef(onResetView);

  onLayoutChangeRef.current = onLayoutChange;
  onResetViewRef.current = onResetView;

  const togglePaneVisibility = useCallback(() => {
    const pane = paneRef.current;
    if (!pane) return;
    const element = pane.element;
    element.style.display = element.style.display === "none" ? "" : "none";
  }, []);

  useEffect(() => {
    const settings = settingsRef.current;
    applyGalleryCssVariables(settings);

    const pane = new Pane({
      title: "Gallery Settings",
      expanded: false,
    }) as unknown as TypedPaneApi;
    paneRef.current = pane;

    const paneElement = pane.element;
    paneElement.style.position = "fixed";
    paneElement.style.top = "10px";
    paneElement.style.right = "10px";
    paneElement.style.zIndex = "10001";

    const sizeFolder = pane.addFolder({
      title: "Item Sizes",
      expanded: false,
    });
    sizeFolder
      .addBinding(settings, "baseWidth", { min: 100, max: 600, step: 10 })
      .on("change", () => onLayoutChangeRef.current());
    sizeFolder
      .addBinding(settings, "smallHeight", { min: 100, max: 400, step: 10 })
      .on("change", () => onLayoutChangeRef.current());
    sizeFolder
      .addBinding(settings, "largeHeight", { min: 100, max: 600, step: 10 })
      .on("change", () => onLayoutChangeRef.current());

    const layoutFolder = pane.addFolder({
      title: "Layout",
      expanded: false,
    });
    layoutFolder
      .addBinding(settings, "itemGap", { min: 0, max: 100, step: 5 })
      .on("change", () => onLayoutChangeRef.current());
    layoutFolder
      .addBinding(settings, "bufferZone", { min: 0.5, max: 2.5, step: 0.5 })
      .on("change", () => onLayoutChangeRef.current());

    const styleFolder = pane.addFolder({
      title: "Style",
      expanded: false,
    });
    styleFolder
      .addBinding(settings, "borderRadius", { min: 0, max: 16, step: 1 })
      .on("change", () => applyGalleryCssVariables(settings));

    const itemVignetteFolder = pane.addFolder({
      title: "Item Vignette",
      expanded: false,
    });
    itemVignetteFolder
      .addBinding(settings, "itemVignetteSize", {
        label: "vignetteSize",
        min: 0,
        max: 50,
        step: 1,
      })
      .on("change", () => applyGalleryCssVariables(settings));

    const pageVignetteFolder = pane.addFolder({
      title: "Page Vignette",
      expanded: false,
    });
    pageVignetteFolder
      .addBinding(settings, "vignetteStrength", {
        min: 0,
        max: 1,
        step: 0.05,
      })
      .on("change", () => applyGalleryCssVariables(settings));
    pageVignetteFolder
      .addBinding(settings, "pageVignetteSize", {
        label: "vignetteSize",
        min: 0,
        max: 500,
        step: 10,
      })
      .on("change", () => applyGalleryCssVariables(settings));

    const overlayFolder = pane.addFolder({
      title: "Overlay Animation",
      expanded: false,
    });
    overlayFolder.addBinding(settings, "overlayOpacity", {
      min: 0,
      max: 1,
      step: 0.05,
    });
    overlayFolder.addBinding(settings, "overlayEaseDuration", {
      min: 0.2,
      max: 2,
      step: 0.1,
    });

    const animationFolder = pane.addFolder({
      title: "Animation",
      expanded: false,
    });
    animationFolder
      .addBinding(settings, "hoverScale", { min: 1, max: 1.5, step: 0.05 })
      .on("change", () => applyGalleryCssVariables(settings));
    animationFolder.addBinding(settings, "expandedScale", {
      min: 0.2,
      max: 0.8,
      step: 0.05,
    });
    animationFolder.addBinding(settings, "dragEase", {
      min: 0.01,
      max: 0.2,
      step: 0.01,
    });
    animationFolder.addBinding(settings, "momentumFactor", {
      min: 50,
      max: 500,
      step: 10,
    });
    animationFolder.addBinding(settings, "zoomDuration", {
      min: 0.2,
      max: 1.5,
      step: 0.1,
    });

    pane
      .addButton({
        title: "Reset View",
      })
      .on("click", () => {
        onResetViewRef.current();
      });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "h" || e.key === "H") {
        togglePaneVisibility();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      pane.dispose();
      paneRef.current = null;
    };
  }, [settingsRef, togglePaneVisibility]);

  return { togglePaneVisibility };
}
