import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Search, Plus, ExternalLink, AlertCircle } from "lucide-react";
import type { AnimeType, AnimeEpisode, Video } from "@shared/schema";
import { 
  testAnimeApiConnection, 
  searchAnime, 
  getAnimeEpisodes, 
  createEpisode, 
  addEpisodeServer as addEpisodeServerApi,
  AnimeApiError,
  type AnimeApiConfig 
} from "@/lib/anime-api";

interface AnimeServerDialogProps {
  video: Video;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function AnimeServerDialog({ video, open, onOpenChange }: AnimeServerDialogProps) {
  const [apiUrl, setApiUrl] = useState("https://api.demonoverlord.my.id");
  const [apiToken, setApiToken] = useState("zs9r2ZrMBXClgN1xYlqG533vQGkhoEo4sXYK9npy0CR7sWwd3NG9quMUgetmcsvd");
  const [useProxy, setUseProxy] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedAnime, setSelectedAnime] = useState<AnimeType | null>(null);
  const [animeList, setAnimeList] = useState<AnimeType[]>([]);
  const [episodes, setEpisodes] = useState<AnimeEpisode[]>([]);
  const [selectedEpisode, setSelectedEpisode] = useState<string | null>(null);
  const [episodeNumber, setEpisodeNumber] = useState<number>(1);
  const [episodeTitle, setEpisodeTitle] = useState("");
  const [serverName, setServerName] = useState("VideoTranscode");
  const [quality, setQuality] = useState("1080p");
  const [language, setLanguage] = useState("sub");
  const [urlType, setUrlType] = useState<"hls" | "embed">("hls");
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const { toast } = useToast();

  const testApiConnection = async () => {
    setSearching(true);
    try {
      const config: AnimeApiConfig = { apiUrl, apiToken, useProxy };
      const result = await testAnimeApiConnection(config);
      
      toast({
        title: result.success ? "API Connection Successful" : "API Connection Failed",
        description: result.message,
        variant: result.success ? "default" : "destructive",
      });
      
      return result.success;
    } catch (error) {
      console.error('API Test error:', error);
      toast({
        title: "API Test Failed",
        description: "Unexpected error during API test",
        variant: "destructive",
      });
      return false;
    }
    setSearching(false);
  };

  const performSearch = async () => {
    if (!searchQuery.trim()) {
      toast({
        title: "Search Required",
        description: "Please enter a search term",
        variant: "destructive",
      });
      return;
    }

    setSearching(true);
    try {
      const config: AnimeApiConfig = { apiUrl, apiToken, useProxy };
      const animes = await searchAnime(searchQuery, config);
      
      setAnimeList(animes);
      
      if (animes.length === 0) {
        toast({
          title: "No Results",
          description: "No anime found with that search term. Try adding some anime first.",
        });
      } else {
        toast({
          title: "Search Complete",
          description: `Found ${animes.length} anime matching your search.`,
        });
      }
    } catch (error) {
      console.error('Search error:', error);
      
      if (error instanceof AnimeApiError) {
        if (error.isCors) {
          toast({
            title: "CORS Error",
            description: "Cannot search anime due to CORS restrictions. Try enabling proxy mode or use the Anime Management page.",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Search Failed",
            description: error.message,
            variant: "destructive",
          });
        }
      } else {
        toast({
          title: "Search Failed",
          description: "An unexpected error occurred",
          variant: "destructive",
        });
      }
    }
    setSearching(false);
  };

  const loadEpisodes = async (animeId: number) => {
    setLoading(true);
    try {
      const config: AnimeApiConfig = { apiUrl, apiToken, useProxy };
      const episodeData = await getAnimeEpisodes(animeId, config);
      setEpisodes(episodeData || []);
    } catch (error) {
      console.error('Load episodes error:', error);
      setEpisodes([]);
      if (error instanceof AnimeApiError && error.isCors) {
        toast({
          title: "CORS Error",
          description: "Try enabling proxy mode to fix connection issues.",
          variant: "destructive",
        });
      }
    }
    setLoading(false);
  };

