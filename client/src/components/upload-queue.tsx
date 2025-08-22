import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { FileVideo, CheckCircle, XCircle, Play, Link, Trash2, X, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { type Video } from "@shared/schema";
import { useLocation } from "wouter";

// Helper functions
const formatFileSize = (bytes: number) => {
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
};

const formatSpeed = (bytesPerSecond: number) => {
  const mbps = bytesPerSecond / (1024 * 1024);
  if (mbps < 1) {
    const kbps = bytesPerSecond / 1024;
    return `${kbps.toFixed(1)} KB/s`;
  }
  return `${mbps.toFixed(1)} MB/s`;
};

const formatTime = (seconds: number) => {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  if (minutes < 60) {
    return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
};

const formatTimeAgo = (date: string) => {
  const now = new Date();
  const past = new Date(date);
  const diffMs = now.getTime() - past.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins} minute${diffMins === 1 ? '' : 's'} ago`;
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
  return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
};

// Type for upload progress data
interface UploadProgressData {
  status: string;
  progress: number;
  bytesUploaded: number;
  totalBytes: number;
  uploadSpeed: number;
  estimatedTimeRemaining: number | null;
  transcodeProgress: number;
}

// Upload progress component with real-time updates
function UploadProgress({ videoId }: { videoId: string }) {
  const { data: progress } = useQuery<UploadProgressData>({
    queryKey: [`/api/videos/upload-progress/${videoId}`],
    refetchInterval: 1000, // Poll every second during upload
    enabled: true,
  });

  if (!progress || progress.status !== 'uploading') return null;

  return (
    <div>
      <Progress value={progress.progress} className="w-full mb-2" />
      <div className="flex justify-between text-sm text-gray-600 mb-1">
        <span>Uploading... {progress.progress}% complete</span>
        <span>{formatFileSize(progress.bytesUploaded)} / {formatFileSize(progress.totalBytes)}</span>
      </div>
      <div className="flex justify-between text-xs text-gray-500">
        <span>{progress.uploadSpeed ? formatSpeed(progress.uploadSpeed) : 'Calculating speed...'}</span>
        <span>
          {progress.estimatedTimeRemaining 
            ? `${formatTime(progress.estimatedTimeRemaining)} remaining`
            : 'Calculating time...'}
        </span>
      </div>
    </div>
  );
}

// Transcode progress component with enhanced information
function TranscodeProgress({ videoId, video }: { videoId: string, video: any }) {
  const { data: progress } = useQuery<UploadProgressData>({
    queryKey: [`/api/videos/upload-progress/${videoId}`],
    refetchInterval: 2000, // Poll every 2 seconds during transcoding
    enabled: video.status === 'transcoding',
  });

  const displayProgress = progress?.transcodeProgress || video.progress || 0;
  const estimatedTotal = video.estimatedTranscodeDuration;
  let estimatedRemaining = null;
  
  if (estimatedTotal && displayProgress > 0) {
    const elapsed = estimatedTotal * (displayProgress / 100);
    estimatedRemaining = estimatedTotal - elapsed;
  }

  return (
    <div>
      <Progress value={displayProgress} className="w-full mb-2" />
      <div className="flex justify-between text-sm text-gray-600 mb-1">
        <span>Transcoding... {displayProgress}% complete</span>
        <span>{video.duration ? `${video.duration}s duration` : 'Processing...'}</span>
      </div>
      <div className="flex justify-between text-xs text-gray-500">
        <span>Converting to HLS format</span>
        <span>
          {estimatedRemaining 
            ? `~${formatTime(Math.ceil(estimatedRemaining))} remaining`
            : 'Calculating time...'}
        </span>
      </div>
    </div>
  );
}

export default function UploadQueue() {
  const { data: videos = [], isLoading } = useQuery<Video[]>({
    queryKey: ["/api/videos"],
    refetchInterval: 2000, // Poll every 2 seconds for progress updates
  });

  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/videos/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/videos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({
        title: "Video deleted",
        description: "The video has been successfully deleted.",
      });
    },
    onError: () => {
      toast({
        title: "Delete failed",
        description: "Failed to delete the video. Please try again.",
        variant: "destructive",
      });
    },
  });

  const copyLink = (videoId: string) => {
    const link = `${window.location.origin}/video/${videoId}`;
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
  
  const formatSpeed = (bytesPerSecond: number) => {
    const mbps = bytesPerSecond / (1024 * 1024);
    if (mbps < 1) {
      const kbps = bytesPerSecond / 1024;
      return `${kbps.toFixed(1)} KB/s`;
    }
    return `${mbps.toFixed(1)} MB/s`;
  };
  
  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    if (minutes < 60) {
      return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  };

  const formatTimeAgo = (date: string) => {
    const now = new Date();
    const past = new Date(date);
    const diffMs = now.getTime() - past.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} minute${diffMins === 1 ? '' : 's'} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'} ago`;
    return `${diffDays} day${diffDays === 1 ? '' : 's'} ago`;
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "uploading":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">Uploading</span>;
      case "transcoding":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Transcoding</span>;
      case "completed":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">Complete</span>;
      case "failed":
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">Failed</span>;
      default:
        return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Unknown</span>;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="text-success" />;
      case "failed":
        return <XCircle className="text-error" />;
      default:
        return <FileVideo className="text-primary" />;
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <h3 className="text-lg font-medium text-gray-900">Upload Queue</h3>
        </div>
        <div className="p-6 text-center text-gray-500">Loading...</div>
      </div>
    );
  }

  if (videos.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
          <h3 className="text-lg font-medium text-gray-900">Upload Queue</h3>
        </div>
        <div className="p-8 text-center text-gray-500">
          <FileVideo className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <p>No videos uploaded yet. Start by uploading your first video above.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
        <h3 className="text-lg font-medium text-gray-900">Upload Queue</h3>
      </div>

      {videos.map((video, index) => (
        <div
          key={video.id}
          className={`px-6 py-4 ${index < videos.length - 1 ? "border-b border-gray-200" : ""}`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center">
              {getStatusIcon(video.status)}
              <div className="ml-3">
                <p className="font-medium text-gray-900">{video.originalName}</p>
                <p className="text-sm text-gray-600">{formatFileSize(video.size)}</p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              {getStatusBadge(video.status)}
              {video.status === "completed" && (
                <>
                  <Button
                    size="sm"
                    onClick={() => setLocation(`/video/${video.id}`)}
                    className="bg-primary text-white hover:bg-primary/90"
                  >
                    <Play className="mr-1 h-3 w-3" />
                    Play
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => copyLink(video.id)}
                  >
                    <Link className="h-4 w-4" />
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => deleteMutation.mutate(video.id)}
                disabled={deleteMutation.isPending}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {video.status === "uploading" && (
            <UploadProgress videoId={video.id} />
          )}
          
          {video.status === "transcoding" && (
            <TranscodeProgress videoId={video.id} video={video} />
          )}

          {video.status === "completed" && (
            <div className="flex items-center text-sm text-gray-600">
              <CheckCircle className="text-success mr-2 h-4 w-4" />
              <span>Transcoded to HLS • Multiple quality levels • {formatTimeAgo(video.updatedAt?.toString() || new Date().toISOString())}</span>
            </div>
          )}

          {video.status === "failed" && (
            <div className="flex items-center text-sm text-error">
              <XCircle className="mr-2 h-4 w-4" />
              <span>{video.errorMessage || "Transcoding failed: Unknown error occurred"}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
