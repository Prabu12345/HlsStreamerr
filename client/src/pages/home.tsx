import { useState, useEffect } from "react";
import { Video, HardDrive, Upload, LogOut } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import UploadSection from "@/components/upload-section";
import VideoLibrary from "@/components/video-library";
import { Button } from "@/components/ui/button";
import { type Video as VideoType } from "@shared/schema";

export default function Home() {
  const [activeSection, setActiveSection] = useState<"upload" | "library">("upload");
  const { user, logoutMutation } = useAuth();
  const { toast } = useToast();

  const { data: stats } = useQuery<{totalUploads: number, successfulTranscodes: number, storageUsed: string}>({
    queryKey: ["/api/stats"],
    retry: false,
  });

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!user) {
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 1000);
    }
  }, [user]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Video className="text-primary text-2xl mr-3" />
              <h1 className="text-xl font-medium text-gray-900">VideoTranscode</h1>
            </div>
            <div className="flex items-center space-x-6">
              <nav className="hidden md:flex space-x-8">
                <button
                  onClick={() => setActiveSection("upload")}
                  className={`font-medium transition-colors ${
                    activeSection === "upload" ? "text-primary" : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  Upload
                </button>
                <button
                  onClick={() => setActiveSection("library")}
                  className={`font-medium transition-colors ${
                    activeSection === "library" ? "text-primary" : "text-gray-600 hover:text-gray-900"
                  }`}
                >
                  My Videos
                </button>
                <Button variant="ghost" asChild className="font-medium">
                  <a href="/anime">Anime Management</a>
                </Button>
              </nav>
              <Button
                variant="outline"
                size="sm"
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
                className="flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                {logoutMutation.isPending ? "Logging out..." : "Logout"}
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeSection === "upload" ? <UploadSection /> : <VideoLibrary />}

        {/* Stats Section */}
        <section className="mb-12">
          <h2 className="text-2xl font-light text-gray-900 mb-6">Usage Statistics</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-primary bg-opacity-10 rounded-lg flex items-center justify-center mr-4">
                  <Upload className="text-primary text-xl" />
                </div>
                <div>
                  <p className="text-2xl font-light text-gray-900">
                    {stats ? stats.totalUploads : 0}
                  </p>
                  <p className="text-sm text-gray-600">Videos Uploaded</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-success bg-opacity-10 rounded-lg flex items-center justify-center mr-4">
                  <Video className="text-success text-xl" />
                </div>
                <div>
                  <p className="text-2xl font-light text-gray-900">
                    {stats ? stats.successfulTranscodes : 0}
                  </p>
                  <p className="text-sm text-gray-600">Successful Transcodes</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="flex items-center">
                <div className="w-12 h-12 bg-secondary bg-opacity-10 rounded-lg flex items-center justify-center mr-4">
                  <HardDrive className="text-secondary text-xl" />
                </div>
                <div>
                  <p className="text-2xl font-light text-gray-900">
                    {stats ? stats.storageUsed : "0 GB"}
                  </p>
                  <p className="text-sm text-gray-600">Storage Used</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
