import { sql } from 'drizzle-orm';
import {
  pgTable,
  text,
  integer,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const videos = pgTable("videos", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  filename: text("filename").notNull(),
  originalName: text("original_name").notNull(),
  size: integer("size").notNull(), // in bytes
  mimeType: text("mime_type").notNull(),
  status: text("status").notNull().default("uploading"), // uploading, transcoding, completed, failed
  progress: integer("progress").notNull().default(0), // 0-100
  // Upload progress tracking
  bytesUploaded: integer("bytes_uploaded").notNull().default(0), // bytes uploaded so far
  uploadSpeed: integer("upload_speed").default(0), // current upload speed in bytes/sec
  uploadStartedAt: timestamp("upload_started_at"), // when upload started
  // Transcode progress tracking
  transcodeStartedAt: timestamp("transcode_started_at"), // when transcoding started
  estimatedTranscodeDuration: integer("estimated_transcode_duration"), // estimated transcode time in seconds
  transcodeProgress: integer("transcode_progress").default(0), // actual transcode progress 0-100
  hlsPath: text("hls_path"), // path to HLS files
  duration: integer("duration"), // duration in seconds
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVideoSchema = createInsertSchema(videos).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVideo = z.infer<typeof insertVideoSchema>;
export type Video = typeof videos.$inferSelect;

export const uploadVideoSchema = z.object({
  filename: z.string().min(1),
  originalName: z.string().min(1),
  size: z.number().min(1),
  mimeType: z.string().min(1),
});

export type UploadVideo = z.infer<typeof uploadVideoSchema>;

// User storage table for username/password auth
export const users = pgTable("users", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  username: text("username").unique().notNull(),
  password: text("password").notNull(), // hashed password
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Anime API integration schemas
export const animeApiConfigSchema = z.object({
  apiUrl: z.string().url(),
  apiToken: z.string().min(1),
});

export type AnimeApiConfig = z.infer<typeof animeApiConfigSchema>;

// Anime data types for API integration
export type AnimeType = {
  id: number;
  title: string;
  title_english?: string;
  title_japanese?: string;
  synopsis?: string;
  type: string;
  source?: string;
  status: string;
  episodes?: number;
  duration?: number;
  rating?: string;
  score?: number;
  year?: number;
  season?: string;
  aired_from?: string;
  aired_to?: string;
  created_at: string;
  updated_at: string;
};

export type AnimeEpisode = {
  id: number;
  anime_id: number;
  episode_number: number;
  title?: string;
  title_japanese?: string;
  synopsis?: string;
  duration?: number;
  aired?: string;
  filler: boolean;
  created_at: string;
  updated_at: string;
};

export type AnimeServer = {
  id: number;
  episode_id: number;
  server_name: string;
  video_url: string;
  quality?: string;
  language?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type AnimeGenre = {
  id: number;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
};
