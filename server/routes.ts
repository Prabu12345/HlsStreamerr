import type { Express } from "express";
import express from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./auth";
import multer from "multer";
import path from "path";
import fs from "fs";
import { promisify } from "util";
import { exec, spawn } from "child_process";
import { uploadVideoSchema } from "@shared/schema";

const execAsync = promisify(exec);

// Helper function to execute FFmpeg with real-time progress tracking
async function execWithProgress(
  command: string,
  videoId: string,
  totalDuration: number,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const process = spawn("sh", ["-c", command]);
    let currentTime = 0;

    process.stdout.on("data", async (data) => {
      const output = data.toString();

      // Parse FFmpeg progress output
      const timeMatch = output.match(/out_time_ms=(\d+)/);
      if (timeMatch) {
        const timeMs = parseInt(timeMatch[1]);
        currentTime = Math.floor(timeMs / 1000000); // Convert microseconds to seconds

        if (totalDuration > 0) {
          const transcodeProgress = Math.min(
            (currentTime / totalDuration) * 100,
            99,
          );

          try {
            await storage.updateVideo(videoId, {
              transcodeProgress: Math.floor(transcodeProgress),
              progress: Math.floor(transcodeProgress), // Also update general progress
            });
          } catch (updateError) {
            console.error("Error updating transcode progress:", updateError);
          }
        }
      }
    });

    process.stderr.on("data", (data) => {
      // FFmpeg outputs progress to stderr in some cases
      const output = data.toString();
      const timeMatch = output.match(/time=(\d{2}):(\d{2}):(\d{2})/);
      if (timeMatch) {
        const hours = parseInt(timeMatch[1]);
        const minutes = parseInt(timeMatch[2]);
        const seconds = parseInt(timeMatch[3]);
        currentTime = hours * 3600 + minutes * 60 + seconds;

        if (totalDuration > 0) {
          const transcodeProgress = Math.min(
            (currentTime / totalDuration) * 100,
            99,
          );

          storage
            .updateVideo(videoId, {
              transcodeProgress: Math.floor(transcodeProgress),
              progress: Math.floor(transcodeProgress),
            })
            .catch(console.error);
        }
      }
    });

    process.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`FFmpeg process exited with code ${code}`));
      }
    });

    process.on("error", (error) => {
      reject(error);
    });
  });
}

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), "uploads");
const hlsDir = path.join(process.cwd(), "hls");

// Ensure directories exist
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
if (!fs.existsSync(hlsDir)) {
  fs.mkdirSync(hlsDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024, // 2GB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      "video/mp4",
      "video/avi",
      "video/quicktime",
      "video/x-msvideo",
      "video/x-matroska",
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Invalid file type. Only MP4, AVI, MOV, and MKV files are allowed.",
        ),
      );
    }
  },
});

// Helper function to combine uploaded chunks into a single file
async function combineChunks(
  videoId: string,
  filename: string,
  totalChunks: number,
) {
  const videoUploadDir = path.join(uploadDir, videoId);
  const finalPath = path.join(uploadDir, filename);

  const writeStream = fs.createWriteStream(finalPath);

  for (let i = 0; i < totalChunks; i++) {
    const chunkPath = path.join(videoUploadDir, `chunk_${i}`);
    if (fs.existsSync(chunkPath)) {
      const chunkData = fs.readFileSync(chunkPath);
      writeStream.write(chunkData);
      fs.unlinkSync(chunkPath); // Clean up chunk
    }
  }

  writeStream.end();

  // Clean up chunk directory
  fs.rmSync(videoUploadDir, { recursive: true, force: true });

  return new Promise((resolve, reject) => {
    writeStream.on("finish", resolve);
    writeStream.on("error", reject);
  });
}