  const addEpisodeServer = async () => {
    if (!selectedAnime) {
      toast({
        title: "No Anime Selected",
        description: "Please select an anime first",
        variant: "destructive",
      });
      return;
    }

    if (!video.hlsPath) {
      toast({
        title: "Video Not Ready",
        description: "Video must be transcoded first",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    console.log('Starting addEpisodeServer...', {
      selectedAnime: selectedAnime.id,
      selectedEpisode,
      episodeNumber
    });
    
    try {
      let targetEpisodeId = selectedEpisode === "new" ? null : selectedEpisode ? parseInt(selectedEpisode) : null;

      // If no episode selected, create new episode
      if (!targetEpisodeId) {
        console.log('Creating new episode...');
        const episodeData = {
          episode_number: episodeNumber,
          title: episodeTitle || `Episode ${episodeNumber}`,
          duration: Math.round((video.duration || 24 * 60) / 60), // Convert seconds to minutes
        };

        try {
          const config: AnimeApiConfig = { apiUrl, apiToken, useProxy };
          const newEpisode = await createEpisode(selectedAnime.id, episodeData, config);
          console.log('Created episode response:', newEpisode);
          // Extract episode ID from the response
          targetEpisodeId = newEpisode.episode?.id || newEpisode.data?.id || newEpisode.id;
        } catch (error) {
          if (error instanceof AnimeApiError && error.status === 409) {
            // Episode exists, fetch fresh episodes list to find it
            console.log('Episode already exists, fetching latest episodes...');
            try {
              const config: AnimeApiConfig = { apiUrl, apiToken, useProxy };
              const freshEpisodes = await getAnimeEpisodes(selectedAnime.id, config);
              const existingEpisode = freshEpisodes.find((ep: any) => ep.episode_number === episodeNumber);
              if (existingEpisode) {
                console.log('Found existing episode:', existingEpisode);
                targetEpisodeId = existingEpisode.id;
              } else {
                throw new Error(`Episode ${episodeNumber} exists but couldn't be retrieved. Please try again.`);
              }
            } catch (fetchError) {
              console.error('Error fetching episodes:', fetchError);
              throw new Error(`Episode ${episodeNumber} already exists but couldn't be found. Please refresh the page and try again.`);
            }
          } else {
            throw error;
          }
        }
      }

      console.log('Using episode ID:', targetEpisodeId);

      if (!targetEpisodeId) {
        throw new Error('Could not determine episode ID. Please check the episode selection.');
      }

      // Add server to episode
      const videoUrl = urlType === "hls" 
        ? `${window.location.origin}/hls/${video.hlsPath}` 
        : `${window.location.origin}/embed/${video.id}`;
        
      console.log('Adding server with URL:', videoUrl);
      
      const serverData = {
        server_name: serverName,
        video_url: videoUrl,
        quality: quality,
        language: language,
        is_active: true,
      };

      const config: AnimeApiConfig = { apiUrl, apiToken, useProxy };
      await addEpisodeServerApi(targetEpisodeId, serverData, config);
      console.log('Server added successfully');

      const currentEpisodeNumber = selectedEpisode && selectedEpisode !== "new" ? episodes.find(ep => ep.id === parseInt(selectedEpisode))?.episode_number : episodeNumber;

      toast({
        title: "Success!",
        description: `Server added to ${selectedAnime.title} - Episode ${currentEpisodeNumber}`,
      });

      // Refresh episodes list to show the new server
      await loadEpisodes(selectedAnime.id);
      onOpenChange(false);
    } catch (error) {
      console.error('Add server error:', error);
      toast({
        title: "Failed to Add Server",
        description: error instanceof Error ? error.message : "Unknown error occurred",
        variant: "destructive",
      });
    }
    setLoading(false);
  };

  // Load episodes when anime is selected
  useEffect(() => {
    if (selectedAnime) {
      loadEpisodes(selectedAnime.id);
    }
  }, [selectedAnime]);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setSelectedAnime(null);
      setAnimeList([]);
      setEpisodes([]);
      setSelectedEpisode(null);
      setSearchQuery("");
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Episode Server</DialogTitle>
          <DialogDescription>
            Add this video as a streaming server for an anime episode
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* API Configuration */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">API Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>API URL</Label>
                  <Input
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    placeholder="https://api.demonoverlord.my.id"
                  />
                </div>
                <div>
                  <Label>API Token</Label>
                  <Input
                    value={apiToken}
                    onChange={(e) => setApiToken(e.target.value)}
                    placeholder="Your API token"
                    type="password"
                  />
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox 
                  id="use-proxy" 
                  checked={useProxy} 
                  onCheckedChange={(checked) => setUseProxy(checked as boolean)} 
                />
                <Label htmlFor="use-proxy" className="text-sm">
                  Use proxy mode (for CORS issues)
                </Label>
              </div>
              
              {useProxy && (
                <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                  <div className="flex items-start space-x-2">
                    <AlertCircle className="w-4 h-4 text-yellow-600 dark:text-yellow-400 mt-0.5" />
                    <p className="text-sm text-yellow-800 dark:text-yellow-200">
                      <strong>Proxy Mode:</strong> This will route requests through your server to avoid CORS issues. 
                      Note: The proxy endpoint is not implemented yet.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Anime Search */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Search Anime</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search anime titles..."
                  onKeyDown={(e) => e.key === 'Enter' && performSearch()}
                />
                <Button onClick={testApiConnection} disabled={searching} variant="outline" size="sm">
                  Test API
                </Button>
                <Button onClick={performSearch} disabled={searching} data-testid="button-search-anime">
                  <Search className="w-4 h-4" />
                  {searching ? "Searching..." : "Search"}
                </Button>
              </div>

              {animeList.length > 0 && (
                <div className="grid gap-2 max-h-48 overflow-y-auto">
                  {animeList.map((anime) => (
                    <Card 
                      key={anime.id} 
                      className={`cursor-pointer transition-colors ${
                        selectedAnime?.id === anime.id ? 'ring-2 ring-primary' : 'hover:bg-accent'
                      }`}
                      onClick={() => setSelectedAnime(anime)}
                    >
                      <CardContent className="p-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-medium">{anime.title}</h4>
                            {anime.title_english && anime.title_english !== anime.title && (
                              <p className="text-sm text-muted-foreground">{anime.title_english}</p>
                            )}
                            <div className="flex gap-2 mt-1">
                              <Badge variant="secondary">{anime.type}</Badge>
                              <Badge variant="outline">{anime.status}</Badge>
                              {anime.episodes && <Badge variant="outline">{anime.episodes} total eps</Badge>}
                              {selectedAnime?.id === anime.id && episodes.length > 0 && (
                                <Badge variant="outline">{episodes.length} in API</Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}

              {/* Help text for CORS issues */}
              <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  <strong>Note:</strong> If you get CORS errors, use the "Anime Management" page to add anime first, 
                  then return here to link episodes. The external API may need CORS configuration for browser requests.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Episode Selection */}
          {selectedAnime && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Episode Configuration</CardTitle>
                <CardDescription>
                  Selected: {selectedAnime.title} ({episodes.length} episodes available in API)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {episodes.length > 0 && (
                  <div>
                    <Label>Existing Episodes</Label>
                    <Select value={selectedEpisode || ""} onValueChange={(value) => setSelectedEpisode(value || null)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select existing episode or create new" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="new">Create New Episode</SelectItem>
                        {episodes.map((episode) => (
                          <SelectItem key={episode.id} value={episode.id.toString()}>
                            Episode {episode.episode_number}: {episode.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {(!selectedEpisode || selectedEpisode === "new") && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Episode Number</Label>
                      <Input
                        type="number"
                        min="1"
                        value={episodeNumber}
                        onChange={(e) => setEpisodeNumber(parseInt(e.target.value) || 1)}
                      />
                    </div>
                    <div>
                      <Label>Episode Title (Optional)</Label>
                      <Input
                        value={episodeTitle}
                        onChange={(e) => setEpisodeTitle(e.target.value)}
                        placeholder="Episode title"
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Server Configuration */}
          {selectedAnime && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Server Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Server Name</Label>
                    <Input
                      value={serverName}
                      onChange={(e) => setServerName(e.target.value)}
                      placeholder="Server name"
                    />
                  </div>
                  <div>
                    <Label>URL Type</Label>
                    <Select value={urlType} onValueChange={(value: "hls" | "embed") => setUrlType(value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hls">HLS Link</SelectItem>
                        <SelectItem value="embed">Embed Link</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Quality</Label>
                    <Select value={quality} onValueChange={setQuality}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1080p">1080p</SelectItem>
                        <SelectItem value="720p">720p</SelectItem>
                        <SelectItem value="480p">480p</SelectItem>
                        <SelectItem value="360p">360p</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Language</Label>
                    <Select value={language} onValueChange={setLanguage}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="sub">Subtitle</SelectItem>
                        <SelectItem value="dub">Dubbed</SelectItem>
                        <SelectItem value="raw">Raw</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <strong>Video URL:</strong> {urlType === "hls" 
                      ? `${window.location.origin}/hls/${video.hlsPath}` 
                      : `${window.location.origin}/embed/${video.id}`}
                  </p>
                  {urlType === "embed" && (
                    <p className="text-xs text-muted-foreground mt-1">
                      This will link to the embed player page with video controls
                    </p>
                  )}
                  {urlType === "hls" && (
                    <p className="text-xs text-muted-foreground mt-1">
                      This is the direct HLS stream URL (playlist.m3u8)
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={addEpisodeServer} 
            disabled={loading || !selectedAnime}
            data-testid="button-add-server"
          >
            <Plus className="w-4 h-4 mr-2" />
            {loading ? "Adding..." : "Add Server"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}