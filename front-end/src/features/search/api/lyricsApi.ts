import apiClient from '@/api/client'

export interface LyricsResponse {
  songNo: string
  brand: string
  lyrics: string
  source: string
}

export const fetchLyrics = async (
  songNo: string,
  brand: string = 'tj',
  title: string = '',
  singer: string = ''
): Promise<LyricsResponse> => {
  const { data } = await apiClient.post<LyricsResponse>('/api/songs/lyrics', {
    songNo,
    brand,
    title,
    singer,
  })
  return data
}