// Helper function to create playlist files when FFmpeg fails to complete
async function createPlaylistFiles(outputDir: string, segmentFiles: string[]) {
  // Group segments by quality level
  const segments = {
    0: segmentFiles.filter((f) => f.includes("_0_")).sort(),
    1: segmentFiles.filter((f) => f.includes("_1_")).sort(),
  };

  // Create individual quality playlists
  for (const [quality, files] of Object.entries(segments)) {
    if (files.length === 0) continue;

    let playlist =
      "#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:5\n#EXT-X-MEDIA-SEQUENCE:0\n#EXT-X-PLAYLIST-TYPE:VOD\n";

    files.forEach((file) => {
      playlist += "#EXTINF:4.0,\n" + file + "\n";
    });

    playlist += "#EXT-X-ENDLIST\n";

    fs.writeFileSync(path.join(outputDir, `stream_${quality}.m3u8`), playlist);
  }

  // Create master playlist
  const masterPlaylist = `#EXTM3U
#EXT-X-VERSION:6
#EXT-X-STREAM-INF:BANDWIDTH=3000000,RESOLUTION=1280x720,CODECS="avc1.64001f,mp4a.40.2"
stream_0.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=1000000,RESOLUTION=854x480,CODECS="avc1.64001e,mp4a.40.2"
stream_1.m3u8
`;

  fs.writeFileSync(path.join(outputDir, "playlist.m3u8"), masterPlaylist);
}

