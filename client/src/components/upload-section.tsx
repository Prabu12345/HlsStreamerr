import { useState, useRef } from "react";
import { CloudUpload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import UploadQueue from "./upload-queue";

// Helper function to chunk a file
function chunkFile(file: File, chunkSize: number = 1024 * 1024): File[] {
  const chunks: File[] = [];
  let start = 0;
  let index = 0;
  
  while (start < file.size) {
    const end = Math.min(start + chunkSize, file.size);
    const chunk = file.slice(start, end);
    const chunkFile = new File([chunk], `chunk_${index}`, { type: file.type });
    chunks.push(chunkFile);
    start = end;
    index++;
  }
  
  return chunks;
}

export default function UploadSection() {
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Chunked upload mutation with real-time progress
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      try {
        // Step 1: Initialize upload
        const initResponse = await apiRequest("POST", "/api/videos/upload/init", {
          originalName: file.name,
          size: file.size,
          mimeType: file.type,
        });
        const initData = await initResponse.json();
        const { videoId } = initData;
        
        // Step 2: Upload chunks
        const chunks = chunkFile(file);
        const totalChunks = chunks.length;
        
        for (let i = 0; i < chunks.length; i++) {
          const formData = new FormData();
          formData.append("chunk", chunks[i]);
          formData.append("chunkIndex", i.toString());
          formData.append("totalChunks", totalChunks.toString());
          
          await apiRequest("POST", `/api/videos/upload/chunk/${videoId}`, formData);
        }
        
        return { videoId };
      } catch (error) {
        throw new Error(error instanceof Error ? error.message : "Upload failed");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/videos"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      toast({
        title: "Upload started!",
        description: "Your video is being uploaded with real-time progress tracking.",
      });
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error.message || "Please check file format and try again.",
        variant: "destructive",
      });
    },
  });

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    handleFiles(files);
  };

  const handleFiles = (files: File[]) => {
    const allowedTypes = ['video/mp4', 'video/avi', 'video/quicktime', 'video/x-msvideo', 'video/x-matroska'];
    const maxSize = 2 * 1024 * 1024 * 1024; // 2GB

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        toast({
          title: "Invalid file type",
          description: `${file.name} is not a supported video format. Only MP4, AVI, MOV, and MKV files are allowed.`,
          variant: "destructive",
        });
        continue;
      }

      if (file.size > maxSize) {
        toast({
          title: "File too large",
          description: `${file.name} exceeds the 2GB file size limit.`,
          variant: "destructive",
        });
        continue;
      }

      uploadMutation.mutate(file);
    }
  };

  return (
    <section className="mb-12">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-light text-gray-900 mb-4">Convert Videos to HLS Format</h2>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Upload your video files and convert them to HLS format for optimal streaming. 
          Supports MP4, AVI, MOV, and MKV formats.
        </p>
      </div>

      {/* Upload Zone */}
      <div
        className={`bg-white rounded-lg shadow-sm border-2 border-dashed transition-colors duration-200 p-8 text-center mb-6 ${
          dragActive 
            ? "border-primary bg-primary/5" 
            : "border-gray-300 hover:border-primary"
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <div className="mx-auto w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
          <CloudUpload className="text-2xl text-gray-500" />
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">Drop your video files here</h3>
        <p className="text-gray-600 mb-4">or click to browse from your computer</p>
        <Button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadMutation.isPending}
          className="bg-primary text-white hover:bg-primary/90"
        >
          {uploadMutation.isPending ? "Uploading..." : "Choose Files"}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".mp4,.avi,.mov,.mkv,video/mp4,video/avi,video/quicktime,video/x-msvideo,video/x-matroska"
          className="hidden"
          onChange={handleFileInput}
        />
        <p className="text-sm text-gray-500 mt-4">
          Maximum file size: 2GB. Supported formats: MP4, AVI, MOV, MKV
        </p>
      </div>

      <UploadQueue />
    </section>
  );
}
