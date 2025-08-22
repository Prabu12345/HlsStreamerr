import { Play, Upload, Video } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-cyan-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="container mx-auto px-4 py-16">
        <div className="text-center">
          <div className="mb-8">
            <Video className="w-16 h-16 mx-auto text-indigo-600 dark:text-indigo-400 mb-4" />
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 dark:text-white mb-4">
              VideoTranscode
            </h1>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
              Upload, transcode, and stream your videos with HLS format. 
              Get shareable embed links and enjoy seamless playback across all devices.
            </p>
          </div>
          
          <div className="mb-12">
            <Button 
              onClick={() => window.location.href = '/api/login'}
              size="lg"
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 text-lg"
            >
              Get Started
            </Button>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
              <Upload className="w-12 h-12 mx-auto text-indigo-600 dark:text-indigo-400 mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Easy Upload
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                Drag and drop your video files. Supports MP4, AVI, MOV, and MKV up to 2GB.
              </p>
            </div>

            <div className="text-center p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
              <Video className="w-12 h-12 mx-auto text-indigo-600 dark:text-indigo-400 mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                HLS Transcoding
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                Automatic conversion to HLS format with multiple quality levels (480p, 720p, 1080p).
              </p>
            </div>

            <div className="text-center p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
              <Play className="w-12 h-12 mx-auto text-indigo-600 dark:text-indigo-400 mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                Universal Streaming
              </h3>
              <p className="text-gray-600 dark:text-gray-300">
                Stream on any device with adaptive quality selection and embeddable player.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}