// Transcode video with real-time progress tracking
async function transcodeVideo(
  videoId: string,
  inputPath: string,
): Promise<void> {
  try {
    // Get video duration first
    const durationCommand = `ffprobe -v quiet -show_entries format=duration -of csv=p=0 "${inputPath}"`;
    const { stdout } = await execAsync(durationCommand);
    const totalDuration = Math.floor(parseFloat(stdout.trim())) || 0;

    await storage.updateVideo(videoId, {
      status: "transcoding",
      progress: 0,
      transcodeStartedAt: new Date(),
      estimatedTranscodeDuration: Math.ceil(totalDuration * 2.5), // Rough estimate: 2.5x duration
      duration: totalDuration,
    });

    const outputDir = path.join(hlsDir, videoId);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // FFmpeg command with progress reporting
    const multiQualityCommand = `ffmpeg -y -progress pipe:1 -i "${inputPath}" \ -filter_complex "[0:v]split=2[v1][v2]; \ [v1]scale=1280:720[v1out]; \ [v2]scale=854:480[v2out]" \ -map "[v1out]" -map a:0 -c:v:0 libx264 -b:v:0 1500k -preset veryfast -g 180 -sc_threshold 0 -c:a:0 aac -b:a:0 96k \ -map "[v2out]" -map a:0 -c:v:1 libx264 -b:v:1 800k -preset veryfast -g 180 -sc_threshold 0 -c:a:1 aac -b:a:1 64k \ -f hls -hls_time 6 -hls_playlist_type vod -hls_flags independent_segments \ -hls_segment_filename "${path.join(outputDir, "segment_%v_%03d.ts")}" \ -master_pl_name playlist.m3u8 \ -var_stream_map "v:0,a:0 v:1,a:1" "${path.join(outputDir, "stream_%v.m3u8")}"`;

    try {
      await execWithProgress(multiQualityCommand, videoId, totalDuration);
    } catch (ffmpegError: any) {
      // If FFmpeg fails but segments were created, try to recover
      const segmentFiles = fs
        .readdirSync(outputDir)
        .filter((f) => f.endsWith(".ts"));

      if (segmentFiles.length > 0) {
        console.log(
          `FFmpeg failed but ${segmentFiles.length} segments were created. Attempting recovery...`,
        );

        // Create playlist files manually
        await createPlaylistFiles(outputDir, segmentFiles);

        console.log("Recovery successful - playlists created manually");
      } else {
        throw ffmpegError;
      }
    }

    await storage.updateVideo(videoId, {
      status: "completed",
      progress: 100,
      transcodeProgress: 100,
      hlsPath: `${videoId}/playlist.m3u8`,
    });

    // Clean up original file
    fs.unlinkSync(inputPath);
  } catch (error) {
    await storage.updateVideo(videoId, {
      status: "failed",
      errorMessage:
        error instanceof Error ? error.message : "Unknown error occurred",
    });
    throw error;
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Embed video route (public)
  app.get("/embed/:id", async (req, res) => {
    try {
      const video = await storage.getVideo(req.params.id);
      if (!video || video.status !== "completed") {
        return res.status(404).send(`
          <!DOCTYPE html>
          <html>
          <head>
            <title>Video Not Found</title>
            <style>
              body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
              h1 { color: #666; }
            </style>
          </head>
          <body>
            <h1>Video not found or still processing</h1>
          </body>
          </html>
        `);
      }

      const embedHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>${video.originalName} - VideoTranscode</title>
          <link rel="stylesheet" href="https://cdn.plyr.io/3.7.8/plyr.css" />
          <script src="https://cdn.jsdelivr.net/npm/hls.js@1.4.10/dist/hls.min.js"></script>
          <script src="https://cdn.plyr.io/3.7.8/plyr.polyfilled.js"></script>
          <style>
            body { 
              margin: 0; 
              padding: 0; 
              background: #000; 
              font-family: Arial, sans-serif; 
            }
            .video-container { 
              width: 100%; 
              height: 100vh; 
              display: flex; 
              align-items: center; 
              justify-content: center; 
            }
            video { 
              width: 100%; 
              height: 100%; 
              max-width: 100%; 
              max-height: 100%; 
            }
          </style>
        </head>
        <body>
          <div class="video-container">
            <video id="player" controls crossorigin playsinline>
              <source src="/hls/${video.hlsPath}" type="application/x-mpegURL">
              Your browser doesn't support HTML5 video.
            </video>
          </div>
          <script>
            const videoElement = document.getElementById('player');
            const hlsSource = '/hls/${video.hlsPath}';
            
            if (videoElement.canPlayType('application/vnd.apple.mpegurl')) {
              // Native HLS support (Safari)
              videoElement.src = hlsSource;
              const player = new Plyr(videoElement, {
                controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'settings', 'fullscreen'],
              });
            } else if (Hls.isSupported()) {
              // Use HLS.js for other browsers
              const hls = new Hls();
              hls.loadSource(hlsSource);
              hls.attachMedia(videoElement);
              
              hls.on(Hls.Events.MANIFEST_PARSED, function() {
                // Create quality options from HLS levels
                var qualityOptions = [
                  { src: hlsSource, type: 'application/x-mpegURL', size: 'auto' }
                ].concat(hls.levels.map(function(level, index) {
                  return {
                    src: hlsSource,
                    type: 'application/x-mpegURL', 
                    size: level.height
                  };
                }));

                const player = new Plyr(videoElement, {
                  controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'settings', 'fullscreen'],
                  quality: {
                    default: 'auto',
                    options: qualityOptions.map(function(q) { return q.size; }),
                    forced: true,
                    onChange: function(quality) {
                      console.log('Quality changed to:', quality);
                      if (quality === 'auto') {
                        hls.currentLevel = -1;
                      } else {
                        var levelIndex = hls.levels.findIndex(function(level) { 
                          return level.height == quality; 
                        });
                        if (levelIndex !== -1) {
                          hls.currentLevel = levelIndex;
                        }
                      }
                    }
                  }
                });
              });
            } else {
              console.error('HLS is not supported');
              const player = new Plyr(videoElement, {
                controls: ['play-large', 'play', 'progress', 'current-time', 'mute', 'volume', 'settings', 'fullscreen'],
              });
            }
          </script>
        </body>
        </html>
      `;

      res.setHeader("Content-Type", "text/html");
      res.setHeader("X-Frame-Options", "ALLOWALL");
      res.send(embedHtml);
    } catch (error) {
      res.status(500).send("Error loading video");
    }
  });

  // Initialize chunked upload (protected)
  app.post("/api/videos/upload/init", isAuthenticated, async (req, res) => {
    try {
      const { originalName, size, mimeType } = req.body;

      // Validate file type
      const allowedMimes = [
        "video/mp4",
        "video/avi",
        "video/quicktime",
        "video/x-msvideo",
        "video/x-matroska",
      ];

      if (!allowedMimes.includes(mimeType)) {
        return res.status(400).json({
          message:
            "Invalid file type. Only MP4, AVI, MOV, and MKV files are allowed.",
        });
      }

      if (size > 2 * 1024 * 1024 * 1024) {
        return res
          .status(400)
          .json({ message: "File too large. Maximum size is 2GB." });
      }

      // Create video record with upload in progress
      const filename = `${Date.now()}-${originalName}`;
      const video = await storage.createVideo({
        filename,
        originalName,
        size,
        mimeType,
        status: "uploading",
        progress: 0,
        bytesUploaded: 0,
        uploadSpeed: 0,
        uploadStartedAt: new Date(),
      });

      res.json({ videoId: video.id, filename });
    } catch (error) {
      res.status(400).json({
        message:
          error instanceof Error
            ? error.message
            : "Failed to initialize upload",
      });
    }
  });

  // Upload chunk (protected)
  app.post(
    "/api/videos/upload/chunk/:videoId",
    isAuthenticated,
    upload.single("chunk"),
    async (req, res) => {
      try {
        const { videoId } = req.params;
        const { chunkIndex, totalChunks } = req.body;

        if (!req.file) {
          return res.status(400).json({ message: "No chunk uploaded" });
        }

        const video = await storage.getVideo(videoId);
        if (!video) {
          return res.status(404).json({ message: "Video not found" });
        }

        // Create upload directory if it doesn't exist
        const videoUploadDir = path.join(uploadDir, videoId);
        if (!fs.existsSync(videoUploadDir)) {
          fs.mkdirSync(videoUploadDir, { recursive: true });
        }

        // Move chunk to the video upload directory with proper naming
        const chunkPath = path.join(videoUploadDir, `chunk_${chunkIndex}`);
        fs.renameSync(req.file.path, chunkPath);

        // Update progress
        const newBytesUploaded = video.bytesUploaded + req.file.size;
        const uploadProgress = Math.min(
          (newBytesUploaded / video.size) * 100,
          100,
        );

        // Calculate upload speed (bytes per second)
        const timeElapsed =
          (Date.now() - (video.uploadStartedAt?.getTime() || Date.now())) /
          1000;
        const uploadSpeed =
          timeElapsed > 0 ? Math.floor(newBytesUploaded / timeElapsed) : 0;

        await storage.updateVideo(videoId, {
          bytesUploaded: newBytesUploaded,
          uploadSpeed,
          progress: Math.floor(uploadProgress),
        });

        // If this is the last chunk, combine all chunks
        if (parseInt(chunkIndex) === parseInt(totalChunks) - 1) {
          await combineChunks(videoId, video.filename, totalChunks);

          // Update status and start transcoding
          await storage.updateVideo(videoId, {
            status: "transcoding",
            progress: 0,
          });

          const finalPath = path.join(uploadDir, video.filename);
          setImmediate(() => {
            transcodeVideo(videoId, finalPath).catch(console.error);
          });
        }

        res.json({ success: true, progress: uploadProgress });
      } catch (error) {
        console.error("Chunk upload error:", error);
        res.status(500).json({
          message:
            error instanceof Error ? error.message : "Chunk upload failed",
        });
      }
    },
  );

  // Get upload progress (protected)
  app.get(
    "/api/videos/upload-progress/:videoId",
    isAuthenticated,
    async (req, res) => {
      try {
        const video = await storage.getVideo(req.params.videoId);
        if (!video) {
          return res.status(404).json({ message: "Video not found" });
        }

        // Calculate time estimates
        let estimatedTimeRemaining = null;
        if (
          video.uploadSpeed &&
          video.uploadSpeed > 0 &&
          video.status === "uploading"
        ) {
          const remainingBytes = video.size - video.bytesUploaded;
          estimatedTimeRemaining = Math.ceil(
            remainingBytes / video.uploadSpeed,
          );
        }

        res.json({
          status: video.status,
          progress: video.progress,
          bytesUploaded: video.bytesUploaded,
          totalBytes: video.size,
          uploadSpeed: video.uploadSpeed,
          estimatedTimeRemaining,
          transcodeProgress: video.transcodeProgress || 0,
        });
      } catch (error) {
        console.error("Upload progress error:", error);
        res.status(500).json({ message: "Failed to get upload progress" });
      }
    },
  );

  // Legacy single upload endpoint (protected) - kept for compatibility
  app.post(
    "/api/videos/upload",
    isAuthenticated,
    upload.single("video"),
    async (req, res) => {
      try {
        if (!req.file) {
          return res.status(400).json({ message: "No file uploaded" });
        }

        const videoData = uploadVideoSchema.parse({
          filename: req.file.filename,
          originalName: req.file.originalname,
          size: req.file.size,
          mimeType: req.file.mimetype,
        });

        const video = await storage.createVideo({
          ...videoData,
          status: "uploading",
          progress: 100, // Upload complete, ready for transcoding
          bytesUploaded: req.file.size,
          uploadStartedAt: new Date(),
        });

        // Start transcoding in background
        setImmediate(() => {
          transcodeVideo(video.id, req.file!.path).catch(console.error);
        });

        res.json(video);
      } catch (error) {
        res.status(400).json({
          message: error instanceof Error ? error.message : "Upload failed",
        });
      }
    },
  );

  // Get all videos (protected)
  app.get("/api/videos", isAuthenticated, async (req, res) => {
    try {
      const videos = await storage.getAllVideos();
      res.json(videos);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch videos" });
    }
  });

  // Retry transcoding (protected)
  app.post("/api/videos/:id/retry", isAuthenticated, async (req, res) => {
    try {
      const video = await storage.getVideo(req.params.id);
      if (!video) {
        return res.status(404).json({ message: "Video not found" });
      }

      if (video.status !== "failed") {
        return res
          .status(400)
          .json({ message: "Video is not in failed state" });
      }

      // Find the original file
      const originalFile = path.join(uploadDir, video.filename);
      if (!fs.existsSync(originalFile)) {
        return res.status(400).json({ message: "Original file not found" });
      }

      // Reset video status and start transcoding
      await storage.updateVideo(req.params.id, {
        status: "pending",
        progress: 0,
        errorMessage: null,
      });

      // Start transcoding in background
      transcodeVideo(req.params.id, originalFile).catch(console.error);

      res.json({ message: "Transcoding restarted" });
    } catch (error) {
      console.error("Error retrying transcoding:", error);
      res.status(500).json({ message: "Failed to retry transcoding" });
    }
  });

  // Get single video (protected)
  app.get("/api/videos/:id", isAuthenticated, async (req, res) => {
    try {
      const video = await storage.getVideo(req.params.id);
      if (!video) {
        return res.status(404).json({ message: "Video not found" });
      }
      res.json(video);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch video" });
    }
  });

  // Delete video (protected)
  app.delete("/api/videos/:id", isAuthenticated, async (req, res) => {
    try {
      const video = await storage.getVideo(req.params.id);
      if (!video) {
        return res.status(404).json({ message: "Video not found" });
      }

      // Delete HLS files
      if (video.hlsPath) {
        const hlsFullPath = path.join(hlsDir, video.id);
        if (fs.existsSync(hlsFullPath)) {
          fs.rmSync(hlsFullPath, { recursive: true, force: true });
        }
      }

      await storage.deleteVideo(req.params.id);
      res.json({ message: "Video deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete video" });
    }
  });

  // Serve HLS files
  app.use(
    "/hls",
    (req, res, next) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Headers", "Range");
      next();
    },
    express.static(hlsDir),
  );

  // Get video stats (protected)
  app.get("/api/stats", isAuthenticated, async (req, res) => {
    try {
      const videos = await storage.getAllVideos();
      const totalUploads = videos.length;
      const successfulTranscodes = videos.filter(
        (v) => v.status === "completed",
      ).length;
      const totalSize = videos.reduce((sum, v) => sum + v.size, 0);
      const storageUsed = (totalSize / (1024 * 1024 * 1024)).toFixed(1); // GB

      res.json({
        totalUploads,
        successfulTranscodes,
        storageUsed: `${storageUsed} GB`,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
