import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  forwardRef,
  type MutableRefObject,
} from "react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import SplitType from "split-type";
import {
  GRID_COLUMNS,
  PORTFOLIO_ITEMS,
  type GallerySettings,
  type OptimizedPortfolioItem,
  type PortfolioCategory,
} from "../data/galleryData";
import {
  GalleryItemTile,
  getCachedAspectRatio,
  type GridTileSpec,
} from "./GalleryItemTile";

gsap.registerPlugin(CustomEase);
CustomEase.create("hop", "0.9, 0, 0.1, 1");

export interface InfiniteGalleryHandle {
  resetView: () => void;
  focusCell: (col: number, row: number) => void;
  refreshLayout: () => void;
}

interface InfiniteGalleryProps {
  settingsRef: MutableRefObject<GallerySettings>;
  activeCategory: PortfolioCategory;
}

interface ExpandedItemState {
  id: string;
  item: OptimizedPortfolioItem;
  numberLabel: string;
  originRect: DOMRect;
  originWidth: number;
  originHeight: number;
}

interface BoundsKey {
  startCol: number;
  endCol: number;
  startRow: number;
  endRow: number;
  layoutVersion: number;
}

const EXPANDED_OFFSET_Y = -44;

function getExpandedDimensions(
  expandedScale: number,
  originWidth: number,
  originHeight: number,
  itemId: string
): { targetWidth: number; targetHeight: number; captionTop: number } {
  const cachedRatio = getCachedAspectRatio(itemId);
  const ratio =
    cachedRatio && cachedRatio > 0
      ? cachedRatio
      : originWidth / Math.max(1, originHeight);

  let targetWidth = Math.min(
    window.innerWidth * expandedScale,
    window.innerWidth * 0.88
  );
  let targetHeight = targetWidth / ratio;

  const maxHeight = window.innerHeight * 0.62;
  if (targetHeight > maxHeight) {
    targetHeight = maxHeight;
    targetWidth = targetHeight * ratio;
  }

  const captionTop = Math.round(
    window.innerHeight / 2 + EXPANDED_OFFSET_Y + targetHeight / 2 + 20
  );

  return { targetWidth, targetHeight, captionTop };
}

function buildVisibleTiles(
  bounds: BoundsKey,
  settings: GallerySettings,
  items: OptimizedPortfolioItem[]
): GridTileSpec[] {
  if (items.length === 0) return [];

  const maxHeight = Math.max(settings.smallHeight, settings.largeHeight);
  const itemSizes = [
    { width: settings.baseWidth, height: settings.smallHeight },
    { width: settings.baseWidth, height: settings.largeHeight },
  ];
  const cellWidth = settings.baseWidth + settings.itemGap;
  const cellHeight = maxHeight + settings.itemGap;
  const itemCount = items.length;

  const tiles: GridTileSpec[] = [];
  for (let row = bounds.startRow; row <= bounds.endRow; row++) {
    for (let col = bounds.startCol; col <= bounds.endCol; col++) {
      const sizeIndex = Math.abs((row * GRID_COLUMNS + col) % itemSizes.length);
      const itemSize = itemSizes[sizeIndex];
      const itemNum = Math.abs((row * GRID_COLUMNS + col) % itemCount);
      const item = items[itemNum];

      tiles.push({
        id: `${col},${row}`,
        col,
        row,
        x: col * cellWidth,
        y: row * cellHeight,
        width: itemSize.width,
        height: itemSize.height,
        maxHeight,
        itemNum,
        numberLabel: `#${(itemNum + 1).toString().padStart(5, "0")}`,
        item,
      });
    }
  }
  return tiles;
}

function computeGridBounds(
  currentX: number,
  currentY: number,
  settings: GallerySettings,
  layoutVersion: number
): BoundsKey {
  const cellWidth = settings.baseWidth + settings.itemGap;
  const cellHeight =
    Math.max(settings.smallHeight, settings.largeHeight) + settings.itemGap;
  const marginX = window.innerWidth * settings.bufferZone * 0.5;
  const marginY = window.innerHeight * settings.bufferZone * 0.5;

  return {
    startCol: Math.floor((-currentX - marginX) / cellWidth),
    endCol: Math.ceil((-currentX + window.innerWidth + marginX) / cellWidth),
    startRow: Math.floor((-currentY - marginY) / cellHeight),
    endRow: Math.ceil((-currentY + window.innerHeight + marginY) / cellHeight),
    layoutVersion,
  };
}

