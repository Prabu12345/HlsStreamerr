import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Search, Plus, Edit, Trash2, Eye, ArrowLeft, Settings, Calendar, Star, RefreshCw } from "lucide-react";
import { Link } from "wouter";
import type { AnimeType, AnimeGenre, AnimeEpisode } from "@shared/schema";
import { 
  makeAnimeApiRequest, 
  getAnimeEpisodes, 
  AnimeApiError,
  type AnimeApiConfig 
} from "@/lib/anime-api";

const ANIME_TYPES = ["TV", "OVA", "Movie", "Special", "ONA", "Music"];
const ANIME_STATUSES = ["Not yet aired", "Airing", "Finished Airing"];
const SEASONS = ["Spring", "Summer", "Fall", "Winter"];

export default function AnimeManagement() {
  const [apiUrl, setApiUrl] = useState("https://api.demonoverlord.my.id");
  const [apiToken, setApiToken] = useState("zs9r2ZrMBXClgN1xYlqG533vQGkhoEo4sXYK9npy0CR7sWwd3NG9quMUgetmcsvd");
  const [animeList, setAnimeList] = useState<AnimeType[]>([]);
  const [genres, setGenres] = useState<AnimeGenre[]>([]);
  const [episodes, setEpisodes] = useState<AnimeEpisode[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [episodeDialogOpen, setEpisodeDialogOpen] = useState(false);
  const [editEpisodeDialogOpen, setEditEpisodeDialogOpen] = useState(false);
  const [editServerDialogOpen, setEditServerDialogOpen] = useState(false);
  const [selectedAnime, setSelectedAnime] = useState<AnimeType | null>(null);
  const [selectedEpisode, setSelectedEpisode] = useState<AnimeEpisode | null>(null);
  const [selectedServer, setSelectedServer] = useState<any>(null);
  const [episodeFormData, setEpisodeFormData] = useState({
    episode_number: 1,
    title: '',
    synopsis: '',
    duration: 24,
    aired: '',
    filler: false
  });
  const [serverFormData, setServerFormData] = useState({
    server_name: '',
    video_url: '',
    quality: '1080p',
    language: 'sub',
    is_active: true
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const { toast } = useToast();

  // Form state for anime
  const [formData, setFormData] = useState({
    title: "",
    title_english: "",
    title_japanese: "",
    synopsis: "",
    type: "TV",
    source: "",
    status: "Not yet aired",
    episodes: "",
    duration: "",
    rating: "",
    score: "",
    year: "",
    season: "none",
    aired_from: "",
    aired_to: "",
    genre_ids: [] as number[],
  });

  const resetForm = () => {
    setFormData({
      title: "",
      title_english: "",
      title_japanese: "",
      synopsis: "",
      type: "TV",
      status: "Not yet aired",
      episodes: "",
      duration: "",
      rating: "",
      score: "",
      year: "",
      season: "none",
      aired_from: "",
      aired_to: "",
      genre_ids: [],
      source: "",
    });
  };

  const loadAnime = async (page = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        per_page: "20",
      });
      
      if (searchQuery.trim()) {
        params.append("search", searchQuery);
      }

      const response = await fetch(`${apiUrl}/api/anime?${params}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        mode: 'cors',
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.status} - ${response.statusText}`);
      }

      const data = await response.json();
      
      // Handle different response formats
      const animes = data.animes || data.data || [];
      const pagination = data.pagination || data;
      
      setAnimeList(animes);
      setCurrentPage(pagination.page || pagination.current_page || 1);
      setTotalPages(pagination.pages || pagination.last_page || 1);
      
      console.log('Loaded anime:', { total: animes.length, data: animes });
      
    } catch (error) {
      console.error('Load anime error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // Check for CORS errors
      if (errorMessage.includes('Failed to fetch') || errorMessage.includes('CORS')) {
        toast({
          title: "CORS Error",
          description: "Cannot load anime due to CORS restrictions. The API may need CORS configuration for your domain.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Failed to Load Anime",
          description: `Error: ${errorMessage}`,
          variant: "destructive",
        });
      }
    }
    setLoading(false);
  };

  const loadGenres = async () => {
    try {
      const response = await fetch(`${apiUrl}/api/genres`, {
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setGenres(data || []);
      }
    } catch (error) {
      console.error('Load genres error:', error);
    }
  };

  const loadEpisodes = async (animeId: number) => {
    try {
      const config: AnimeApiConfig = { apiUrl, apiToken, useProxy: false };
      const episodeData = await getAnimeEpisodes(animeId, config);
      setEpisodes(episodeData || []);
    } catch (error) {
      console.error('Load episodes error:', error);
      if (error instanceof AnimeApiError && error.isCors) {
        toast({
          title: "CORS Error",
          description: "API connection failed - check endpoint URL",
          variant: "destructive",
        });
      }
    }
  };

  const saveAnime = async () => {
    if (!formData.title.trim()) {
      toast({
        title: "Title Required",
        description: "Please enter an anime title",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      // Clean up payload - only include existing form fields
      const payload: any = {
        title: formData.title.trim(),
        type: formData.type,
        status: formData.status,
        genre_ids: formData.genre_ids || []
      };
      
      // Add optional fields only if they have values
      if (formData.title_english?.trim()) payload.title_english = formData.title_english.trim();
      if (formData.title_japanese?.trim()) payload.title_japanese = formData.title_japanese.trim();
      if (formData.synopsis?.trim()) payload.synopsis = formData.synopsis.trim();
      if (formData.source?.trim()) payload.source = formData.source.trim();
      if (formData.rating?.trim()) payload.rating = formData.rating.trim();
      if (formData.episodes) payload.episodes = parseInt(formData.episodes);
      if (formData.duration) payload.duration = parseInt(formData.duration);
      if (formData.score) payload.score = parseFloat(formData.score);
      if (formData.year) payload.year = parseInt(formData.year);
      if (formData.season && formData.season !== "none") payload.season = formData.season;
      if (formData.aired_from?.trim()) payload.aired_from = formData.aired_from.trim();
      if (formData.aired_to?.trim()) payload.aired_to = formData.aired_to.trim();
      
      console.log('Sending payload:', JSON.stringify(payload, null, 2));

      const url = selectedAnime 
        ? `${apiUrl}/api/anime/${selectedAnime.id}`
        : `${apiUrl}/api/anime`;
      
      const method = selectedAnime ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error Response:', errorText);
        console.error('Request payload:', JSON.stringify(payload, null, 2));
        throw new Error(`API Error ${response.status}: ${errorText}`);
      }

      toast({
        title: "Success!",
        description: `Anime ${selectedAnime ? 'updated' : 'created'} successfully`,
      });

      setEditDialogOpen(false);
      setSelectedAnime(null);
      resetForm();
      loadAnime(currentPage);
    } catch (error) {
      console.error('Save anime error:', error);
      toast({
        title: "Failed to Save",
        description: error instanceof Error ? error.message : "Unknown error occurred",
        variant: "destructive",
      });
    }
    setLoading(false);
  };

  const deleteAnime = async (anime: AnimeType) => {
    if (!confirm(`Are you sure you want to delete "${anime.title}"? This will also delete all episodes and servers.`)) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${apiUrl}/api/anime/${anime.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`);
      }

      toast({
        title: "Deleted",
        description: `"${anime.title}" has been deleted`,
      });

      loadAnime(currentPage);
    } catch (error) {
      console.error('Delete anime error:', error);
      toast({
        title: "Failed to Delete",
        description: error instanceof Error ? error.message : "Unknown error occurred",
        variant: "destructive",
      });
    }
    setLoading(false);
  };

  const editAnime = (anime: AnimeType) => {
    setSelectedAnime(anime);
    setFormData({
      title: anime.title || "",
      title_english: anime.title_english || "",
      title_japanese: anime.title_japanese || "",
      synopsis: anime.synopsis || "",
      type: anime.type || "TV",
      source: anime.source || "",
      status: anime.status || "Not yet aired",
      episodes: anime.episodes?.toString() || "",
      duration: anime.duration?.toString() || "",
      rating: anime.rating || "",
      score: anime.score?.toString() || "",
      year: anime.year?.toString() || "",
      season: anime.season || "none",
      aired_from: anime.aired_from || "",
      aired_to: anime.aired_to || "",
      genre_ids: [],
    });
    setEditDialogOpen(true);
  };

  const viewEpisodes = (anime: AnimeType) => {
    setSelectedAnime(anime);
    loadEpisodes(anime.id);
    setEpisodeDialogOpen(true);
  };

  const editEpisode = (episode: AnimeEpisode) => {
    setSelectedEpisode(episode);
    setEpisodeFormData({
      episode_number: episode.episode_number,
      title: episode.title || '',
      synopsis: episode.synopsis || '',
      duration: episode.duration || 24,
      aired: episode.aired || '',
      filler: episode.filler || false
    });
    setEditEpisodeDialogOpen(true);
  };

  const editServer = (server: any, episode: AnimeEpisode) => {
    setSelectedServer(server);
    setSelectedEpisode(episode);
    setServerFormData({
      server_name: server.server_name || '',
      video_url: server.video_url || '',
      quality: server.quality || '1080p',
      language: server.language || 'sub',
      is_active: server.is_active !== false
    });
    setEditServerDialogOpen(true);
  };

  const saveEpisode = async () => {
    if (!selectedEpisode || !selectedAnime) return;
    
    try {
      const config: AnimeApiConfig = { apiUrl, apiToken, useProxy: false };
      const episodeData = {
        ...episodeFormData,
        duration: episodeFormData.duration * 60 // Convert minutes to seconds
      };
      
      await makeAnimeApiRequest(`/api/episodes/${selectedEpisode.id}`, config, {
        method: 'PUT',
        body: JSON.stringify(episodeData)
      });
      
      toast({
        title: "Success",
        description: "Episode updated successfully"
      });
      
      // Reload episodes
      await loadEpisodes(selectedAnime.id);
      setEditEpisodeDialogOpen(false);
    } catch (error) {
      console.error('Error updating episode:', error);
      toast({
        title: "Error",
        description: "Failed to update episode",
        variant: "destructive"
      });
    }
  };

  const saveServer = async () => {
    if (!selectedServer || !selectedEpisode || !selectedAnime) return;
    
    try {
      const config: AnimeApiConfig = { apiUrl, apiToken, useProxy: false };
      
      await makeAnimeApiRequest(`/api/servers/${selectedServer.id}`, config, {
        method: 'PUT',
        body: JSON.stringify(serverFormData)
      });
      
      toast({
        title: "Success",
        description: "Server updated successfully"
      });
      
      // Reload episodes
      await loadEpisodes(selectedAnime.id);
      setEditServerDialogOpen(false);
    } catch (error) {
      console.error('Error updating server:', error);
      toast({
        title: "Error",
        description: "Failed to update server",
        variant: "destructive"
      });
    }
  };

  // Load data on component mount
  useEffect(() => {
    loadAnime();
    loadGenres();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" asChild>
                <Link href="/">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Videos
                </Link>
              </Button>
              <h1 className="text-xl font-semibold">Anime Management</h1>
            </div>
            <Button onClick={() => { resetForm(); setSelectedAnime(null); setEditDialogOpen(true); }} data-testid="button-add-anime">
              <Plus className="w-4 h-4 mr-2" />
              Add Anime
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* API Configuration */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Settings className="w-5 h-5 mr-2" />
              API Configuration
            </CardTitle>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>

        {/* Search and Filters */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex gap-4">
              <div className="flex-1">
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search anime titles..."
                  onKeyDown={(e) => e.key === 'Enter' && loadAnime(1)}
                />
              </div>
              <Button onClick={() => loadAnime(1)} disabled={loading}>
                <Search className="w-4 h-4 mr-2" />
                Search
              </Button>
              <Button onClick={() => { setSearchQuery(""); loadAnime(1); }} disabled={loading} variant="outline">
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Debug Info */}
        <Card className="mb-4 bg-blue-50">
          <CardContent className="pt-4">
            <p className="text-sm text-blue-800">
              Debug: Found {animeList.length} anime | Page {currentPage} of {totalPages} | Search: "{searchQuery}"
            </p>
          </CardContent>
        </Card>

        {/* Anime List */}
        <div className="grid gap-4">
          {loading && animeList.length === 0 ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
              <p className="mt-2 text-gray-600">Loading anime...</p>
            </div>
          ) : animeList.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <p className="text-gray-600">No anime found. Try adjusting your search or add some anime.</p>
              </CardContent>
            </Card>
          ) : (
            animeList.map((anime) => (
              <Card key={anime.id}>
                <CardContent className="p-6">
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold">{anime.title}</h3>
                      {anime.title_english && anime.title_english !== anime.title && (
                        <p className="text-sm text-gray-600">{anime.title_english}</p>
                      )}
                      {anime.synopsis && (
                        <p className="text-sm text-gray-700 mt-2 line-clamp-2">{anime.synopsis}</p>
                      )}
                      <div className="flex flex-wrap gap-2 mt-3">
                        <Badge variant="secondary">{anime.type}</Badge>
                        <Badge variant="outline">{anime.status}</Badge>
                        {anime.episodes && <Badge variant="outline">{anime.episodes} episodes</Badge>}
                        {anime.year && <Badge variant="outline">{anime.year}</Badge>}
                        {anime.score && (
                          <Badge variant="outline" className="flex items-center gap-1">
                            <Star className="w-3 h-3" />
                            {anime.score}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 ml-4">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => viewEpisodes(anime)}
                        data-testid={`button-view-episodes-${anime.id}`}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => editAnime(anime)}
                        data-testid={`button-edit-anime-${anime.id}`}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => deleteAnime(anime)}
                        className="text-red-600 hover:text-red-700"
                        data-testid={`button-delete-anime-${anime.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-center space-x-2 mt-6">
            <Button
              variant="outline"
              disabled={currentPage === 1 || loading}
              onClick={() => loadAnime(currentPage - 1)}
            >
              Previous
            </Button>
            <span className="flex items-center px-4 text-sm">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              disabled={currentPage === totalPages || loading}
              onClick={() => loadAnime(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </main>

      {/* Edit/Add Anime Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedAnime ? 'Edit Anime' : 'Add New Anime'}</DialogTitle>
            <DialogDescription>
              {selectedAnime ? 'Update anime information' : 'Add a new anime to the database'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Anime title"
                />
              </div>
              <div>
                <Label htmlFor="title_english">English Title</Label>
                <Input
                  id="title_english"
                  value={formData.title_english}
                  onChange={(e) => setFormData({ ...formData, title_english: e.target.value })}
                  placeholder="English title"
                />
              </div>
              <div>
                <Label htmlFor="title_japanese">Japanese Title</Label>
                <Input
                  id="title_japanese"
                  value={formData.title_japanese}
                  onChange={(e) => setFormData({ ...formData, title_japanese: e.target.value })}
                  placeholder="Japanese title"
                />
              </div>
              <div>
                <Label htmlFor="synopsis">Synopsis</Label>
                <Textarea
                  id="synopsis"
                  value={formData.synopsis}
                  onChange={(e) => setFormData({ ...formData, synopsis: e.target.value })}
                  placeholder="Anime synopsis"
                  rows={4}
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="type">Type</Label>
                  <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ANIME_TYPES.map((type) => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="status">Status</Label>
                  <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ANIME_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>{status}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="episodes">Episodes</Label>
                  <Input
                    id="episodes"
                    type="number"
                    value={formData.episodes}
                    onChange={(e) => setFormData({ ...formData, episodes: e.target.value })}
                    placeholder="Number of episodes"
                  />
                </div>
                <div>
                  <Label htmlFor="duration">Duration (minutes)</Label>
                  <Input
                    id="duration"
                    type="number"
                    value={formData.duration}
                    onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                    placeholder="Episode duration"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="year">Year</Label>
                  <Input
                    id="year"
                    type="number"
                    value={formData.year}
                    onChange={(e) => setFormData({ ...formData, year: e.target.value })}
                    placeholder="Release year"
                  />
                </div>
                <div>
                  <Label htmlFor="season">Season</Label>
                  <Select value={formData.season} onValueChange={(value) => setFormData({ ...formData, season: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select season" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {SEASONS.map((season) => (
                        <SelectItem key={season} value={season}>{season}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="score">Score (0-10)</Label>
                  <Input
                    id="score"
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={formData.score}
                    onChange={(e) => setFormData({ ...formData, score: e.target.value })}
                    placeholder="Rating score"
                  />
                </div>
                <div>
                  <Label htmlFor="source">Source</Label>
                  <Input
                    id="source"
                    value={formData.source}
                    onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                    placeholder="e.g., Manga, Light Novel"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="aired_from">Aired From</Label>
                  <Input
                    id="aired_from"
                    type="date"
                    value={formData.aired_from}
                    onChange={(e) => setFormData({ ...formData, aired_from: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="aired_to">Aired To</Label>
                  <Input
                    id="aired_to"
                    type="date"
                    value={formData.aired_to}
                    onChange={(e) => setFormData({ ...formData, aired_to: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveAnime} disabled={loading}>
              {loading ? "Saving..." : selectedAnime ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Episodes Dialog */}
      <Dialog open={episodeDialogOpen} onOpenChange={setEpisodeDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Episodes - {selectedAnime?.title}</DialogTitle>
            <DialogDescription>
              View and manage episodes for this anime
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {episodes.length === 0 ? (
              <p className="text-center text-gray-600 py-8">No episodes found for this anime.</p>
            ) : (
              episodes.map((episode) => (
                <Card key={episode.id}>
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h4 className="font-medium">Episode {episode.episode_number}</h4>
                        {episode.title && <p className="text-sm text-gray-600">{episode.title}</p>}
                        {episode.synopsis && <p className="text-sm text-gray-700 mt-1">{episode.synopsis}</p>}
                        <div className="flex gap-2 mt-2">
                          {episode.duration && <Badge variant="outline">{episode.duration} min</Badge>}
                          {episode.aired && <Badge variant="outline">{new Date(episode.aired).toLocaleDateString()}</Badge>}
                          {episode.filler && <Badge variant="secondary">Filler</Badge>}
                        </div>
                        
                        {/* Servers */}
                        {(episode as any).servers && (episode as any).servers.length > 0 && (
                          <div className="mt-3">
                            <p className="text-sm font-medium text-gray-700 mb-2">Servers ({(episode as any).servers.length}):</p>
                            <div className="space-y-1">
                              {(episode as any).servers.map((server: any, serverIndex: number) => (
                                <div key={serverIndex} className="flex items-center justify-between bg-gray-50 p-2 rounded text-xs">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium">{server.server_name}</span>
                                    <Badge variant="outline" className="text-xs">{server.quality}</Badge>
                                    <Badge variant="outline" className="text-xs">{server.language}</Badge>
                                    {!server.is_active && <Badge variant="destructive" className="text-xs">Inactive</Badge>}
                                  </div>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editServer(server, episode)}
                                    className="h-6 px-2"
                                  >
                                    <Edit className="w-3 h-3" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center space-x-1 ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => editEpisode(episode)}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          <DialogFooter>
            <Button onClick={() => setEpisodeDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Episode Dialog */}
      <Dialog open={editEpisodeDialogOpen} onOpenChange={setEditEpisodeDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Episode</DialogTitle>
            <DialogDescription>
              Edit episode details for {selectedAnime?.title}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="episode_number">Episode Number</Label>
                <Input
                  id="episode_number"
                  type="number"
                  value={episodeFormData.episode_number}
                  onChange={(e) => setEpisodeFormData({ ...episodeFormData, episode_number: parseInt(e.target.value) || 1 })}
                />
              </div>
              <div>
                <Label htmlFor="duration">Duration (minutes)</Label>
                <Input
                  id="duration"
                  type="number"
                  value={episodeFormData.duration}
                  onChange={(e) => setEpisodeFormData({ ...episodeFormData, duration: parseInt(e.target.value) || 24 })}
                />
              </div>
            </div>
            
            <div>
              <Label htmlFor="episode_title">Title</Label>
              <Input
                id="episode_title"
                value={episodeFormData.title}
                onChange={(e) => setEpisodeFormData({ ...episodeFormData, title: e.target.value })}
                placeholder="Episode title"
              />
            </div>
            
            <div>
              <Label htmlFor="synopsis">Synopsis</Label>
              <Textarea
                id="synopsis"
                value={episodeFormData.synopsis}
                onChange={(e) => setEpisodeFormData({ ...episodeFormData, synopsis: e.target.value })}
                placeholder="Episode synopsis"
                rows={3}
              />
            </div>
            
            <div>
              <Label htmlFor="aired">Aired Date</Label>
              <Input
                id="aired"
                type="date"
                value={episodeFormData.aired}
                onChange={(e) => setEpisodeFormData({ ...episodeFormData, aired: e.target.value })}
              />
            </div>
            
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="filler"
                checked={episodeFormData.filler}
                onChange={(e) => setEpisodeFormData({ ...episodeFormData, filler: e.target.checked })}
              />
              <Label htmlFor="filler">Filler Episode</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditEpisodeDialogOpen(false)}>Cancel</Button>
            <Button onClick={saveEpisode}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Server Dialog */}
      <Dialog open={editServerDialogOpen} onOpenChange={setEditServerDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Server</DialogTitle>
            <DialogDescription>
              Edit server details for Episode {selectedEpisode?.episode_number}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div>
              <Label htmlFor="server_name">Server Name</Label>
              <Input
                id="server_name"
                value={serverFormData.server_name}
                onChange={(e) => setServerFormData({ ...serverFormData, server_name: e.target.value })}
                placeholder="Server name"
              />
            </div>
            
            <div>
              <Label htmlFor="video_url">Video URL</Label>
              <Input
                id="video_url"
                value={serverFormData.video_url}
                onChange={(e) => setServerFormData({ ...serverFormData, video_url: e.target.value })}
                placeholder="Video URL"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="quality">Quality</Label>
                <Select value={serverFormData.quality} onValueChange={(value) => setServerFormData({ ...serverFormData, quality: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="480p">480p</SelectItem>
                    <SelectItem value="720p">720p</SelectItem>
                    <SelectItem value="1080p">1080p</SelectItem>
                    <SelectItem value="1440p">1440p</SelectItem>
                    <SelectItem value="2160p">4K</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label htmlFor="language">Language</Label>
                <Select value={serverFormData.language} onValueChange={(value) => setServerFormData({ ...serverFormData, language: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sub">Subtitled</SelectItem>
                    <SelectItem value="dub">Dubbed</SelectItem>
                    <SelectItem value="raw">Raw</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="is_active"
                checked={serverFormData.is_active}
                onChange={(e) => setServerFormData({ ...serverFormData, is_active: e.target.checked })}
              />
              <Label htmlFor="is_active">Active Server</Label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditServerDialogOpen(false)}>Cancel</Button>
            <Button onClick={saveServer}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}