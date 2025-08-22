import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import VideoPlayer from "@/components/video-player";
import { AlertCircle, Loader2 } from "lucide-react";
import { type Video } from "@shared/schema";

export default function Embed() {
  const { id } = useParams<{ id: string }>();

  const { data: video, isLoading, error } = useQuery<Video>({
    queryKey: ["/api/videos", id],
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-white mb-4 mx-auto" />
          <p className="text-white">Loading video...</p>
        </div>
      </div>
    );
  }

  if (error || !video || video.status !== "completed") {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <div className="text-center p-8 bg-gray-900 rounded-lg">
          <AlertCircle className="w-12 h-12 text-red-400 mb-4 mx-auto" />
          <h1 className="text-xl font-semibold text-white mb-2">
            Video Not Available
          </h1>
          <p className="text-gray-400">
            This video is not found or still being processed.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      <VideoPlayer
        src={`/hls/${video.hlsPath}`}
        title={video.originalName}
        className="w-full h-screen"
      />
    </div>
  );
}