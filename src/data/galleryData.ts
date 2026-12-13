import rawPortfolioItems from './portfolioItems.json'

export type PortfolioCategory =
  | 'all'
  | 'projects'
  | 'sideQuests'
  | 'initiatives'

export interface RawPortfolioItem {
  id: string
  slug: string
  category: Exclude<PortfolioCategory, 'all'>
  title: string
  company: string
  tags: string[]
  imageUrl: string
  gifUrl?: string
  videoUrl?: string
  websiteUrl?: string
  ctaText?: string
  badgeText?: string
}

export interface OptimizedPortfolioItem extends RawPortfolioItem {
  thumbUrl: string
  fullUrl: string
  optimizedGifUrl?: string
  optimizedVideoUrl?: string
}

export interface GallerySettings {
  baseWidth: number
  smallHeight: number
  largeHeight: number
  itemGap: number
  hoverScale: number
  expandedScale: number
  dragEase: number
  momentumFactor: number
  bufferZone: number
  borderRadius: number
  itemVignetteSize: number
  vignetteStrength: number
  pageVignetteSize: number
  overlayOpacity: number
  overlayEaseDuration: number
  zoomDuration: number
}

export const DEFAULT_SETTINGS: GallerySettings = {
  baseWidth: 400,
  smallHeight: 330,
  largeHeight: 100,
  itemGap: 65,
  hoverScale: 1.05,
  expandedScale: 0.44,
  dragEase: 0.075,
  momentumFactor: 200,
  bufferZone: 1,
  borderRadius: 0,
  itemVignetteSize: 50,
  vignetteStrength: 1,
  pageVignetteSize: 350,
  overlayOpacity: 0.9,
  overlayEaseDuration: 0.8,
  zoomDuration: 0.6
}

export function optimizeCloudinaryUrl (
  url: string,
  kind: 'thumb' | 'full' | 'gif' | 'video'
): string {
  const clean = url.trim()
  if (!clean || !clean.includes('res.cloudinary.com')) return clean

  if (kind === 'video') {
    return clean.replace(
      '/video/upload/',
      '/video/upload/f_auto,q_auto:good,w_1280,c_limit/'
    )
  }

  if (kind === 'gif') {
    return clean.replace(
      '/image/upload/',
      '/image/upload/f_webp,fl_animated,q_auto:good,w_1000,c_limit/'
    )
  }

  if (kind === 'full') {
    return clean.replace(
      '/image/upload/',
      '/image/upload/f_auto,q_auto:best,w_1800,c_limit/'
    )
  }

  return clean.replace(
    '/image/upload/',
    '/image/upload/f_auto,q_auto:good,w_900,c_limit/'
  )
}

export const PORTFOLIO_ITEMS: OptimizedPortfolioItem[] = (
  rawPortfolioItems as RawPortfolioItem[]
).map(item => ({
  ...item,
  thumbUrl: optimizeCloudinaryUrl(item.imageUrl, 'thumb'),
  fullUrl: optimizeCloudinaryUrl(item.imageUrl, 'full'),
  optimizedGifUrl: item.gifUrl
    ? optimizeCloudinaryUrl(item.gifUrl, 'gif')
    : undefined,
  optimizedVideoUrl: item.videoUrl
    ? optimizeCloudinaryUrl(item.videoUrl, 'video')
    : undefined
}))

export const GRID_COLUMNS = 4

export interface MenuCategoryOption {
  label: string
  value: PortfolioCategory
}

export const MENU_CATEGORIES: MenuCategoryOption[] = [
  { label: 'All Works', value: 'all' },
  { label: 'Projects', value: 'projects' },
  { label: 'Side Quests', value: 'sideQuests' },
  { label: 'Initiatives', value: 'initiatives' }
]