export const InfiniteGallery = forwardRef<
  InfiniteGalleryHandle,
  InfiniteGalleryProps
>(function InfiniteGallery({ settingsRef, activeCategory }, ref) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const projectTitleRef = useRef<HTMLParagraphElement | null>(null);
  const expandedElRef = useRef<HTMLDivElement | null>(null);
  const expandedMetaRef = useRef<HTMLDivElement | null>(null);
  const captionStackRef = useRef<HTMLDivElement | null>(null);

  const filteredItems = useMemo(() => {
    if (activeCategory === "all") return PORTFOLIO_ITEMS;
    return PORTFOLIO_ITEMS.filter((item) => item.category === activeCategory);
  }, [activeCategory]);

  const filteredItemsRef = useRef(filteredItems);
  filteredItemsRef.current = filteredItems;

  const targetXRef = useRef(0);
  const targetYRef = useRef(0);
  const currentXRef = useRef(0);
  const currentYRef = useRef(0);
  const lastXRef = useRef(0);
  const lastYRef = useRef(0);
  const lastUpdateTimeRef = useRef(0);

  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const dragVelocityXRef = useRef(0);
  const dragVelocityYRef = useRef(0);
  const lastDragTimeRef = useRef(0);
  const mouseHasMovedRef = useRef(false);
  const canDragRef = useRef(true);
  const isClosingRef = useRef(false);

  const layoutVersionRef = useRef(0);
  const boundsRef = useRef<BoundsKey>(
    computeGridBounds(0, 0, settingsRef.current, 0)
  );
  const [tiles, setTiles] = useState<GridTileSpec[]>(() =>
    buildVisibleTiles(boundsRef.current, settingsRef.current, filteredItems)
  );

  const [isDraggingUi, setIsDraggingUi] = useState(false);
  const [expandedItem, setExpandedItem] = useState<ExpandedItemState | null>(
    null
  );
  const [activeMediaSrc, setActiveMediaSrc] = useState<string | null>(null);
  const [videoReady, setVideoReady] = useState(false);

  const overlayAnimRef = useRef<gsap.core.Tween | null>(null);
  const titleSplitRef = useRef<SplitType | null>(null);
  const delayedTitleCallRef = useRef<gsap.core.Tween | null>(null);

  const syncVisibleTiles = useCallback(
    (force = false) => {
      const nextBounds = computeGridBounds(
        currentXRef.current,
        currentYRef.current,
        settingsRef.current,
        layoutVersionRef.current
      );
      const prev = boundsRef.current;
      if (
        force ||
        nextBounds.startCol !== prev.startCol ||
        nextBounds.endCol !== prev.endCol ||
        nextBounds.startRow !== prev.startRow ||
        nextBounds.endRow !== prev.endRow ||
        nextBounds.layoutVersion !== prev.layoutVersion
      ) {
        boundsRef.current = nextBounds;
        setTiles(
          buildVisibleTiles(
            nextBounds,
            settingsRef.current,
            filteredItemsRef.current
          )
        );
      }
    },
    [settingsRef]
  );

  useEffect(() => {
    targetXRef.current = 0;
    targetYRef.current = 0;
    currentXRef.current = 0;
    currentYRef.current = 0;
    lastXRef.current = 0;
    lastYRef.current = 0;
    if (canvasRef.current) {
      canvasRef.current.style.transform = "translate3d(0px, 0px, 0)";
    }
    layoutVersionRef.current += 1;
    syncVisibleTiles(true);
  }, [activeCategory, syncVisibleTiles]);

  const animateOverlayIn = useCallback(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    if (overlayAnimRef.current) overlayAnimRef.current.kill();
    overlayAnimRef.current = gsap.to(overlay, {
      opacity: settingsRef.current.overlayOpacity,
      duration: settingsRef.current.overlayEaseDuration,
      ease: "power2.inOut",
      overwrite: true,
    });
  }, [settingsRef]);

  const animateOverlayOut = useCallback(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    if (overlayAnimRef.current) overlayAnimRef.current.kill();
    overlayAnimRef.current = gsap.to(overlay, {
      opacity: 0,
      duration: settingsRef.current.overlayEaseDuration,
      ease: "power2.inOut",
    });
  }, [settingsRef]);

  const closeExpandedItem = useCallback(() => {
    if (!expandedItem || !expandedElRef.current || isClosingRef.current) return;
    isClosingRef.current = true;

    if (delayedTitleCallRef.current) {
      delayedTitleCallRef.current.kill();
      delayedTitleCallRef.current = null;
    }

    if (titleSplitRef.current?.words) {
      gsap.to(titleSplitRef.current.words, {
        y: "-100%",
        opacity: 0,
        duration: 0.6,
        stagger: 0.05,
        ease: "power3.out",
      });
    }

    if (expandedMetaRef.current) {
      gsap.to(expandedMetaRef.current, {
        opacity: 0,
        y: -8,
        duration: 0.3,
        ease: "power2.out",
      });
    }

    animateOverlayOut();

    const activeId = expandedItem.id;
    const settings = settingsRef.current;

    document.querySelectorAll<HTMLElement>(".item").forEach((el) => {
      if (el.id !== activeId) {
        gsap.to(el, {
          opacity: 1,
          duration: settings.overlayEaseDuration,
          delay: 0.3,
          ease: "power2.inOut",
        });
      }
    });

    const originalItem = document.getElementById(activeId);
    if (originalItem) {
      const captionEl = originalItem.querySelector<HTMLElement>(".item-caption");
      if (captionEl) captionEl.style.opacity = "0";
    }

    const { originRect, originWidth, originHeight } = expandedItem;

    gsap.to(expandedElRef.current, {
      width: originWidth,
      height: originHeight,
      xPercent: -50,
      yPercent: -50,
      x: originRect.left + originWidth / 2 - window.innerWidth / 2,
      y: originRect.top + originHeight / 2 - window.innerHeight / 2,
      duration: settings.zoomDuration,
      ease: "hop",
      onComplete: () => {
        if (originalItem) {
          const captionElement =
            originalItem.querySelector<HTMLElement>(".item-caption");
          if (captionElement) {
            const captionClone = document.createElement("div");
            captionClone.className = "caption-clone";
            captionClone.innerHTML = captionElement.innerHTML;

            const captionRect = captionElement.getBoundingClientRect();
            captionClone.style.position = "fixed";
            captionClone.style.left = `${captionRect.left}px`;
            captionClone.style.bottom = `${
              window.innerHeight - captionRect.bottom
            }px`;
            captionClone.style.width = `${captionRect.width}px`;
            captionClone.style.padding = "10px";
            captionClone.style.zIndex = "10002";
            document.body.appendChild(captionClone);

            const nameClone =
              captionClone.querySelector<HTMLElement>(".item-name");
            const numberClone =
              captionClone.querySelector<HTMLElement>(".item-number");

            if (nameClone && numberClone) {
              nameClone.style.overflow = "hidden";
              numberClone.style.overflow = "hidden";

              const nameCloneSplit = new SplitType(nameClone, {
                types: "words",
              });
              const numberCloneSplit = new SplitType(numberClone, {
                types: "words",
              });

              gsap.set(nameCloneSplit.words, { y: "100%", opacity: 0 });
              gsap.set(numberCloneSplit.words, { y: "100%", opacity: 0 });

              gsap.to(nameCloneSplit.words, {
                y: "0%",
                opacity: 1,
                duration: 0.7,
                stagger: 0.03,
                ease: "power3.out",
              });
              gsap.to(numberCloneSplit.words, {
                y: "0%",
                opacity: 1,
                duration: 0.7,
                stagger: 0.02,
                delay: 0.05,
                ease: "power3.out",
                onComplete: () => {
                  captionElement.style.opacity = "1";
                  if (captionClone.parentNode) {
                    document.body.removeChild(captionClone);
                  }
                },
              });
            } else {
              captionElement.style.opacity = "1";
              if (captionClone.parentNode) {
                document.body.removeChild(captionClone);
              }
            }
          }
          originalItem.style.visibility = "visible";
        }

        if (titleSplitRef.current) {
          titleSplitRef.current.revert();
          titleSplitRef.current = null;
        }
        if (projectTitleRef.current) {
          projectTitleRef.current.textContent = "";
        }

        setExpandedItem(null);
        setActiveMediaSrc(null);
        setVideoReady(false);
        canDragRef.current = true;
        isClosingRef.current = false;
        dragVelocityXRef.current = 0;
        dragVelocityYRef.current = 0;
      },
    });
  }, [animateOverlayOut, expandedItem, settingsRef]);

  useImperativeHandle(
    ref,
    () => ({
      resetView: () => {
        if (expandedItem) {
          closeExpandedItem();
        }
        targetXRef.current = 0;
        targetYRef.current = 0;
      },
      focusCell: (col: number, row: number) => {
        if (expandedItem) {
          closeExpandedItem();
        }
        const settings = settingsRef.current;
        const cellWidth = settings.baseWidth + settings.itemGap;
        const cellHeight =
          Math.max(settings.smallHeight, settings.largeHeight) +
          settings.itemGap;
        const sizeIndex = Math.abs((row * GRID_COLUMNS + col) % 2);
        const itemHeight =
          sizeIndex === 0 ? settings.smallHeight : settings.largeHeight;

        targetXRef.current =
          window.innerWidth / 2 - (col * cellWidth + settings.baseWidth / 2);
        targetYRef.current =
          window.innerHeight / 2 - (row * cellHeight + itemHeight / 2);
      },
      refreshLayout: () => {
        layoutVersionRef.current += 1;
        syncVisibleTiles(true);
      },
    }),
    [closeExpandedItem, expandedItem, settingsRef, syncVisibleTiles]
  );

  // Preload high-res image (and optional animated WebP) on demand when expanded
  useEffect(() => {
    if (!expandedItem) return;
    let cancelled = false;
    setVideoReady(false);

    const fullImg = new Image();
    fullImg.src = expandedItem.item.fullUrl;
    fullImg.onload = () => {
      if (!cancelled) {
        setActiveMediaSrc(expandedItem.item.fullUrl);
        if (
          expandedItem.item.optimizedGifUrl &&
          !expandedItem.item.optimizedVideoUrl
        ) {
          const gifImg = new Image();
          gifImg.src = expandedItem.item.optimizedGifUrl;
          gifImg.onload = () => {
            if (!cancelled && expandedItem.item.optimizedGifUrl) {
              setActiveMediaSrc(expandedItem.item.optimizedGifUrl);
            }
          };
        }
      }
    };

    return () => {
      cancelled = true;
    };
  }, [expandedItem]);

  useLayoutEffect(() => {
    if (!expandedItem || !expandedElRef.current) return;

    const settings = settingsRef.current;
    const { originRect, originWidth, originHeight, item } = expandedItem;

    if (projectTitleRef.current) {
      if (titleSplitRef.current) titleSplitRef.current.revert();
      projectTitleRef.current.textContent = item.title;
      titleSplitRef.current = new SplitType(projectTitleRef.current, {
        types: "words",
      });
      gsap.set(titleSplitRef.current.words, { y: "100%", opacity: 0 });
    }

    const { targetWidth, targetHeight, captionTop } = getExpandedDimensions(
      settings.expandedScale,
      originWidth,
      originHeight,
      item.id
    );

    if (captionStackRef.current) {
      captionStackRef.current.style.top = `${captionTop}px`;
    }

    if (expandedMetaRef.current) {
      gsap.set(expandedMetaRef.current, { opacity: 0, y: 12 });
    }

    delayedTitleCallRef.current = gsap.delayedCall(0.35, () => {
      if (titleSplitRef.current?.words) {
        gsap.fromTo(
          titleSplitRef.current.words,
          { y: "100%", opacity: 0 },
          {
            y: "0%",
            opacity: 1,
            duration: 0.85,
            stagger: 0.06,
            ease: "power3.out",
          }
        );
      }
      if (expandedMetaRef.current) {
        gsap.to(expandedMetaRef.current, {
          opacity: 1,
          y: 0,
          duration: 0.65,
          delay: 0.15,
          ease: "power3.out",
        });
      }
    });

    gsap.fromTo(
      expandedElRef.current,
      {
        width: originWidth,
        height: originHeight,
        xPercent: -50,
        yPercent: -50,
        x: originRect.left + originWidth / 2 - window.innerWidth / 2,
        y: originRect.top + originHeight / 2 - window.innerHeight / 2,
      },
      {
        width: targetWidth,
        height: targetHeight,
        xPercent: -50,
        yPercent: -50,
        x: 0,
        y: EXPANDED_OFFSET_Y,
        duration: settings.zoomDuration,
        ease: "hop",
      }
    );
  }, [expandedItem, settingsRef]);

  const handleSelectTile = useCallback(
    (tile: GridTileSpec, itemElement: HTMLDivElement) => {
      if (mouseHasMovedRef.current || isDraggingRef.current) return;
      if (expandedItem) {
        closeExpandedItem();
        return;
      }

      canDragRef.current = false;
      isClosingRef.current = false;

      const captionEl = itemElement.querySelector<HTMLElement>(".item-caption");
      if (captionEl) {
        const captionClone = captionEl.cloneNode(true) as HTMLElement;
        captionClone.classList.add("caption-clone");

        const nameClone = captionClone.querySelector<HTMLElement>(".item-name");
        const numberClone =
          captionClone.querySelector<HTMLElement>(".item-number");

        const captionRect = captionEl.getBoundingClientRect();
        captionClone.style.left = `${captionRect.left}px`;
        captionClone.style.bottom = `${
          window.innerHeight - captionRect.bottom
        }px`;
        captionClone.style.width = `${captionRect.width}px`;
        captionClone.style.zIndex = "10002";
        document.body.appendChild(captionClone);

        captionEl.style.opacity = "0";

        if (nameClone && numberClone) {
          const nameCloneSplit = new SplitType(nameClone, { types: "words" });
          const numberCloneSplit = new SplitType(numberClone, {
            types: "words",
          });

          gsap.to(nameCloneSplit.words, {
            y: "100%",
            opacity: 0,
            duration: 0.6,
            stagger: 0.03,
            ease: "power3.in",
          });
          gsap.to(numberCloneSplit.words, {
            y: "100%",
            opacity: 0,
            duration: 0.6,
            stagger: 0.02,
            delay: 0.05,
            ease: "power3.in",
            onComplete: () => {
              if (captionClone.parentNode) {
                document.body.removeChild(captionClone);
              }
            },
          });
        } else if (captionClone.parentNode) {
          document.body.removeChild(captionClone);
        }
      }

      animateOverlayIn();

      document.querySelectorAll<HTMLElement>(".item").forEach((el) => {
        if (el !== itemElement) {
          gsap.to(el, {
            opacity: 0,
            duration: settingsRef.current.overlayEaseDuration,
            ease: "power2.inOut",
          });
        }
      });

      const rect = itemElement.getBoundingClientRect();
      setActiveMediaSrc(null);
      setVideoReady(false);
      setExpandedItem({
        id: tile.id,
        item: tile.item,
        numberLabel: tile.numberLabel,
        originRect: rect,
        originWidth: rect.width,
        originHeight: rect.height,
      });
    },
    [animateOverlayIn, closeExpandedItem, expandedItem, settingsRef]
  );

  useEffect(() => {
    let rafId = 0;

    const tick = () => {
      if (canDragRef.current && canvasRef.current) {
        const ease = settingsRef.current.dragEase;
        const dx = targetXRef.current - currentXRef.current;
        const dy = targetYRef.current - currentYRef.current;

        if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
          currentXRef.current += dx * ease;
          currentYRef.current += dy * ease;
          canvasRef.current.style.transform = `translate3d(${currentXRef.current}px, ${currentYRef.current}px, 0)`;

          const now = Date.now();
          const distMoved = Math.hypot(
            currentXRef.current - lastXRef.current,
            currentYRef.current - lastYRef.current
          );

          if (distMoved > 100 || now - lastUpdateTimeRef.current > 120) {
            syncVisibleTiles();
            lastXRef.current = currentXRef.current;
            lastYRef.current = currentYRef.current;
            lastUpdateTimeRef.current = now;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [settingsRef, syncVisibleTiles]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDraggingRef.current || !canDragRef.current) return;
      const dx = e.clientX - startXRef.current;
      const dy = e.clientY - startYRef.current;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        mouseHasMovedRef.current = true;
      }

      const now = Date.now();
      const dt = Math.max(10, now - lastDragTimeRef.current);
      lastDragTimeRef.current = now;
      dragVelocityXRef.current = dx / dt;
      dragVelocityYRef.current = dy / dt;

      targetXRef.current += dx;
      targetYRef.current += dy;
      startXRef.current = e.clientX;
      startYRef.current = e.clientY;
    };

    const handleMouseUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDraggingUi(false);

      if (canDragRef.current) {
        if (
          Math.abs(dragVelocityXRef.current) > 0.1 ||
          Math.abs(dragVelocityYRef.current) > 0.1
        ) {
          const momentumFactor = settingsRef.current.momentumFactor;
          targetXRef.current += dragVelocityXRef.current * momentumFactor;
          targetYRef.current += dragVelocityYRef.current * momentumFactor;
        }
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDraggingRef.current || !canDragRef.current || !e.touches[0]) return;
      const dx = e.touches[0].clientX - startXRef.current;
      const dy = e.touches[0].clientY - startYRef.current;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        mouseHasMovedRef.current = true;
      }
      targetXRef.current += dx;
      targetYRef.current += dy;
      startXRef.current = e.touches[0].clientX;
      startYRef.current = e.touches[0].clientY;
    };

    const handleTouchEnd = () => {
      isDraggingRef.current = false;
      setIsDraggingUi(false);
    };

    const handleResize = () => {
      if (expandedItem && expandedElRef.current) {
        const { targetWidth, targetHeight, captionTop } = getExpandedDimensions(
          settingsRef.current.expandedScale,
          expandedItem.originWidth,
          expandedItem.originHeight,
          expandedItem.item.id
        );
        if (captionStackRef.current) {
          captionStackRef.current.style.top = `${captionTop}px`;
        }
        gsap.to(expandedElRef.current, {
          width: targetWidth,
          height: targetHeight,
          xPercent: -50,
          yPercent: -50,
          x: 0,
          y: EXPANDED_OFFSET_Y,
          duration: 0.3,
          ease: "power2.out",
        });
      } else {
        syncVisibleTiles(true);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && expandedItem) {
        closeExpandedItem();
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleTouchEnd);
    window.addEventListener("resize", handleResize);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeExpandedItem, expandedItem, settingsRef, syncVisibleTiles]);

  return (
    <>
      <div
        ref={containerRef}
        className={`container${isDraggingUi ? " is-dragging" : ""}${
          expandedItem ? " is-expanded" : ""
        }`}
        onMouseDown={(e) => {
          if (!canDragRef.current) return;
          isDraggingRef.current = true;
          mouseHasMovedRef.current = false;
          startXRef.current = e.clientX;
          startYRef.current = e.clientY;
          lastDragTimeRef.current = Date.now();
          setIsDraggingUi(true);
        }}
        onTouchStart={(e) => {
          if (!canDragRef.current || !e.touches[0]) return;
          isDraggingRef.current = true;
          mouseHasMovedRef.current = false;
          startXRef.current = e.touches[0].clientX;
          startYRef.current = e.touches[0].clientY;
        }}
        onWheel={(e) => {
          if (!canDragRef.current) return;
          targetXRef.current -= e.deltaX;
          targetYRef.current -= e.deltaY;
        }}
      >
        <div className="canvas" id="canvas" ref={canvasRef}>
          {tiles.map((tile) => (
            <GalleryItemTile
              key={`${activeCategory}:${tile.id}`}
              tile={tile}
              onSelect={handleSelectTile}
            />
          ))}
        </div>

        <div
          className={`overlay${expandedItem ? " active" : ""}`}
          id="overlay"
          ref={overlayRef}
          onClick={closeExpandedItem}
        />
      </div>

      {expandedItem && (
        <div
          ref={expandedElRef}
          className="expanded-item"
          onClick={closeExpandedItem}
          role="dialog"
          aria-modal="true"
          aria-label={expandedItem.item.title}
        >
          <img
            src={activeMediaSrc ?? expandedItem.item.thumbUrl}
            alt={`${expandedItem.item.title} expanded`}
            referrerPolicy="no-referrer"
            decoding="async"
            fetchPriority="high"
          />
          {expandedItem.item.optimizedVideoUrl && (
            <video
              src={expandedItem.item.optimizedVideoUrl}
              poster={expandedItem.item.fullUrl}
              autoPlay
              loop
              muted
              playsInline
              preload="metadata"
              onCanPlay={() => setVideoReady(true)}
              style={{ opacity: videoReady ? 1 : 0 }}
            />
          )}
        </div>
      )}

      <div ref={captionStackRef} className="expanded-caption-stack">
        <div className="project-title" aria-live="polite">
          <p ref={projectTitleRef} />
        </div>

        {expandedItem && (
          <div ref={expandedMetaRef} className="expanded-meta">
            <div className="expanded-meta-info">
              <span>{expandedItem.numberLabel}</span>
              {expandedItem.item.company && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{expandedItem.item.company}</span>
                </>
              )}
              {expandedItem.item.tags.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{expandedItem.item.tags.slice(0, 3).join(" / ")}</span>
                </>
              )}
            </div>
            {expandedItem.item.websiteUrl && (
              <a
                href={expandedItem.item.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="editorial-link"
                onClick={(e) => e.stopPropagation()}
              >
                {expandedItem.item.ctaText || "Visit Project"} ↗
              </a>
            )}
          </div>
        )}
      </div>
    </>
  );
});
