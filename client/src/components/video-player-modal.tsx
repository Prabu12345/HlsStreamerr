import { useEffect, useRef } from "react";
import { X, Download, Link } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { type Video } from "@shared/schema";

interface VideoPlayerModalProps {
  video: Video | null;
  isOpen: boolean;
  onClose: () => void;
}

declare global {
  interface Window {
    Plyr: any;
  }
}

export default function VideoPlayerModal({ video, isOpen, onClose }: VideoPlayerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<any>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && video?.hlsPath && videoRef.current && !playerRef.current) {
      // Load Plyr if not already loaded
      if (typeof window.Plyr !== "undefined") {
        playerRef.current = new window.Plyr(videoRef.current, {
          controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'settings', 'fullscreen'],
          settings: ['quality', 'speed'],
          quality: {
            default: 720,
            options: [1080, 720, 480]
          }
        });

        // Set HLS source
        videoRef.current.src = `/hls/${video.hlsPath}`;
      }
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [isOpen, video?.hlsPath]);

  const copyVideoLink = () => {
    if (!video) return;
    const link = `${window.location.origin}/video/${video.id}`;
    navigator.clipboard.writeText(link).then(() => {
      toast({
        title: "Link copied!",
        description: "Video link has been copied to clipboard.",
      });
    });
  };

  const formatFileSize = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  const formatTimeAgo = (date: string) => {
    const now = new Date();
    const past = new Date(date);
    const diffMs = now.getTime() - past.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    return `${diffDays} days ago`;
  };

  if (!video) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl w-full max-h-[90vh] overflow-hidden p-0">
        <div className="relative">
          <video
            ref={videoRef}
            className="w-full aspect-video"
            controls
            preload="metadata"
          >
            Your browser doesn't support HTML5 video.
          </video>
        </div>
        
        <div className="p-6">
          <DialogHeader className="mb-4">
            <DialogTitle className="text-xl">{video.originalName}</DialogTitle>
          </DialogHeader>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4 text-sm text-gray-600">
              <span>Multiple qualities available</span>
              <span>{formatFileSize(video.size)}</span>
              <span>Uploaded {formatTimeAgo(video.createdAt.toString())}</span>
            </div>
            <div className="flex items-center space-x-2">
              <Button variant="outline" onClick={copyVideoLink}>
                <Link className="mr-2 h-4 w-4" />
                Copy Link
              </Button>
              <Button asChild>
                <a href={`/hls/${video.hlsPath}`} download>
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </a>
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
