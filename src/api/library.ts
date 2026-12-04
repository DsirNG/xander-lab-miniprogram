import { request } from './http'

export type LibraryImage = { id: number; url: string; originalName: string }
export type LibraryImagePage = {
  records: LibraryImage[]
  total: number
  current: number
  pages: number
  size: number
  hasMore: boolean
}

export const LIBRARY_PAGE_SIZE = 24

function normalizeLibraryImagePage(
  result: LibraryImagePage | LibraryImage[],
  page: number,
  size: number,
): LibraryImagePage {
  if (Array.isArray(result)) {
    return {
      records: result,
      total: result.length,
      current: page,
      pages: result.length > 0 ? 1 : 0,
      size,
      hasMore: false,
    }
  }
  return {
    records: Array.isArray(result?.records) ? result.records : [],
    total: Number(result?.total ?? 0),
    current: Number(result?.current ?? page),
    pages: Number(result?.pages ?? 0),
    size: Number(result?.size ?? size),
    hasMore: Boolean(result?.hasMore),
  }
}

export const libraryApi = {
  images: (page = 1, size = LIBRARY_PAGE_SIZE): Promise<LibraryImagePage> =>
    request<LibraryImagePage | LibraryImage[]>(
      `/api/blog/media/images?page=${page}&size=${size}`,
    ).then(result => normalizeLibraryImagePage(result, page, size)),
}
