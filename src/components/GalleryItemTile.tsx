import { memo, useState, type SyntheticEvent } from "react";
import type { OptimizedPortfolioItem } from "../data/galleryData";

const aspectRatioCache = new Map<string, number>();

export function getCachedAspectRatio(itemId: string): number | undefined {
  return aspectRatioCache.get(itemId);
}

export interface GridTileSpec {
  id: string;
  col: number;
  row: number;
  x: number;
  y: number;
  width: number;
  height: number;
  maxHeight: number;
  itemNum: number;
  numberLabel: string;
  item: OptimizedPortfolioItem;
}

interface GalleryItemTileProps {
  tile: GridTileSpec;
  onSelect: (tile: GridTileSpec, element: HTMLDivElement) => void;
}

export const GalleryItemTile = memo(function GalleryItemTile({
  tile,
  onSelect,
}: GalleryItemTileProps) {
  const [hasError, setHasError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [ratio, setRatio] = useState<number | null>(
    () => aspectRatioCache.get(tile.item.id) ?? null
  );

  let fittedWidth = tile.width;
  let fittedHeight = tile.height;
  if (ratio && ratio > 0) {
    fittedWidth = tile.width;
    fittedHeight = fittedWidth / ratio;
    if (fittedHeight > tile.maxHeight) {
      fittedHeight = tile.maxHeight;
      fittedWidth = fittedHeight * ratio;
    }
  }

  const offsetX = (tile.width - fittedWidth) / 2;
  const offsetY = (tile.maxHeight - fittedHeight) / 2;

  const handleLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth > 0 && naturalHeight > 0) {
      const nextRatio = naturalWidth / naturalHeight;
      aspectRatioCache.set(tile.item.id, nextRatio);
      setRatio(nextRatio);
    }
    setIsLoaded(true);
  };

  const metaLine = tile.item.company
    ? `${tile.numberLabel} · ${tile.item.company}`
    : tile.numberLabel;

  return (
    <div
      className="item"
      id={tile.id}
      data-col={tile.col}
      data-row={tile.row}
      data-width={Math.round(fittedWidth)}
      data-height={Math.round(fittedHeight)}
      style={{
        width: `${fittedWidth}px`,
        height: `${fittedHeight}px`,
        left: `${tile.x + offsetX}px`,
        top: `${tile.y + offsetY}px`,
      }}
      onClick={(e) => onSelect(tile, e.currentTarget)}
      role="button"
      tabIndex={0}
      aria-label={`Inspect ${tile.item.title} (${tile.numberLabel})`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(tile, e.currentTarget);
        }
      }}
    >
      <div className="item-image-container">
        {!hasError ? (
          <img
            src={tile.item.thumbUrl}
            alt={`${tile.item.title} preview`}
            referrerPolicy="no-referrer"
            decoding="async"
            loading="eager"
            style={{ opacity: isLoaded ? 1 : 0 }}
            onLoad={handleLoad}
            onError={() => setHasError(true)}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-neutral-950 to-black text-zinc-400 p-6 text-center">
            <span className="text-xs uppercase tracking-widest mb-1">
              {tile.numberLabel}
            </span>
            <span className="text-sm font-medium text-white">
              {tile.item.title}
            </span>
          </div>
        )}
      </div>

      <div className="item-caption">
        <div className="item-name">{tile.item.title}</div>
        <div className="item-number">{metaLine}</div>
      </div>
    </div>
  );
});
