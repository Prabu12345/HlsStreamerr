// Anime API helper functions

export interface AnimeApiConfig {
  apiUrl: string;
  apiToken: string;
  useProxy?: boolean;
}

export class AnimeApiError extends Error {
  constructor(message: string, public status?: number, public isCors?: boolean) {
    super(message);
    this.name = 'AnimeApiError';
  }
}

export async function makeAnimeApiRequest(
  endpoint: string, 
  config: AnimeApiConfig, 
  options: RequestInit = {}
): Promise<any> {
  const { apiUrl, apiToken, useProxy = false } = config;
  
  // Use proxy for CORS issues if needed
  const baseUrl = useProxy ? `/api/anime-proxy` : apiUrl;
  const url = `${baseUrl}${endpoint}`;
  
  const headers: Record<string, string> = {
    'Authorization': `Bearer ${apiToken}`,
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (useProxy) {
    // When using proxy, pass the real API URL in a header
    headers['X-Target-API-URL'] = apiUrl;
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      mode: useProxy ? 'same-origin' : 'cors',
    });

    if (!response.ok) {
      throw new AnimeApiError(
        `API Error: ${response.status} - ${response.statusText}`,
        response.status
      );
    }

    return await response.json();
  } catch (error) {
    if (error instanceof AnimeApiError) {
      throw error;
    }

    // Check for CORS errors
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const isCorsError = errorMessage.includes('Failed to fetch') || 
                        errorMessage.includes('CORS') ||
                        errorMessage.includes('Network request failed');

    throw new AnimeApiError(
      isCorsError ? 'CORS error - try using proxy mode' : errorMessage,
      undefined,
      isCorsError
    );
  }
}

export async function testAnimeApiConnection(config: AnimeApiConfig): Promise<{
  success: boolean;
  message: string;
  data?: any;
}> {
  try {
    const data = await makeAnimeApiRequest('/api/anime?per_page=5', config);
    return {
      success: true,
      message: `Connected successfully. Found ${data.pagination?.total || 0} anime in database.`,
      data
    };
  } catch (error) {
    if (error instanceof AnimeApiError) {
      return {
        success: false,
        message: error.isCors 
          ? 'CORS error - the API needs to allow requests from your domain, or try using proxy mode'
          : error.message
      };
    }
    return {
      success: false,
      message: 'Unknown error occurred'
    };
  }
}

export async function searchAnime(query: string, config: AnimeApiConfig): Promise<any[]> {
  const data = await makeAnimeApiRequest(
    `/api/anime?search=${encodeURIComponent(query)}&per_page=20`, 
    config
  );
  
  // Handle different response formats
  return data.data || data.animes || [];
}

export async function getAnime(id: number, config: AnimeApiConfig): Promise<any> {
  return await makeAnimeApiRequest(`/api/anime/${id}`, config);
}

export async function getAnimeEpisodes(animeId: number, config: AnimeApiConfig): Promise<any[]> {
  const data = await makeAnimeApiRequest(`/api/anime/${animeId}/episodes`, config);
  return data.data || data.episodes || [];
}

export async function createAnime(animeData: any, config: AnimeApiConfig): Promise<any> {
  return await makeAnimeApiRequest('/api/anime', config, {
    method: 'POST',
    body: JSON.stringify(animeData),
  });
}

export async function updateAnime(id: number, animeData: any, config: AnimeApiConfig): Promise<any> {
  return await makeAnimeApiRequest(`/api/anime/${id}`, config, {
    method: 'PUT',
    body: JSON.stringify(animeData),
  });
}

export async function deleteAnime(id: number, config: AnimeApiConfig): Promise<void> {
  await makeAnimeApiRequest(`/api/anime/${id}`, config, {
    method: 'DELETE',
  });
}

export async function createEpisode(animeId: number, episodeData: any, config: AnimeApiConfig): Promise<any> {
  return await makeAnimeApiRequest(`/api/anime/${animeId}/episodes`, config, {
    method: 'POST',
    body: JSON.stringify(episodeData),
  });
}

export async function addEpisodeServer(episodeId: number, serverData: any, config: AnimeApiConfig): Promise<any> {
  return await makeAnimeApiRequest(`/api/episodes/${episodeId}/servers`, config, {
    method: 'POST',
    body: JSON.stringify(serverData),
  });
}