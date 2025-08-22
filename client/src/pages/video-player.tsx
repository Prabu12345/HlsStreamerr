import { useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Link as LinkIcon, Copy, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { type Video } from "@shared/schema";
import AnimeServerDialog from "@/components/anime-server-dialog";

declare global {
  interface Window {
    Plyr: any;
    Hls: any;
  }
}

export default function VideoPlayerPage() {
  const [, params] = useRoute("/video/:id");
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<any>(null);
  const hlsRef = useRef<any>(null);
  const { toast } = useToast();
  const [playerReady, setPlayerReady] = useState(false);
  const [showAnimeDialog, setShowAnimeDialog] = useState(false);

  const { data: video, isLoading } = useQuery<Video>({
    queryKey: ["/api/videos", params?.id],
    enabled: !!params?.id,
    retry: false,
  });

  // Load Plyr.js and HLS.js dynamically
  useEffect(() => {
    const loadPlyr = async () => {
      if (typeof window.Plyr === "undefined" || typeof window.Hls === "undefined") {
        // Load Plyr CSS
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://cdn.plyr.io/3.7.8/plyr.css";
        document.head.appendChild(link);

        // Load HLS.js first
        if (typeof window.Hls === "undefined") {
          const hlsScript = document.createElement("script");
          hlsScript.src = "https://cdn.jsdelivr.net/npm/hls.js@1.4.10/dist/hls.min.js";
          hlsScript.onload = () => {
            // Then load Plyr JS
            if (typeof window.Plyr === "undefined") {
              const plyrScript = document.createElement("script");
              plyrScript.src = "https://cdn.plyr.io/3.7.8/plyr.polyfilled.js";
              plyrScript.onload = () => setPlayerReady(true);
              document.body.appendChild(plyrScript);
            } else {
              setPlayerReady(true);
            }
          };
          document.body.appendChild(hlsScript);
        } else if (typeof window.Plyr === "undefined") {
          const plyrScript = document.createElement("script");
          plyrScript.src = "https://cdn.plyr.io/3.7.8/plyr.polyfilled.js";
          plyrScript.onload = () => setPlayerReady(true);
          document.body.appendChild(plyrScript);
        }
      } else {
        setPlayerReady(true);
      }
    };

    loadPlyr();
  }, []);

  // Initialize Plyr with HLS.js and quality selector when ready
  useEffect(() => {
    if (playerReady && videoRef.current && video?.hlsPath && !playerRef.current) {
      const video_element = videoRef.current;
      const hlsSource = `/hls/${video.hlsPath}`;

      // Check if HLS is natively supported (Safari) or if we need HLS.js
      if (video_element.canPlayType('application/vnd.apple.mpegurl')) {
        // Native HLS support (Safari)
        video_element.src = hlsSource;
        playerRef.current = new window.Plyr(video_element, {
          controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'settings', 'fullscreen'],
        });
      } else if (window.Hls && window.Hls.isSupported()) {
        // Use HLS.js for other browsers
        const hls = new window.Hls();
        hlsRef.current = hls;
        hls.loadSource(hlsSource);
        hls.attachMedia(video_element);
        
        hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
          // Create quality options from HLS levels
          const qualityOptions = [
            { src: hlsSource, type: 'application/x-mpegURL', size: 'auto' },
            ...hls.levels.map((level: any, index: number) => ({
              src: hlsSource,
              type: 'application/x-mpegURL', 
              size: level.height
            }))
          ];

          // Initialize Plyr after HLS manifest is loaded
          const player = new window.Plyr(video_element, {
            controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'settings', 'fullscreen'],
            quality: {
              default: 'auto',
              options: qualityOptions.map(q => q.size),
              forced: true,
              onChange: (quality: any) => {
                console.log('Quality changed to:', quality);
                if (quality === 'auto') {
                  hls.currentLevel = -1;
                } else {
                  const levelIndex = hls.levels.findIndex((level: any) => level.height == quality);
                  if (levelIndex !== -1) {
                    hls.currentLevel = levelIndex;
                  }
                }
              }
            }
          });
          
          playerRef.current = player;
        });
      } else {
        console.error('HLS is not supported in this browser');
        // Fallback - try direct video source (won't work for HLS but won't crash)
        video_element.src = hlsSource;
        playerRef.current = new window.Plyr(video_element, {
          controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'settings', 'fullscreen'],
        });
      }
    }

    return () => {
      if (playerRef.current && playerRef.current.destroy) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [playerReady, video?.hlsPath]);

  const copyVideoLink = () => {
    const link = `${window.location.origin}/video/${video?.id}`;
    navigator.clipboard.writeText(link).then(() => {
      toast({
        title: "Link copied!",
        description: "Video link has been copied to clipboard.",
      });
    });
  };

  const copyEmbedLink = () => {
    const embedLink = `${window.location.origin}/embed/${video?.id}`;
    navigator.clipboard.writeText(embedLink).then(() => {
      toast({
        title: "Embed link copied!",
        description: "Embed link has been copied to clipboard.",
      });
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading video...</p>
        </div>
      </div>
    );
  }

  if (!video) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Video not found</h1>
          <Button asChild>
            <a href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </a>
          </Button>
        </div>
      </div>
    );
  }

  if (video.status !== "completed") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">
            {video.status === "transcoding" ? "Video is still processing" : "Video processing failed"}
          </h1>
          <p className="text-gray-600 mb-4">
            {video.status === "transcoding" 
              ? `Progress: ${video.progress}%` 
              : video.errorMessage || "An error occurred during processing"}
          </p>
          <Button asChild>
            <a href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </a>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto p-4">
        <div className="mb-4">
          <Button variant="ghost" asChild>
            <a href="/">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Library
            </a>
          </Button>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="relative aspect-video">
            <video
              ref={videoRef}
              className="w-full h-full"
              controls
              preload="metadata"
              crossOrigin="anonymous"
              playsInline
            >
              Your browser doesn't support HTML5 video.
            </video>
          </div>

          <div className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">{video.originalName}</h1>
                <div className="flex items-center space-x-4 text-sm text-gray-600">
                  <span>Duration: {video.duration ? formatDuration(video.duration) : "Unknown"}</span>
                  <span>Size: {formatFileSize(video.size)}</span>
                  <span>Uploaded {new Date(video.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Button variant="outline" onClick={copyVideoLink}>
                  <LinkIcon className="mr-2 h-4 w-4" />
                  Copy Link
                </Button>
                <Button variant="outline" onClick={copyEmbedLink}>
                  <Copy className="mr-2 h-4 w-4" />
                  Copy Embed Link
                </Button>
                <Button variant="outline" onClick={() => setShowAnimeDialog(true)} data-testid="button-add-anime-server">
                  <Plus className="mr-2 h-4 w-4" />
                  Add to Anime
                </Button>
                <Button asChild>
                  <a href={`/hls/${video.hlsPath}`} download>
                    <Download className="mr-2 h-4 w-4" />
                    Download
                  </a>
                </Button>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="font-medium text-gray-900 mb-2">Video Information</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Format:</span>
                  <span className="ml-2 font-medium">HLS (Multiple qualities)</span>
                </div>
                <div>
                  <span className="text-gray-600">Status:</span>
                  <span className="ml-2 font-medium text-success">Completed</span>
                </div>
                <div>
                  <span className="text-gray-600">Original Format:</span>
                  <span className="ml-2 font-medium">{video.mimeType}</span>
                </div>
                <div>
                  <span className="text-gray-600">File ID:</span>
                  <span className="ml-2 font-mono text-xs">{video.id}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Anime Server Dialog */}
        <AnimeServerDialog
          video={video}
          open={showAnimeDialog}
          onOpenChange={setShowAnimeDialog}
        />
      </div>
    </div>
  );
}
