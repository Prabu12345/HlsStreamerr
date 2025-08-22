# VideoTranscode Application

## Overview

VideoTranscode is a full-stack web application for uploading, transcoding, and streaming video files with user authentication and anime API integration. The application provides a clean interface for users to upload video files, automatically transcodes them into HLS (HTTP Live Streaming) format for optimized web delivery, offers a video player with quality selection, embedding capabilities, and integrates with an external anime API for managing anime episodes and streaming servers.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript, built using Vite for fast development and optimized production builds
- **UI Library**: Radix UI components with shadcn/ui styling system for consistent, accessible interface components
- **Styling**: Tailwind CSS with CSS custom properties for theming, including dark mode support
- **State Management**: TanStack Query (React Query) for server state management, caching, and data synchronization
- **Routing**: Wouter for lightweight client-side routing
- **Forms**: React Hook Form with Zod validation for type-safe form handling

### Backend Architecture
- **Runtime**: Node.js with Express.js server framework
- **Language**: TypeScript with ES modules for modern JavaScript features
- **API Design**: RESTful API endpoints with proper HTTP status codes and error handling
- **File Processing**: Multer for multipart file uploads with configurable size limits and MIME type validation
- **Video Transcoding**: FFmpeg integration for converting uploaded videos to HLS format with multiple quality levels
- **Development**: Vite integration for hot module replacement and development server

### Data Storage Solutions
- **Database**: SQLite with Drizzle ORM for type-safe database operations
- **Database Provider**: Local SQLite database file (database.sqlite)
- **Schema Management**: Custom migration script for table creation and setup
- **Session Storage**: In-memory session storage with memorystore
- **File Storage**: Local filesystem storage for uploaded videos and transcoded HLS segments

### Database Schema
- **Videos Table**: Stores video metadata including filename, original name, file size, MIME type, transcoding status, progress tracking, HLS path, duration, and timestamps
- **Users Table**: Stores user credentials with username and hashed password for authentication
- **Status Tracking**: Real-time progress updates during video transcoding process
- **Error Handling**: Error message storage for failed transcoding attempts

### Video Processing Pipeline
- **Upload Validation**: File type and size validation before processing
- **Transcoding**: Automatic conversion to HLS format with multiple quality levels (480p, 720p, 1080p)
- **Progress Tracking**: Real-time status updates during transcoding process
- **Storage Organization**: Structured file organization for original uploads and transcoded outputs

### Authentication & Authorization
- **Authentication System**: Simple username/password authentication with Passport.js Local Strategy
- **Session Management**: Express session-based authentication with in-memory session store
- **User Management**: SQLite-based user storage with hashed passwords using scrypt
- **Protected Routes**: All video operations require authentication; embed pages are public
- **Security**: CORS configuration, input validation, file type restrictions, and secure session handling
- **Default Account**: Admin user created automatically (username: admin, password: password123)

## External Dependencies

### Core Technologies
- **Database**: SQLite for local user and video data storage
- **Video Processing**: FFmpeg for video transcoding and HLS generation
- **File Upload**: Multer middleware for handling multipart/form-data
- **Anime API**: External anime API (api.demonoverlord.my.id) for anime data management

### UI Components & Styling
- **Component Library**: Radix UI primitives for accessible, unstyled components
- **Design System**: shadcn/ui for pre-styled component variants
- **Styling**: Tailwind CSS for utility-first styling
- **Icons**: Lucide React for consistent iconography

### Development & Build Tools
- **Build Tool**: Vite for fast development and optimized production builds
- **TypeScript**: Full type safety across frontend and backend
- **Validation**: Zod for runtime type validation and schema definition
- **Code Quality**: ESBuild for fast TypeScript compilation

### Video Streaming
- **Player**: Plyr.js for HTML5 video player with HLS support and integrated quality selector
- **Streaming Protocol**: HLS (HTTP Live Streaming) for adaptive bitrate streaming
- **Quality Selection**: Integrated Plyr.js quality selector with 1080p, 720p, 480p, and Auto options
- **Cross-Platform**: Both main video player page and embed pages use Plyr.io with quality selection

### State Management & Data Fetching
- **Server State**: TanStack Query for caching, synchronization, and background updates
- **Form State**: React Hook Form for efficient form state management
- **Real-time Updates**: Polling-based updates for transcoding progress

### Deployment & Environment
- **Runtime**: Node.js with Express server
- **Environment**: Replit-optimized configuration with development banners and error overlays
- **Build Output**: Separate client and server builds for production deployment

## Recent Changes (August 15, 2025)

### Anime API Integration
- **Anime Server Dialog**: Added dialog component for linking videos to anime episodes via external API
- **API Configuration**: Built-in support for api.demonoverlord.my.id with admin token
- **Episode Management**: Automatic episode creation and server addition for anime streaming
- **Search Integration**: Real-time anime search and selection from external API
- **URL Type Selection**: Users can choose between HLS link (direct stream) or embed link (player page) when adding episode servers

### Anime Management Page
- **Full CRUD Operations**: Complete interface for adding, editing, deleting, and viewing anime data
- **Advanced Filtering**: Search by title, filter by genre, status, and type
- **Episode Viewer**: Built-in episode browser with metadata display
- **Batch Operations**: Efficient management of large anime databases

### Video Player Enhancements
- **Add to Anime Button**: Direct integration from video pages to anime episode servers
- **HLS URL Generation**: Automatic video URL creation for anime server integration
- **Quality/Language Options**: Configurable server metadata for anime streaming
- **Flexible URL Options**: Support for both direct HLS streaming URLs and embed player links

### Authentication System
- **Migration Complete**: Successfully converted from Replit OAuth to username/password authentication
- **SQLite Integration**: Local user database with secure password hashing
- **Session Management**: In-memory session storage for development environment
- **Default Credentials**: Admin account (admin/password123) for immediate access