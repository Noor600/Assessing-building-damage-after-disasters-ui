"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Shield,
  Satellite,
  ClipboardList,
  BarChart3,
  Upload,
  Search,
  Eye,
  Download,
  X,
  AlertCircle,
  CheckCircle,
  Building2,
  Zap,
  FolderKanban,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Info,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Map,
  ArrowLeft,
  ChevronDown,
  ScanLine,
  Layers,
  FileText,
  CloudUpload,
  SlidersHorizontal,
  CheckCircle2,
  Rocket,
  Target,
  Lock,
  Cpu,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  ResponsiveContainer,
} from "recharts";

// Types
interface BuildingResult {
  id: string;
  bbox: [number, number, number, number];
  status: "no_damage" | "major_damage" | "destroyed";
  confidence: number;
  reason: string;
}

interface AnalysisResult {
  project_name: string;
  mode: "quick" | "project";
  model_used: string;
  summary_ar: string;
  stats: {
    total: number;
    no_damage: number;
    major_damage: number;
    destroyed: number;
    processing_seconds: number;
  };
  quality: {
    coverage_score: number;
    acceptance_rate: number;
    avg_confidence: number;
    severe_ratio: number;
    detector_candidates: number;
    final_detections: number;
  };
  results: BuildingResult[];
}

interface ProgressData {
  stage: string;
  message: string;
  percent: number;
  done: boolean;
  error: boolean;
}

interface HistoryRecord {
  id: number;
  created_at: string;
  project_name: string;
  mode: string;
  no_damage: number;
  major_damage: number;
  destroyed: number;
  total_buildings: number;
  avg_confidence: number;
  summary_ar: string;
  results?: BuildingResult[];
}

interface HistoryResponse {
  total: number;
  limit: number;
  offset: number;
  records: HistoryRecord[];
}

// Constants
const API_BASE = "http://localhost:8000";
const TABS = [
  { id: "analysis", label: "تحليل جديد", icon: Satellite },
  { id: "history", label: "السجل", icon: ClipboardList },
  { id: "stats", label: "الإحصاءات", icon: BarChart3 },
] as const;

type TabId = (typeof TABS)[number]["id"];

// Utility functions
const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
};

const getStatusLabel = (
  status: string
): { label: string; color: string; bgColor: string } => {
  switch (status) {
    case "no_damage":
      return {
        label: "سليم",
        color: "text-green-400",
        bgColor: "bg-green-500/20",
      };
    case "major_damage":
      return {
        label: "ضرر جسيم",
        color: "text-amber-400",
        bgColor: "bg-amber-500/20",
      };
    case "destroyed":
      return {
        label: "مدمّر",
        color: "text-red-400",
        bgColor: "bg-red-500/20",
      };
    default:
      return { label: status, color: "text-gray-400", bgColor: "bg-gray-500/20" };
  }
};

const generateUUID = (): string => {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

// Components
function CircularProgress({
  value,
  size = 80,
  strokeWidth = 8,
  color = "#3b82f6",
  label,
}: {
  value: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg className="transform -rotate-90" width={size} height={size}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#1f2937"
            strokeWidth={strokeWidth}
            fill="none"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-bold text-white">
            {Math.round(value)}%
          </span>
        </div>
      </div>
      <span className="text-sm text-gray-400">{label}</span>
    </div>
  );
}

function Toast({
  message,
  type,
  onClose,
}: {
  message: string;
  type: "error" | "success";
  onClose: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      className={`fixed bottom-4 left-4 z-50 flex items-center gap-3 rounded-lg px-4 py-3 shadow-lg transition-all ${
        type === "error" ? "bg-red-500/90" : "bg-green-500/90"
      }`}
    >
      {type === "error" ? (
        <AlertCircle className="h-5 w-5" />
      ) : (
        <CheckCircle className="h-5 w-5" />
      )}
      <span className="text-sm font-medium text-white">{message}</span>
      <button onClick={onClose} className="mr-2 hover:opacity-80">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function UploadZone({
  label,
  sublabel,
  file,
  onFileChange,
  accentColor,
}: {
  label: string;
  sublabel: string;
  file: File | null;
  onFileChange: (file: File | null) => void;
  accentColor: "blue" | "red";
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const previewUrl = file ? URL.createObjectURL(file) : null;

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile && droppedFile.type.startsWith("image/")) {
        onFileChange(droppedFile);
      }
    },
    [onFileChange]
  );

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      onFileChange(selectedFile);
    }
  };

  const borderColor =
    accentColor === "blue" ? "border-blue-500/50" : "border-red-500/50";
  const bgHover =
    accentColor === "blue" ? "hover:bg-blue-500/5" : "hover:bg-red-500/5";
  const iconColor = accentColor === "blue" ? "text-blue-400" : "text-red-400";
  const dragBg = accentColor === "blue" ? "bg-blue-500/10" : "bg-red-500/10";

  return (
    <div
      className={`relative flex min-h-[200px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 transition-all ${borderColor} ${bgHover} ${isDragging ? dragBg : "bg-[#111827]"}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
      />

      {previewUrl ? (
        <div className="flex flex-col items-center gap-3">
          <img
            src={previewUrl}
            alt="Preview"
            className="h-24 w-24 rounded-lg object-cover"
          />
          <p className="text-sm font-medium text-white">{file?.name}</p>
          <span
            className={`rounded-full px-2 py-1 text-xs ${accentColor === "blue" ? "bg-blue-500/20 text-blue-400" : "bg-red-500/20 text-red-400"}`}
          >
            {formatFileSize(file?.size || 0)}
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onFileChange(null);
            }}
            className="mt-2 text-xs text-gray-400 hover:text-white"
          >
            إزالة
          </button>
        </div>
      ) : (
        <>
          <Upload className={`mb-3 h-10 w-10 ${iconColor}`} />
          <p className="text-lg font-semibold text-white">{label}</p>
          <p className="text-sm text-gray-400">{sublabel}</p>
          <p className="mt-2 text-xs text-gray-500">
            اسحب وأفلت أو انقر للاختيار
          </p>
        </>
      )}
    </div>
  );
}

function ImageComparisonSlider({
  preImage,
  postImage,
  results,
}: {
  preImage: string;
  postImage: string;
  results: BuildingResult[];
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [sliderPos, setSliderPos] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [hoveredBuilding, setHoveredBuilding] = useState<BuildingResult | null>(
    null
  );
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Draw bounding boxes on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageLoaded) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);

      // Draw bounding boxes
      results.forEach((building) => {
        const [x, y, w, h] = building.bbox;
        let color: string;
        switch (building.status) {
          case "no_damage":
            color = "rgba(34, 197, 94, 0.6)";
            break;
          case "major_damage":
            color = "rgba(245, 158, 11, 0.6)";
            break;
          case "destroyed":
            color = "rgba(239, 68, 68, 0.6)";
            break;
          default:
            color = "rgba(156, 163, 175, 0.6)";
        }

        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = color.replace("0.6", "0.2");
        ctx.fillRect(x, y, w, h);
      });
    };
    img.src = postImage;
  }, [postImage, results, imageLoaded]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();

    if (isDragging) {
      const x = e.clientX - rect.left;
      const percentage = (x / rect.width) * 100;
      setSliderPos(Math.max(0, Math.min(100, percentage)));
    }

    // Check for building hover
    const canvas = canvasRef.current;
    if (canvas) {
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const canvasX = (e.clientX - rect.left) * scaleX;
      const canvasY = (e.clientY - rect.top) * scaleY;

      const hoveredResult = results.find((b) => {
        const [x, y, w, h] = b.bbox;
        return canvasX >= x && canvasX <= x + w && canvasY >= y && canvasY <= y + h;
      });

      if (hoveredResult) {
        setHoveredBuilding(hoveredResult);
        setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
      } else {
        setHoveredBuilding(null);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative h-[400px] w-full cursor-col-resize overflow-hidden rounded-xl bg-[#111827]"
      onMouseMove={handleMouseMove}
      onMouseDown={() => setIsDragging(true)}
      onMouseUp={() => setIsDragging(false)}
      onMouseLeave={() => {
        setIsDragging(false);
        setHoveredBuilding(null);
      }}
    >
      {/* Pre image (left side) */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
      >
        <img
          src={preImage}
          alt="قبل الكارثة"
          className="h-full w-full object-cover"
          onLoad={() => setImageLoaded(true)}
        />
        <div className="absolute bottom-4 right-4 rounded bg-blue-500/80 px-2 py-1 text-sm font-medium">
          قبل
        </div>
      </div>

      {/* Post image with overlays (right side) */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 0 0 ${sliderPos}%)` }}
      >
        <canvas
          ref={canvasRef}
          className="h-full w-full object-cover"
          style={{ display: imageLoaded ? "block" : "none" }}
        />
        <img
          src={postImage}
          alt="بعد الكارثة"
          className="h-full w-full object-cover"
          style={{ display: imageLoaded ? "none" : "block" }}
        />
        <div className="absolute bottom-4 left-4 rounded bg-red-500/80 px-2 py-1 text-sm font-medium">
          بعد
        </div>
      </div>

      {/* Slider handle */}
      <div
        className="absolute top-0 z-10 h-full w-1 bg-white shadow-lg"
        style={{ left: `${sliderPos}%`, transform: "translateX(-50%)" }}
      >
        <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-lg">
          <ChevronLeft className="h-4 w-4 text-gray-800" />
          <ChevronRight className="h-4 w-4 text-gray-800" />
        </div>
      </div>

      {/* Hover tooltip */}
      {hoveredBuilding && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg bg-[#1f2937] p-3 shadow-xl"
          style={{
            left: tooltipPos.x + 10,
            top: tooltipPos.y + 10,
          }}
        >
          <p className="font-semibold text-white">{hoveredBuilding.id}</p>
          <p className={getStatusLabel(hoveredBuilding.status).color}>
            {getStatusLabel(hoveredBuilding.status).label}
          </p>
          <p className="text-sm text-gray-400">
            الثقة: {(hoveredBuilding.confidence * 100).toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-gray-500">{hoveredBuilding.reason}</p>
        </div>
      )}
    </div>
  );
}

// Interactive Bbox Map Viewer Component
function BboxMapViewer({
  postImage,
  results,
}: {
  postImage: string;
  results: BuildingResult[];
}) {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Filter state
  const [activeFilters, setActiveFilters] = useState<Set<string>>(
    new Set(["no_damage", "major_damage", "destroyed"])
  );

  // View state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  // Interaction state
  const [hoveredBuilding, setHoveredBuilding] = useState<string | null>(null);
  const [pinnedBuilding, setPinnedBuilding] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Image loading state
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });

  // Filtered buildings
  const filteredBuildings = results.filter((b) => activeFilters.has(b.status));

  // Count by status
  const counts = {
    no_damage: results.filter((b) => b.status === "no_damage").length,
    major_damage: results.filter((b) => b.status === "major_damage").length,
    destroyed: results.filter((b) => b.status === "destroyed").length,
  };

  // Toggle filter
  const toggleFilter = (status: string) => {
    setActiveFilters((prev) => {
      const next = new Set(prev);
      if (next.has(status)) {
        next.delete(status);
      } else {
        next.add(status);
      }
      return next;
    });
  };

  // Toggle all filters
  const toggleAllFilters = () => {
    if (activeFilters.size === 3) {
      setActiveFilters(new Set());
    } else {
      setActiveFilters(new Set(["no_damage", "major_damage", "destroyed"]));
    }
  };

  // Load image
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imageRef.current = img;
      setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
      setImageLoaded(true);
    };
    img.src = postImage;
  }, [postImage]);

  // Draw canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img || !imageLoaded) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Set canvas size
    const containerWidth = canvasContainerRef.current?.clientWidth || 800;
    const containerHeight = canvasContainerRef.current?.clientHeight || 500;
    canvas.width = containerWidth;
    canvas.height = containerHeight;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Calculate scale to fit image
    const scale = Math.min(
      containerWidth / img.naturalWidth,
      containerHeight / img.naturalHeight
    );

    const scaledWidth = img.naturalWidth * scale * zoom;
    const scaledHeight = img.naturalHeight * scale * zoom;
    const offsetX = (containerWidth - scaledWidth) / 2 + pan.x;
    const offsetY = (containerHeight - scaledHeight) / 2 + pan.y;

    // Draw image
    ctx.drawImage(img, offsetX, offsetY, scaledWidth, scaledHeight);

    // Draw bounding boxes
    filteredBuildings.forEach((building) => {
      const [bx, by, bw, bh] = building.bbox;

      // Transform bbox coordinates
      const x = offsetX + (bx / img.naturalWidth) * scaledWidth;
      const y = offsetY + (by / img.naturalHeight) * scaledHeight;
      const w = (bw / img.naturalWidth) * scaledWidth;
      const h = (bh / img.naturalHeight) * scaledHeight;

      const isHovered = hoveredBuilding === building.id;
      const isPinned = pinnedBuilding === building.id;
      const isHighlighted = isHovered || isPinned;

      // Get color based on status
      let strokeColor: string;
      let fillColor: string;
      switch (building.status) {
        case "no_damage":
          strokeColor = isHighlighted ? "#4ade80" : "#22c55e";
          fillColor = isHighlighted ? "rgba(34, 197, 94, 0.2)" : "rgba(34, 197, 94, 0.1)";
          break;
        case "major_damage":
          strokeColor = isHighlighted ? "#fbbf24" : "#f59e0b";
          fillColor = isHighlighted ? "rgba(245, 158, 11, 0.2)" : "rgba(245, 158, 11, 0.1)";
          break;
        case "destroyed":
          strokeColor = isHighlighted ? "#f87171" : "#ef4444";
          fillColor = isHighlighted ? "rgba(239, 68, 68, 0.2)" : "rgba(239, 68, 68, 0.1)";
          break;
        default:
          strokeColor = "#9ca3af";
          fillColor = "rgba(156, 163, 175, 0.1)";
      }

      // Draw glow effect for highlighted buildings
      if (isHighlighted) {
        ctx.shadowColor = strokeColor;
        ctx.shadowBlur = 15;
      }

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isHighlighted ? 3 : 2;
      ctx.fillStyle = fillColor;

      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);

      // Reset shadow
      ctx.shadowBlur = 0;
    });
  }, [imageLoaded, zoom, pan, filteredBuildings, hoveredBuilding, pinnedBuilding]);

  // Handle canvas mouse events
  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img || !imageLoaded) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Handle panning
    if (isPanning) {
      setPan({
        x: pan.x + (e.clientX - panStart.x),
        y: pan.y + (e.clientY - panStart.y),
      });
      setPanStart({ x: e.clientX, y: e.clientY });
      return;
    }

    // Calculate image position
    const containerWidth = canvas.width;
    const containerHeight = canvas.height;
    const scale = Math.min(
      containerWidth / img.naturalWidth,
      containerHeight / img.naturalHeight
    );

    const scaledWidth = img.naturalWidth * scale * zoom;
    const scaledHeight = img.naturalHeight * scale * zoom;
    const offsetX = (containerWidth - scaledWidth) / 2 + pan.x;
    const offsetY = (containerHeight - scaledHeight) / 2 + pan.y;

    // Check if mouse is over any building
    const hoveredResult = filteredBuildings.find((building) => {
      const [bx, by, bw, bh] = building.bbox;
      const x = offsetX + (bx / img.naturalWidth) * scaledWidth;
      const y = offsetY + (by / img.naturalHeight) * scaledHeight;
      const w = (bw / img.naturalWidth) * scaledWidth;
      const h = (bh / img.naturalHeight) * scaledHeight;

      return mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
    });

    if (hoveredResult) {
      setHoveredBuilding(hoveredResult.id);
      setTooltipPos({ x: mouseX, y: mouseY });

      // Scroll to building in list
      const listItem = document.getElementById(`building-list-${hoveredResult.id}`);
      if (listItem && listRef.current) {
        listItem.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    } else {
      setHoveredBuilding(null);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (hoveredBuilding) {
      setPinnedBuilding(pinnedBuilding === hoveredBuilding ? null : hoveredBuilding);
    } else {
      setPinnedBuilding(null);
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 0 && !hoveredBuilding) {
      setIsPanning(true);
      setPanStart({ x: e.clientX, y: e.clientY });
    }
  };

  const handleCanvasMouseUp = () => {
    setIsPanning(false);
  };

  // Zoom controls
  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 4));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.5));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Click on building list item
  const handleBuildingClick = (building: BuildingResult) => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return;

    const containerWidth = canvas.width;
    const containerHeight = canvas.height;
    const scale = Math.min(
      containerWidth / img.naturalWidth,
      containerHeight / img.naturalHeight
    );

    const [bx, by, bw, bh] = building.bbox;
    const centerX = bx + bw / 2;
    const centerY = by + bh / 2;

    // Calculate pan to center on building
    const newZoom = 2;
    const scaledWidth = img.naturalWidth * scale * newZoom;
    const scaledHeight = img.naturalHeight * scale * newZoom;

    const targetX = (containerWidth / 2) - ((centerX / img.naturalWidth) * scaledWidth) - ((containerWidth - scaledWidth) / 2);
    const targetY = (containerHeight / 2) - ((centerY / img.naturalHeight) * scaledHeight) - ((containerHeight - scaledHeight) / 2);

    setZoom(newZoom);
    setPan({ x: targetX, y: targetY });
    setPinnedBuilding(building.id);
  };

  // Get current hovered or pinned building data
  const activeBuilding = results.find(
    (b) => b.id === (pinnedBuilding || hoveredBuilding)
  );

  if (results.length === 0) {
    return (
      <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
        <div className="flex items-center gap-3 mb-4">
          <Map className="h-6 w-6 text-blue-400" />
          <h3 className="text-lg font-semibold text-white">خريطة الأضرار التفاعلية</h3>
        </div>
        <div className="flex h-[400px] items-center justify-center text-gray-400">
          لا توجد مباني مكتشفة في هذا التحليل
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
      <div className="flex items-center gap-3 mb-4">
        <Map className="h-6 w-6 text-blue-400" />
        <h3 className="text-lg font-semibold text-white">خريطة الأضرار التفاعلية</h3>
      </div>

      <div className="flex gap-4" style={{ height: "500px" }}>
        {/* Left Panel - Filters & List (30%) */}
        <div className="w-[30%] flex flex-col gap-4">
          {/* Filter Bar */}
          <div className="space-y-3">
            <button
              onClick={toggleAllFilters}
              className={`w-full rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                activeFilters.size === 3
                  ? "bg-blue-500/20 text-blue-400"
                  : "bg-gray-800 text-gray-400 hover:text-white"
              }`}
            >
              {activeFilters.size === 3 ? "إخفاء الكل" : "عرض الكل"}
            </button>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => toggleFilter("no_damage")}
                className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-all ${
                  activeFilters.has("no_damage")
                    ? "bg-green-500/20 text-green-400 ring-1 ring-green-500/50"
                    : "bg-gray-800 text-gray-500"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-green-500" />
                سليم
                <span className="rounded-full bg-green-500/30 px-1.5 text-xs">
                  {counts.no_damage}
                </span>
              </button>

              <button
                onClick={() => toggleFilter("major_damage")}
                className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-all ${
                  activeFilters.has("major_damage")
                    ? "bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/50"
                    : "bg-gray-800 text-gray-500"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                ضرر جسيم
                <span className="rounded-full bg-amber-500/30 px-1.5 text-xs">
                  {counts.major_damage}
                </span>
              </button>

              <button
                onClick={() => toggleFilter("destroyed")}
                className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-all ${
                  activeFilters.has("destroyed")
                    ? "bg-red-500/20 text-red-400 ring-1 ring-red-500/50"
                    : "bg-gray-800 text-gray-500"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-red-500" />
                مدمّر
                <span className="rounded-full bg-red-500/30 px-1.5 text-xs">
                  {counts.destroyed}
                </span>
              </button>
            </div>
          </div>

          {/* Buildings List */}
          <div
            ref={listRef}
            className="flex-1 overflow-y-auto rounded-lg bg-[#0a0f1a] p-2 space-y-1"
          >
            {filteredBuildings.map((building) => {
              const status = getStatusLabel(building.status);
              const isActive = building.id === hoveredBuilding || building.id === pinnedBuilding;

              return (
                <div
                  key={building.id}
                  id={`building-list-${building.id}`}
                  onClick={() => handleBuildingClick(building)}
                  onMouseEnter={() => setHoveredBuilding(building.id)}
                  onMouseLeave={() => {
                    if (!pinnedBuilding) setHoveredBuilding(null);
                  }}
                  className={`cursor-pointer rounded-lg p-3 transition-all ${
                    isActive
                      ? "bg-gray-800 ring-1 ring-blue-500/50"
                      : "hover:bg-gray-800/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-white">
                      {building.id}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${status.bgColor} ${status.color}`}
                    >
                      {status.label}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-700">
                      <div
                        className="h-full bg-blue-500"
                        style={{ width: `${building.confidence * 100}%` }}
                      />
                    </div>
                    <span className="text-xs text-gray-400">
                      {(building.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              );
            })}

            {filteredBuildings.length === 0 && (
              <div className="flex h-full items-center justify-center text-sm text-gray-500">
                لا توجد مباني تطابق الفلاتر المحددة
              </div>
            )}
          </div>
        </div>

        {/* Right Panel - Map Canvas (70%) */}
        <div
          ref={canvasContainerRef}
          className="relative w-[70%] overflow-hidden rounded-lg bg-[#0a0f1a]"
        >
          {/* Loading skeleton */}
          {!imageLoaded && (
            <div className="absolute inset-0 animate-pulse bg-gray-800" />
          )}

          {/* Canvas */}
          <canvas
            ref={canvasRef}
            className={`h-full w-full ${isPanning ? "cursor-grabbing" : hoveredBuilding ? "cursor-pointer" : "cursor-grab"}`}
            onMouseMove={handleCanvasMouseMove}
            onMouseDown={handleCanvasMouseDown}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={() => {
              setIsPanning(false);
              if (!pinnedBuilding) setHoveredBuilding(null);
            }}
            onClick={handleCanvasClick}
          />

          {/* Zoom Controls */}
          <div className="absolute top-3 left-3 flex flex-col gap-1">
            <button
              onClick={handleZoomIn}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111827]/90 text-white transition-colors hover:bg-[#1f2937]"
              title="تكبير"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              onClick={handleZoomOut}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111827]/90 text-white transition-colors hover:bg-[#1f2937]"
              title="تصغير"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              onClick={handleResetView}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111827]/90 text-white transition-colors hover:bg-[#1f2937]"
              title="إعادة ضبط"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          {/* Legend */}
          <div className="absolute bottom-3 right-3 flex items-center gap-3 rounded-lg bg-[#111827]/90 px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
              <span className="text-gray-300">سليم</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              <span className="text-gray-300">ضرر جسيم</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              <span className="text-gray-300">مدمّر</span>
            </div>
            <div className="mr-2 border-r border-gray-700 pr-2 text-gray-400">
              إجمالي المباني المعروضة: {filteredBuildings.length} / {results.length}
            </div>
          </div>

          {/* Floating Tooltip */}
          {activeBuilding && (hoveredBuilding || pinnedBuilding) && (
            <div
              className="pointer-events-none absolute z-20 w-56 rounded-lg bg-[#1f2937]/95 p-3 shadow-xl backdrop-blur-sm"
              style={{
                left: Math.min(tooltipPos.x + 15, (canvasContainerRef.current?.clientWidth || 400) - 240),
                top: Math.min(tooltipPos.y + 15, (canvasContainerRef.current?.clientHeight || 300) - 150),
              }}
            >
              <p className="font-mono text-base font-bold text-white">
                {activeBuilding.id}
              </p>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${getStatusLabel(activeBuilding.status).bgColor} ${getStatusLabel(activeBuilding.status).color}`}
                >
                  {getStatusLabel(activeBuilding.status).label}
                </span>
              </div>
              <div className="mt-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-400">الثقة</span>
                  <span className="text-white">
                    {(activeBuilding.confidence * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-700">
                  <div
                    className="h-full bg-blue-500"
                    style={{ width: `${activeBuilding.confidence * 100}%` }}
                  />
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-xs text-gray-400">
                {activeBuilding.reason}
              </p>
              {pinnedBuilding && (
                <p className="mt-2 text-xs text-blue-400">انقر في مكان آخر للإغلاق</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Animated Counter Hook
function useCountUp(end: number, duration: number = 1500, start: boolean = false) {
  const [count, setCount] = useState(0);
  
  useEffect(() => {
    if (!start) return;
    
    let startTime: number;
    let animationFrame: number;
    
    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(easeOut * end));
      
      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };
    
    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [end, duration, start]);
  
  return count;
}

// Intersection Observer Hook
function useInView(threshold: number = 0.1) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    
    if (ref.current) {
      observer.observe(ref.current);
    }
    
    return () => observer.disconnect();
  }, [threshold]);
  
  return { ref, inView };
}

// Landing Page Component
function LandingPage({ onEnterDashboard }: { onEnterDashboard: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const statsRef = useInView(0.3);
  const featuresRef = useInView(0.1);
  const stepsRef = useInView(0.1);
  const classificationRef = useInView(0.1);

  // Stats counters
  const modelCount = useCountUp(3, 1500, statsRef.inView);
  const accuracyCount = useCountUp(95, 1500, statsRef.inView);
  const classCount = useCountUp(3, 1500, statsRef.inView);
  const localCount = useCountUp(100, 1500, statsRef.inView);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToFeatures = () => {
    document.getElementById("features")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white">
      {/* Animated Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-transparent to-transparent" />
        {/* Floating particles - using deterministic values to avoid hydration mismatch */}
        <div className="absolute inset-0">
          {[...Array(30)].map((_, i) => {
            const size = 2 + (i % 5);
            const left = (i * 3.33) % 100;
            const top = (i * 7.77) % 100;
            const duration = 10 + (i % 10);
            const delay = (i * 0.5) % 5;
            return (
              <div
                key={i}
                className="absolute rounded-full bg-blue-400/20"
                style={{
                  width: `${size}px`,
                  height: `${size}px`,
                  left: `${left}%`,
                  top: `${top}%`,
                  animation: `float ${duration}s ease-in-out infinite`,
                  animationDelay: `${delay}s`,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Navbar */}
      <nav
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? "bg-[#0a0f1a]/80 backdrop-blur-lg border-b border-gray-800"
            : "bg-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8 text-blue-500" />
            <span className="text-xl font-bold">منصة تقييم الأضرار</span>
          </div>
          <button
            onClick={onEnterDashboard}
            className="flex items-center gap-2 rounded-lg border border-blue-500 px-4 py-2 text-blue-400 transition-all hover:bg-blue-500/10"
          >
            <span>دخول المنصة</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center px-6 pt-20">
        <div className="text-center max-w-4xl mx-auto">
          {/* Animated Headline */}
          <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-6">
            {["تقييم", "أضرار", "المباني", "بدقة", "الذكاء", "الاصطناعي"].map(
              (word, i) => (
                <span
                  key={i}
                  className="inline-block opacity-0 animate-fadeSlideIn"
                  style={{ animationDelay: `${i * 0.15}s`, animationFillMode: "forwards" }}
                >
                  {word}{" "}
                </span>
              )
            )}
          </h1>

          {/* Subtitle */}
          <p className="text-lg md:text-xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            منصة متكاملة تحلل الصور الجوية قبل وبعد الكوارث وتصنف أضرار كل مبنى
            تلقائياً باستخدام نماذج بصرية متقدمة
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-10">
            <button
              onClick={onEnterDashboard}
              className="flex items-center gap-2 rounded-xl bg-blue-500 px-8 py-4 text-lg font-semibold transition-all hover:bg-blue-600 hover:scale-105 shadow-lg shadow-blue-500/25"
            >
              <Rocket className="h-5 w-5" />
              <span>ابدأ التحليل الآن</span>
            </button>
            <button
              onClick={scrollToFeatures}
              className="flex items-center gap-2 rounded-xl border border-gray-700 px-6 py-3 text-gray-300 transition-all hover:border-gray-500 hover:text-white"
            >
              <ChevronDown className="h-5 w-5" />
              <span>اكتشف المزيد</span>
            </button>
          </div>

          {/* Trust Badges */}
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-gray-400">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-400" />
              <span>تحليل في ثوانٍ</span>
            </div>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-green-400" />
              <span>دقة عالية</span>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-blue-400" />
              <span>بياناتك محلية 100%</span>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 animate-bounce">
          <ChevronDown className="h-8 w-8 text-gray-500" />
        </div>
      </section>

      {/* Animated Stats Bar */}
      <section
        ref={statsRef.ref}
        className="relative py-12 border-y border-gray-800 bg-gradient-to-r from-transparent via-blue-900/10 to-transparent"
      >
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 via-transparent to-blue-500/5" />
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="text-center">
            <div className="text-4xl md:text-5xl font-bold text-blue-400 mb-2">
              {modelCount}
            </div>
            <div className="text-gray-400">نماذج ذكاء اصطناعي</div>
          </div>
          <div className="text-center">
            <div className="text-4xl md:text-5xl font-bold text-green-400 mb-2">
              +{accuracyCount}%
            </div>
            <div className="text-gray-400">دقة الكشف</div>
          </div>
          <div className="text-center">
            <div className="text-4xl md:text-5xl font-bold text-amber-400 mb-2">
              {classCount}
            </div>
            <div className="text-gray-400">تصنيفات للأضرار</div>
          </div>
          <div className="text-center">
            <div className="text-4xl md:text-5xl font-bold text-purple-400 mb-2">
              {localCount}%
            </div>
            <div className="text-gray-400">معالجة محلية</div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" ref={featuresRef.ref} className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-16">
            كيف تعمل المنصة؟
          </h2>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Feature Card 1 */}
            <div
              className={`group relative rounded-2xl border border-gray-800 bg-[#111827] p-8 transition-all duration-500 hover:border-blue-500/50 hover:-translate-y-2 hover:shadow-xl hover:shadow-blue-500/10 ${
                featuresRef.inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
              }`}
              style={{ transitionDelay: "0ms" }}
            >
              <div className="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/10">
                <ScanLine className="h-8 w-8 text-blue-400" />
              </div>
              <h3 className="text-xl font-bold mb-3">كشف المباني تلقائياً</h3>
              <p className="text-gray-400 mb-6 leading-relaxed">
                نموذج SegFormer يحدد كل مبنى في الصورة الجوية بدقة عالية حتى في
                المناطق الكثيفة
              </p>
              <div className="inline-flex items-center rounded-full bg-blue-500/10 px-3 py-1 text-xs text-blue-400">
                SegFormer B2 · LoveDA
              </div>
            </div>

            {/* Feature Card 2 */}
            <div
              className={`group relative rounded-2xl border border-gray-800 bg-[#111827] p-8 transition-all duration-500 hover:border-amber-500/50 hover:-translate-y-2 hover:shadow-xl hover:shadow-amber-500/10 ${
                featuresRef.inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
              }`}
              style={{ transitionDelay: "100ms" }}
            >
              <div className="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-transparent via-amber-500 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10">
                <Layers className="h-8 w-8 text-amber-400" />
              </div>
              <h3 className="text-xl font-bold mb-3">مقارنة قبل وبعد</h3>
              <p className="text-gray-400 mb-6 leading-relaxed">
                نماذج بصرية VLM تقارن كل مبنى في الصورتين وتصنفه: سليم، ضرر
                جسيم، أو مدمّر
              </p>
              <div className="inline-flex items-center rounded-full bg-amber-500/10 px-3 py-1 text-xs text-amber-400">
                GPT-4.1 Vision · Gemini Flash
              </div>
            </div>

            {/* Feature Card 3 */}
            <div
              className={`group relative rounded-2xl border border-gray-800 bg-[#111827] p-8 transition-all duration-500 hover:border-green-500/50 hover:-translate-y-2 hover:shadow-xl hover:shadow-green-500/10 ${
                featuresRef.inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
              }`}
              style={{ transitionDelay: "200ms" }}
            >
              <div className="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-transparent via-green-500 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
              <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-green-500/10">
                <FileText className="h-8 w-8 text-green-400" />
              </div>
              <h3 className="text-xl font-bold mb-3">تقارير فورية بالعربية</h3>
              <p className="text-gray-400 mb-6 leading-relaxed">
                ملخص عربي تلقائي + جدول مفصّل + تصدير Excel + خريطة تفاعلية
                لجميع النتائج
              </p>
              <div className="inline-flex items-center rounded-full bg-green-500/10 px-3 py-1 text-xs text-green-400">
                SQLite · Export Ready
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works - Steps Section */}
      <section ref={stepsRef.ref} className="py-24 px-6 bg-[#0d1321]">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-16">
            ثلاث خطوات فقط
          </h2>

          <div className="relative">
            {/* Connecting line (desktop) */}
            <div className="hidden md:block absolute top-16 left-1/2 -translate-x-1/2 w-2/3 h-0.5 bg-gradient-to-r from-blue-500 via-amber-500 to-green-500 opacity-30" />

            <div className="grid md:grid-cols-3 gap-12 md:gap-8">
              {/* Step 1 */}
              <div
                className={`text-center transition-all duration-500 ${
                  stepsRef.inView ? "opacity-100 translate-x-0" : "opacity-0 translate-x-10"
                }`}
                style={{ transitionDelay: "0ms" }}
              >
                <div className="relative mb-6 flex justify-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-500/20 ring-4 ring-blue-500/30">
                    <CloudUpload className="h-10 w-10 text-blue-400" />
                  </div>
                  <div className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-blue-500 text-sm font-bold">
                    1
                  </div>
                </div>
                <h3 className="text-xl font-bold mb-3">ارفع الصور</h3>
                <p className="text-gray-400 leading-relaxed">
                  ارفع صورة المنطقة قبل الكارثة وبعدها. يدعم JPG و PNG حتى 20MB
                </p>
              </div>

              {/* Step 2 */}
              <div
                className={`text-center transition-all duration-500 ${
                  stepsRef.inView ? "opacity-100 translate-x-0" : "opacity-0 translate-x-10"
                }`}
                style={{ transitionDelay: "150ms" }}
              >
                <div className="relative mb-6 flex justify-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-500/20 ring-4 ring-amber-500/30">
                    <SlidersHorizontal className="h-10 w-10 text-amber-400" />
                  </div>
                  <div className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-amber-500 text-sm font-bold">
                    2
                  </div>
                </div>
                <h3 className="text-xl font-bold mb-3">اختر الوضع</h3>
                <p className="text-gray-400 leading-relaxed">
                  وضع سريع للنتائج الفورية، أو وضع المشروع للتحليل المعمّق مع تتبع
                  التقدم
                </p>
              </div>

              {/* Step 3 */}
              <div
                className={`text-center transition-all duration-500 ${
                  stepsRef.inView ? "opacity-100 translate-x-0" : "opacity-0 translate-x-10"
                }`}
                style={{ transitionDelay: "300ms" }}
              >
                <div className="relative mb-6 flex justify-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-500/20 ring-4 ring-green-500/30">
                    <CheckCircle2 className="h-10 w-10 text-green-400" />
                  </div>
                  <div className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-green-500 text-sm font-bold">
                    3
                  </div>
                </div>
                <h3 className="text-xl font-bold mb-3">احصل على النتائج</h3>
                <p className="text-gray-400 leading-relaxed">
                  خريطة تفاعلية، إحصاءات، ملخص عربي، وتصدير Excel — كل شيء في
                  ثوانٍ
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Damage Classification Preview */}
      <section ref={classificationRef.ref} className="py-24 px-6">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-16">
            تصنيف واضح لكل مبنى
          </h2>

          <div className="grid md:grid-cols-3 gap-8">
            {/* No Damage Card */}
            <div
              className={`relative overflow-hidden rounded-2xl border-r-4 border-green-500 bg-[#111827] p-6 transition-all duration-500 ${
                classificationRef.inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
              }`}
              style={{ transitionDelay: "0ms" }}
            >
              <div className="absolute inset-0 animate-pulse-slow bg-gradient-to-l from-green-500/5 to-transparent" />
              <div className="relative">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-green-500/20 px-3 py-1.5 text-green-400">
                  <span className="h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse" />
                  <span className="font-medium">سليم</span>
                </div>
                <p className="text-gray-300 mb-6 leading-relaxed">
                  لا توجد تغييرات مرئية بين الصورتين
                </p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-400">الثقة</span>
                    <span className="text-green-400 font-medium">94%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-800">
                    <div
                      className="h-full bg-gradient-to-l from-green-400 to-green-600 transition-all duration-1000"
                      style={{ width: classificationRef.inView ? "94%" : "0%" }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Major Damage Card */}
            <div
              className={`relative overflow-hidden rounded-2xl border-r-4 border-amber-500 bg-[#111827] p-6 transition-all duration-500 ${
                classificationRef.inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
              }`}
              style={{ transitionDelay: "150ms" }}
            >
              <div className="absolute inset-0 animate-pulse-slow bg-gradient-to-l from-amber-500/5 to-transparent" />
              <div className="relative">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-500/20 px-3 py-1.5 text-amber-400">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500 animate-pulse" />
                  <span className="font-medium">ضرر جسيم</span>
                </div>
                <p className="text-gray-300 mb-6 leading-relaxed">
                  تشققات واضحة في الهيكل الخارجي مع انهيار جزئي
                </p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-400">الثقة</span>
                    <span className="text-amber-400 font-medium">81%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-800">
                    <div
                      className="h-full bg-gradient-to-l from-amber-400 to-amber-600 transition-all duration-1000"
                      style={{ width: classificationRef.inView ? "81%" : "0%" }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Destroyed Card */}
            <div
              className={`relative overflow-hidden rounded-2xl border-r-4 border-red-500 bg-[#111827] p-6 transition-all duration-500 ${
                classificationRef.inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
              }`}
              style={{ transitionDelay: "300ms" }}
            >
              <div className="absolute inset-0 animate-pulse-slow bg-gradient-to-l from-red-500/5 to-transparent" />
              <div className="relative">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-red-500/20 px-3 py-1.5 text-red-400">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
                  <span className="font-medium">مدمّر</span>
                </div>
                <p className="text-gray-300 mb-6 leading-relaxed">
                  انهيار كلي للمبنى لا تتطابق أي ملامح هيكلية
                </p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-400">الثقة</span>
                    <span className="text-red-400 font-medium">97%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-800">
                    <div
                      className="h-full bg-gradient-to-l from-red-400 to-red-600 transition-all duration-1000"
                      style={{ width: classificationRef.inView ? "97%" : "0%" }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-24 px-6 bg-gradient-to-b from-[#0f172a] to-[#1e3a5f]">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            جاهز لتقييم منطقتك؟
          </h2>
          <p className="text-xl text-gray-300 mb-10">
            ابدأ الآن — مجاني، محلي، بدون رفع بيانات لأي خادم خارجي
          </p>
          <button
            onClick={onEnterDashboard}
            className="inline-flex items-center gap-3 rounded-xl bg-blue-500 px-10 py-5 text-xl font-semibold transition-all hover:bg-blue-600 hover:scale-105 shadow-2xl shadow-blue-500/30"
          >
            <Rocket className="h-6 w-6" />
            <span>ابدأ التحليل</span>
          </button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-gray-800">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-gray-400">
            <Shield className="h-5 w-5 text-blue-500" />
            <span>منصة تقييم أضرار المباني © 2025</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Cpu className="h-4 w-4" />
            <span>مبني بـ FastAPI · SegFormer · OpenRouter · Ollama</span>
          </div>
        </div>
      </footer>

      {/* CSS Animations */}
      <style jsx global>{`
        @keyframes fadeSlideIn {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        
        @keyframes float {
          0%, 100% {
            transform: translateY(0) translateX(0);
          }
          25% {
            transform: translateY(-20px) translateX(10px);
          }
          50% {
            transform: translateY(-10px) translateX(-10px);
          }
          75% {
            transform: translateY(-30px) translateX(5px);
          }
        }
        
        .animate-fadeSlideIn {
          animation: fadeSlideIn 0.6s ease-out;
        }
        
        .animate-pulse-slow {
          animation: pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite;
        }
        
        html {
          scroll-behavior: smooth;
        }
        
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
          html {
            scroll-behavior: auto;
          }
        }
      `}</style>
    </div>
  );
}

// Main Dashboard Component
export default function DamageAssessmentDashboard() {
  // View state for landing vs dashboard
  const [view, setView] = useState<"landing" | "dashboard">("landing");
  
  // State
  const [activeTab, setActiveTab] = useState<TabId>("analysis");
  const [backendStatus, setBackendStatus] = useState<"connected" | "disconnected">("disconnected");
  const [toast, setToast] = useState<{
    message: string;
    type: "error" | "success";
  } | null>(null);

  // Analysis tab state
  const [preImage, setPreImage] = useState<File | null>(null);
  const [postImage, setPostImage] = useState<File | null>(null);
  const [projectName, setProjectName] = useState("");
  const [analysisMode, setAnalysisMode] = useState<"quick" | "project">("quick");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [preImageUrl, setPreImageUrl] = useState<string>("");
  const [postImageUrl, setPostImageUrl] = useState<string>("");

  // History tab state
  const [historyData, setHistoryData] = useState<HistoryResponse | null>(null);
  const [historyPage, setHistoryPage] = useState(0);
  const [historySearch, setHistorySearch] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<HistoryRecord | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Buildings table state
  const [buildingsPage, setBuildingsPage] = useState(0);
  const [buildingsSort, setBuildingsSort] = useState<{
    field: "status" | "confidence";
    dir: "asc" | "desc";
  }>({ field: "confidence", dir: "desc" });

  // Health check polling
  useEffect(() => {
    const checkHealth = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/v1/health`);
        if (res.ok) {
          setBackendStatus("connected");
        } else {
          setBackendStatus("disconnected");
        }
      } catch {
        setBackendStatus("disconnected");
      }
    };

    checkHealth();
    const interval = setInterval(checkHealth, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/history?limit=20&offset=${historyPage * 20}`
      );
      if (res.ok) {
        const data = await res.json();
        setHistoryData(data);
      } else {
        throw new Error("فشل في جلب السجلات");
      }
    } catch {
      setToast({ message: "فشل في جلب السجلات", type: "error" });
    } finally {
      setIsLoadingHistory(false);
    }
  }, [historyPage]);

  // Fetch history when tab changes
  useEffect(() => {
    if (activeTab === "history" || activeTab === "stats") {
      fetchHistory();
    }
  }, [activeTab, historyPage, fetchHistory]);

  const fetchRecordDetails = async (id: number) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/history/${id}`);
      if (res.ok) {
        const data = await res.json();
        setSelectedRecord(data);
      } else {
        throw new Error("فشل في جلب تفاصيل السجل");
      }
    } catch {
      setToast({ message: "فشل في جلب تفاصيل السجل", type: "error" });
    }
  };

  const startAnalysis = async () => {
    if (!preImage || !postImage) return;

    setIsAnalyzing(true);
    setProgress(null);
    setAnalysisResult(null);

    const requestId = generateUUID();
    const formData = new FormData();
    formData.append("pre_image", preImage);
    formData.append("post_image", postImage);
    formData.append("mode", analysisMode);
    if (projectName) formData.append("project_name", projectName);

    // Store image URLs for comparison
    setPreImageUrl(URL.createObjectURL(preImage));
    setPostImageUrl(URL.createObjectURL(postImage));

    try {
      // Start polling progress
      const pollProgress = async () => {
        try {
          const res = await fetch(`${API_BASE}/api/v1/progress/${requestId}`);
          if (res.ok) {
            const data: ProgressData = await res.json();
            setProgress(data);
            if (data.error) {
              setIsAnalyzing(false);
              setToast({ message: data.message || "حدث خطأ في التحليل", type: "error" });
              return;
            }
            if (!data.done) {
              setTimeout(pollProgress, 1500);
            }
          }
        } catch {
          // Continue polling even on error
          setTimeout(pollProgress, 1500);
        }
      };

      // Start analysis request
      const analyzeRes = await fetch(`${API_BASE}/api/v1/analyze`, {
        method: "POST",
        headers: {
          "X-Request-Id": requestId,
        },
        body: formData,
      });

      // Start polling after request is sent
      pollProgress();

      if (analyzeRes.ok) {
        const result: AnalysisResult = await analyzeRes.json();
        setAnalysisResult(result);
        setProgress({ stage: "done", message: "اكتمل التحليل", percent: 100, done: true, error: false });
        setToast({ message: "تم إكمال التحليل بنجاح", type: "success" });
      } else {
        throw new Error("فشل في التحليل");
      }
    } catch {
      setToast({ message: "حدث خطأ أثناء التحليل", type: "error" });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleExport = () => {
    window.location.href = `${API_BASE}/api/v1/export`;
  };

  // Sorted and paginated buildings
  const getSortedBuildings = (buildings: BuildingResult[]) => {
    const sorted = [...buildings].sort((a, b) => {
      if (buildingsSort.field === "confidence") {
        return buildingsSort.dir === "asc"
          ? a.confidence - b.confidence
          : b.confidence - a.confidence;
      }
      const statusOrder = { destroyed: 0, major_damage: 1, no_damage: 2 };
      const aOrder = statusOrder[a.status];
      const bOrder = statusOrder[b.status];
      return buildingsSort.dir === "asc" ? aOrder - bOrder : bOrder - aOrder;
    });
    return sorted;
  };

  // Filter history by search
  const filteredHistory = historyData?.records.filter((r) =>
    r.project_name?.toLowerCase().includes(historySearch.toLowerCase())
  );

  // Stats calculations
  const calculateStats = () => {
    if (!historyData?.records.length) {
      return {
        totalAnalyses: 0,
        totalBuildings: 0,
        avgConfidence: 0,
        severeRatio: 0,
      };
    }
    const records = historyData.records;
    const totalBuildings = records.reduce((sum, r) => sum + r.total_buildings, 0);
    const avgConfidence =
      records.reduce((sum, r) => sum + r.avg_confidence, 0) / records.length;
    const totalSevere = records.reduce(
      (sum, r) => sum + r.major_damage + r.destroyed,
      0
    );
    return {
      totalAnalyses: historyData.total,
      totalBuildings,
      avgConfidence: avgConfidence * 100,
      severeRatio: totalBuildings > 0 ? (totalSevere / totalBuildings) * 100 : 0,
    };
  };

  const stats = calculateStats();

  // Chart data
  const barChartData =
    historyData?.records.slice(0, 10).map((r) => ({
      name: r.project_name || `تحليل ${r.id}`,
      سليم: r.no_damage,
      "ضرر جسيم": r.major_damage,
      مدمر: r.destroyed,
    })) || [];

  const pieChartData = historyData?.records.reduce(
    (acc, r) => {
      acc[0].value += r.no_damage;
      acc[1].value += r.major_damage;
      acc[2].value += r.destroyed;
      return acc;
    },
    [
      { name: "سليم", value: 0, color: "#22c55e" },
      { name: "ضرر جسيم", value: 0, color: "#f59e0b" },
      { name: "مدمّر", value: 0, color: "#ef4444" },
    ]
  ) || [];

  const lineChartData =
    historyData?.records
      .slice()
      .reverse()
      .map((r) => ({
        date: new Date(r.created_at).toLocaleDateString("ar-EG"),
        confidence: (r.avg_confidence * 100).toFixed(1),
      })) || [];

  // Show landing page
  if (view === "landing") {
    return <LandingPage onEnterDashboard={() => setView("dashboard")} />;
  }

  return (
    <div className="min-h-screen bg-[#0a0f1a]">
      {/* Background pattern */}
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)",
          backgroundSize: "40px 40px",
        }}
      />

      {/* Backend unavailable overlay */}
      {backendStatus === "disconnected" && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0a0f1a]/95 backdrop-blur-sm">
          <AlertCircle className="mb-4 h-16 w-16 text-red-500" />
          <h2 className="mb-2 text-2xl font-bold text-white">
            السيرفر غير متاح
          </h2>
          <p className="mb-6 text-gray-400">تأكد من تشغيل الباكند</p>
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-2 rounded-lg bg-blue-500 px-6 py-3 font-medium text-white transition-colors hover:bg-blue-600"
          >
            <RefreshCw className="h-5 w-5" />
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Navbar */}
      <nav className="fixed top-0 right-0 left-0 z-40 border-b border-gray-800 bg-[#111827]/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-500/20">
              <Shield className="h-6 w-6 text-blue-400" />
            </div>
            <span className="text-lg font-bold text-white">
              منصة تقييم الأضرار
            </span>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? "bg-blue-500/20 text-blue-400"
                    : "text-gray-400 hover:bg-gray-800 hover:text-white"
                }`}
              >
                <tab.icon className="h-4 w-4" />
                {tab.label}
              </button>
            ))}
          </div>

          {/* Status badge */}
          <div
            className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ${
              backendStatus === "connected"
                ? "bg-green-500/20 text-green-400"
                : "bg-red-500/20 text-red-400"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                backendStatus === "connected" ? "bg-green-400" : "bg-red-400"
              }`}
            />
            {backendStatus === "connected" ? "متصل" : "غير متصل"}
          </div>
        </div>
      </nav>

      {/* Main content */}
      <main className="relative mx-auto max-w-7xl px-4 pt-24 pb-12">
        {/* Tab 1: New Analysis */}
        {activeTab === "analysis" && (
          <div className="space-y-6">
            {/* Upload Section */}
            <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
              <h2 className="mb-6 text-xl font-bold text-white">رفع الصور</h2>

              <div className="mb-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                <UploadZone
                  label="صورة ما قبل"
                  sublabel="الصورة قبل الكارثة"
                  file={preImage}
                  onFileChange={setPreImage}
                  accentColor="blue"
                />
                <UploadZone
                  label="صورة ما بعد"
                  sublabel="الصورة بعد الكارثة"
                  file={postImage}
                  onFileChange={setPostImage}
                  accentColor="red"
                />
              </div>

              {/* Options */}
              <div className="mb-6 flex flex-wrap items-end gap-6">
                <div className="flex-1">
                  <label className="mb-2 block text-sm text-gray-400">
                    اسم المشروع (اختياري)
                  </label>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="أدخل اسم المشروع"
                    className="w-full rounded-lg border border-gray-700 bg-[#0a0f1a] px-4 py-3 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-2 flex items-center gap-2 text-sm text-gray-400">
                    وضع التحليل
                    <div className="group relative">
                      <Info className="h-4 w-4 cursor-help" />
                      <div className="pointer-events-none absolute bottom-full right-0 mb-2 w-64 rounded-lg bg-gray-900 p-3 text-xs opacity-0 shadow-xl transition-opacity group-hover:opacity-100">
                        <p className="mb-1 font-semibold">سريع:</p>
                        <p className="mb-2 text-gray-400">
                          تحليل أسرع مع دقة أقل
                        </p>
                        <p className="mb-1 font-semibold">مشروع:</p>
                        <p className="text-gray-400">
                          تحليل شامل مع أعلى دقة ممكنة
                        </p>
                      </div>
                    </div>
                  </label>
                  <div className="flex overflow-hidden rounded-lg border border-gray-700">
                    <button
                      onClick={() => setAnalysisMode("quick")}
                      className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                        analysisMode === "quick"
                          ? "bg-blue-500 text-white"
                          : "bg-[#0a0f1a] text-gray-400 hover:text-white"
                      }`}
                    >
                      <Zap className="h-4 w-4" />
                      سريع
                    </button>
                    <button
                      onClick={() => setAnalysisMode("project")}
                      className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors ${
                        analysisMode === "project"
                          ? "bg-blue-500 text-white"
                          : "bg-[#0a0f1a] text-gray-400 hover:text-white"
                      }`}
                    >
                      <FolderKanban className="h-4 w-4" />
                      مشروع
                    </button>
                  </div>
                </div>
              </div>

              {/* Submit button */}
              <button
                onClick={startAnalysis}
                disabled={!preImage || !postImage || isAnalyzing}
                className="flex w-full items-center justify-center gap-3 rounded-lg bg-blue-500 px-6 py-4 text-lg font-semibold text-white transition-all hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Search className="h-5 w-5" />
                بدء التحليل
              </button>
            </div>

            {/* Progress Section */}
            {isAnalyzing && progress && (
              <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-gray-400">{progress.message}</span>
                  <span className="text-2xl font-bold text-blue-400">
                    {progress.percent}%
                  </span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-gray-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-blue-600 to-blue-400 transition-all duration-300"
                    style={{
                      width: `${progress.percent}%`,
                      boxShadow: "0 0 20px rgba(59, 130, 246, 0.5)",
                    }}
                  />
                </div>
                <p className="mt-2 text-sm text-gray-500">
                  المرحلة: {progress.stage}
                </p>
              </div>
            )}

            {/* Error Alert */}
            {progress?.error && (
              <div className="flex items-center gap-4 rounded-xl border border-red-500/50 bg-red-500/10 p-6">
                <AlertCircle className="h-8 w-8 text-red-500" />
                <div>
                  <h3 className="font-semibold text-red-400">
                    حدث خطأ في التحليل
                  </h3>
                  <p className="text-gray-400">{progress.message}</p>
                </div>
              </div>
            )}

            {/* Results Section */}
            {analysisResult && (
              <div className="space-y-6">
                {/* Summary Card */}
                <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                  <div className="mb-4 flex flex-wrap items-center gap-4">
                    <h2 className="text-xl font-bold text-white">
                      {analysisResult.project_name || "تحليل جديد"}
                    </h2>
                    <span
                      className={`rounded-full px-3 py-1 text-sm ${
                        analysisResult.mode === "quick"
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-blue-500/20 text-blue-400"
                      }`}
                    >
                      {analysisResult.mode === "quick" ? "سريع" : "مشروع"}
                    </span>
                    <span className="rounded-full bg-gray-800 px-3 py-1 text-sm text-gray-400">
                      {analysisResult.model_used}
                    </span>
                  </div>

                  <blockquote className="mb-6 border-r-4 border-blue-500 pr-4 text-gray-300">
                    {analysisResult.summary_ar}
                  </blockquote>

                  <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                    <div className="rounded-lg bg-[#0a0f1a] p-4 text-center">
                      <Building2 className="mx-auto mb-2 h-6 w-6 text-blue-400" />
                      <p className="text-2xl font-bold text-white">
                        {analysisResult.stats.total}
                      </p>
                      <p className="text-sm text-gray-400">إجمالي المباني</p>
                    </div>
                    <div className="rounded-lg bg-[#0a0f1a] p-4 text-center">
                      <CheckCircle className="mx-auto mb-2 h-6 w-6 text-green-400" />
                      <p className="text-2xl font-bold text-green-400">
                        {analysisResult.stats.no_damage}
                      </p>
                      <p className="text-sm text-gray-400">سليم</p>
                    </div>
                    <div className="rounded-lg bg-[#0a0f1a] p-4 text-center">
                      <AlertCircle className="mx-auto mb-2 h-6 w-6 text-amber-400" />
                      <p className="text-2xl font-bold text-amber-400">
                        {analysisResult.stats.major_damage}
                      </p>
                      <p className="text-sm text-gray-400">ضرر جسيم</p>
                    </div>
                    <div className="rounded-lg bg-[#0a0f1a] p-4 text-center">
                      <X className="mx-auto mb-2 h-6 w-6 text-red-400" />
                      <p className="text-2xl font-bold text-red-400">
                        {analysisResult.stats.destroyed}
                      </p>
                      <p className="text-sm text-gray-400">مدمّر</p>
                    </div>
                  </div>
                </div>

                {/* Quality Metrics */}
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <div className="flex flex-col items-center rounded-xl border border-gray-800 bg-[#111827] p-6">
                    <CircularProgress
                      value={analysisResult.quality.coverage_score * 100}
                      label="نسبة التغطية"
                      color="#3b82f6"
                    />
                  </div>
                  <div className="flex flex-col items-center rounded-xl border border-gray-800 bg-[#111827] p-6">
                    <CircularProgress
                      value={analysisResult.quality.avg_confidence * 100}
                      label="متوسط الثقة"
                      color="#22c55e"
                    />
                  </div>
                  <div className="flex flex-col items-center rounded-xl border border-gray-800 bg-[#111827] p-6">
                    <CircularProgress
                      value={analysisResult.quality.acceptance_rate * 100}
                      label="معدل القبول"
                      color="#f59e0b"
                    />
                  </div>
                  <div className="flex flex-col items-center rounded-xl border border-gray-800 bg-[#111827] p-6">
                    <CircularProgress
                      value={analysisResult.quality.severe_ratio * 100}
                      label="نسبة الأضرار الشديدة"
                      color={
                        analysisResult.quality.severe_ratio > 0.5
                          ? "#ef4444"
                          : "#3b82f6"
                      }
                    />
                  </div>
                </div>

                {/* Image Comparison */}
                {preImageUrl && postImageUrl && (
                  <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                    <h3 className="mb-4 text-lg font-semibold text-white">
                      مقارنة الصور
                    </h3>
                    <ImageComparisonSlider
                      preImage={preImageUrl}
                      postImage={postImageUrl}
                      results={analysisResult.results}
                    />
                  </div>
                )}

                {/* Interactive Bbox Map Viewer */}
                {postImageUrl && (
                  <BboxMapViewer
                    postImage={postImageUrl}
                    results={analysisResult.results}
                  />
                )}

                {/* Buildings Table */}
                <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                  <h3 className="mb-4 text-lg font-semibold text-white">
                    تفاصيل المباني
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-gray-800">
                          <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                            #
                          </th>
                          <th
                            className="cursor-pointer px-4 py-3 text-right text-sm font-medium text-gray-400 hover:text-white"
                            onClick={() =>
                              setBuildingsSort({
                                field: "status",
                                dir:
                                  buildingsSort.field === "status" &&
                                  buildingsSort.dir === "asc"
                                    ? "desc"
                                    : "asc",
                              })
                            }
                          >
                            الحالة
                            {buildingsSort.field === "status" &&
                              (buildingsSort.dir === "asc" ? " ↑" : " ↓")}
                          </th>
                          <th
                            className="cursor-pointer px-4 py-3 text-right text-sm font-medium text-gray-400 hover:text-white"
                            onClick={() =>
                              setBuildingsSort({
                                field: "confidence",
                                dir:
                                  buildingsSort.field === "confidence" &&
                                  buildingsSort.dir === "asc"
                                    ? "desc"
                                    : "asc",
                              })
                            }
                          >
                            الثقة
                            {buildingsSort.field === "confidence" &&
                              (buildingsSort.dir === "asc" ? " ↑" : " ↓")}
                          </th>
                          <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                            السبب
                          </th>
                          <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                            الإحداثيات
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {getSortedBuildings(analysisResult.results)
                          .slice(buildingsPage * 10, (buildingsPage + 1) * 10)
                          .map((building, idx) => {
                            const status = getStatusLabel(building.status);
                            return (
                              <tr
                                key={building.id}
                                className="border-b border-gray-800/50 hover:bg-gray-800/30"
                              >
                                <td className="px-4 py-3 text-sm text-gray-400">
                                  {buildingsPage * 10 + idx + 1}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`rounded-full px-3 py-1 text-sm ${status.bgColor} ${status.color}`}
                                  >
                                    {status.label}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2">
                                    <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-800">
                                      <div
                                        className="h-full bg-blue-500"
                                        style={{
                                          width: `${building.confidence * 100}%`,
                                        }}
                                      />
                                    </div>
                                    <span className="text-sm text-gray-400">
                                      {(building.confidence * 100).toFixed(1)}%
                                    </span>
                                  </div>
                                </td>
                                <td className="max-w-xs truncate px-4 py-3 text-sm text-gray-400">
                                  {building.reason}
                                </td>
                                <td className="px-4 py-3 text-sm text-gray-500">
                                  [{building.bbox.join(", ")}]
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="mt-4 flex items-center justify-between">
                    <button
                      onClick={() =>
                        setBuildingsPage(Math.max(0, buildingsPage - 1))
                      }
                      disabled={buildingsPage === 0}
                      className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-50"
                    >
                      <ChevronRight className="h-4 w-4" />
                      السابق
                    </button>
                    <span className="text-sm text-gray-400">
                      صفحة {buildingsPage + 1} من{" "}
                      {Math.ceil(analysisResult.results.length / 10)}
                    </span>
                    <button
                      onClick={() =>
                        setBuildingsPage(
                          Math.min(
                            Math.ceil(analysisResult.results.length / 10) - 1,
                            buildingsPage + 1
                          )
                        )
                      }
                      disabled={
                        buildingsPage >=
                        Math.ceil(analysisResult.results.length / 10) - 1
                      }
                      className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-50"
                    >
                      التالي
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: History */}
        {activeTab === "history" && (
          <div className="space-y-6">
            {/* Top bar */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="relative flex-1">
                <Search className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="بحث باسم المشروع..."
                  className="w-full rounded-lg border border-gray-700 bg-[#111827] py-3 pr-10 pl-4 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                onClick={handleExport}
                className="flex items-center gap-2 rounded-lg bg-green-500/20 px-4 py-3 font-medium text-green-400 transition-colors hover:bg-green-500/30"
              >
                <Download className="h-5 w-5" />
                تصدير Excel
              </button>
            </div>

            {/* History Table */}
            <div className="overflow-hidden rounded-xl border border-gray-800 bg-[#111827]">
              {isLoadingHistory ? (
                <div className="flex items-center justify-center py-20">
                  <RefreshCw className="h-8 w-8 animate-spin text-blue-400" />
                </div>
              ) : filteredHistory && filteredHistory.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-gray-800 bg-[#0a0f1a]">
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          #
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          المشروع
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          الوضع
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          التاريخ
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          المباني
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          سليم
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          ضرر جسيم
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          مدمّر
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          الثقة
                        </th>
                        <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                          إجراءات
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredHistory.map((record, idx) => (
                        <tr
                          key={record.id}
                          className="border-b border-gray-800/50 hover:bg-gray-800/30"
                        >
                          <td className="px-4 py-3 text-sm text-gray-400">
                            {historyPage * 20 + idx + 1}
                          </td>
                          <td className="px-4 py-3 text-sm font-medium text-white">
                            {record.project_name || `تحليل ${record.id}`}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`rounded-full px-2 py-1 text-xs ${
                                record.mode === "quick"
                                  ? "bg-amber-500/20 text-amber-400"
                                  : "bg-blue-500/20 text-blue-400"
                              }`}
                            >
                              {record.mode === "quick" ? "سريع" : "مشروع"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-400">
                            {new Date(record.created_at).toLocaleDateString(
                              "ar-EG"
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm text-white">
                            {record.total_buildings}
                          </td>
                          <td className="px-4 py-3 text-sm text-green-400">
                            {record.no_damage}
                          </td>
                          <td className="px-4 py-3 text-sm text-amber-400">
                            {record.major_damage}
                          </td>
                          <td className="px-4 py-3 text-sm text-red-400">
                            {record.destroyed}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-400">
                            {(record.avg_confidence * 100).toFixed(1)}%
                          </td>
                          <td className="px-4 py-3">
                            <button
                              onClick={() => fetchRecordDetails(record.id)}
                              className="rounded-lg p-2 text-blue-400 transition-colors hover:bg-blue-500/20"
                            >
                              <Eye className="h-5 w-5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-20">
                  <ClipboardList className="mb-4 h-16 w-16 text-gray-600" />
                  <p className="text-lg text-gray-400">
                    لا توجد تحليلات سابقة
                  </p>
                </div>
              )}

              {/* Pagination */}
              {historyData && historyData.total > 20 && (
                <div className="flex items-center justify-between border-t border-gray-800 px-4 py-3">
                  <button
                    onClick={() => setHistoryPage(Math.max(0, historyPage - 1))}
                    disabled={historyPage === 0}
                    className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                    السابق
                  </button>
                  <span className="text-sm text-gray-400">
                    صفحة {historyPage + 1} من{" "}
                    {Math.ceil(historyData.total / 20)}
                  </span>
                  <button
                    onClick={() =>
                      setHistoryPage(
                        Math.min(
                          Math.ceil(historyData.total / 20) - 1,
                          historyPage + 1
                        )
                      )
                    }
                    disabled={
                      historyPage >= Math.ceil(historyData.total / 20) - 1
                    }
                    className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm text-gray-400 hover:bg-gray-800 hover:text-white disabled:opacity-50"
                  >
                    التالي
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Record Detail Modal */}
            {selectedRecord && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-gray-800 bg-[#111827] p-6">
                  <div className="mb-6 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-white">
                      {selectedRecord.project_name ||
                        `تحليل ${selectedRecord.id}`}
                    </h2>
                    <button
                      onClick={() => setSelectedRecord(null)}
                      className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-white"
                    >
                      <X className="h-6 w-6" />
                    </button>
                  </div>

                  <blockquote className="mb-6 border-r-4 border-blue-500 pr-4 text-gray-300">
                    {selectedRecord.summary_ar}
                  </blockquote>

                  {/* Mini metrics */}
                  <div className="mb-6 grid grid-cols-4 gap-4">
                    <div className="rounded-lg bg-[#0a0f1a] p-4 text-center">
                      <p className="text-2xl font-bold text-white">
                        {selectedRecord.total_buildings}
                      </p>
                      <p className="text-xs text-gray-400">إجمالي المباني</p>
                    </div>
                    <div className="rounded-lg bg-[#0a0f1a] p-4 text-center">
                      <p className="text-2xl font-bold text-green-400">
                        {selectedRecord.no_damage}
                      </p>
                      <p className="text-xs text-gray-400">سليم</p>
                    </div>
                    <div className="rounded-lg bg-[#0a0f1a] p-4 text-center">
                      <p className="text-2xl font-bold text-amber-400">
                        {selectedRecord.major_damage}
                      </p>
                      <p className="text-xs text-gray-400">ضرر جسيم</p>
                    </div>
                    <div className="rounded-lg bg-[#0a0f1a] p-4 text-center">
                      <p className="text-2xl font-bold text-red-400">
                        {selectedRecord.destroyed}
                      </p>
                      <p className="text-xs text-gray-400">مدمّر</p>
                    </div>
                  </div>

                  {/* Buildings table in modal */}
                  {selectedRecord.results && selectedRecord.results.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-gray-800">
                            <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                              #
                            </th>
                            <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                              الحالة
                            </th>
                            <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                              الثقة
                            </th>
                            <th className="px-4 py-3 text-right text-sm font-medium text-gray-400">
                              السبب
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRecord.results.map((building, idx) => {
                            const status = getStatusLabel(building.status);
                            return (
                              <tr
                                key={building.id}
                                className="border-b border-gray-800/50"
                              >
                                <td className="px-4 py-3 text-sm text-gray-400">
                                  {idx + 1}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`rounded-full px-3 py-1 text-sm ${status.bgColor} ${status.color}`}
                                  >
                                    {status.label}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-sm text-gray-400">
                                  {(building.confidence * 100).toFixed(1)}%
                                </td>
                                <td className="max-w-xs truncate px-4 py-3 text-sm text-gray-400">
                                  {building.reason}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Statistics */}
        {activeTab === "stats" && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                <p className="mb-2 text-sm text-gray-400">إجمالي التحليلات</p>
                <p className="text-3xl font-bold text-white">
                  {stats.totalAnalyses}
                </p>
              </div>
              <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                <p className="mb-2 text-sm text-gray-400">
                  إجمالي المباني المفحوصة
                </p>
                <p className="text-3xl font-bold text-blue-400">
                  {stats.totalBuildings}
                </p>
              </div>
              <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                <p className="mb-2 text-sm text-gray-400">متوسط الثقة الكلي</p>
                <p className="text-3xl font-bold text-green-400">
                  {stats.avgConfidence.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                <p className="mb-2 text-sm text-gray-400">
                  نسبة الأضرار الشديدة
                </p>
                <p
                  className={`text-3xl font-bold ${stats.severeRatio > 50 ? "text-red-400" : "text-amber-400"}`}
                >
                  {stats.severeRatio.toFixed(1)}%
                </p>
              </div>
            </div>

            {/* Charts */}
            {historyData?.records && historyData.records.length > 0 ? (
              <>
                {/* Bar Chart */}
                <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                  <h3 className="mb-4 text-lg font-semibold text-white">
                    توزيع الأضرار حسب المشروع
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={barChartData} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis type="number" stroke="#9ca3af" />
                      <YAxis
                        dataKey="name"
                        type="category"
                        stroke="#9ca3af"
                        width={100}
                        tick={{ fontSize: 12 }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#1f2937",
                          border: "1px solid #374151",
                          borderRadius: "8px",
                        }}
                        labelStyle={{ color: "#fff" }}
                      />
                      <Legend />
                      <Bar dataKey="سليم" fill="#22c55e" />
                      <Bar dataKey="ضرر جسيم" fill="#f59e0b" />
                      <Bar dataKey="مدمر" fill="#ef4444" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  {/* Pie Chart */}
                  <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                    <h3 className="mb-4 text-lg font-semibold text-white">
                      التوزيع الإجمالي للأضرار
                    </h3>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={pieChartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                          label={({ name, value }) => `${name}: ${value}`}
                          labelLine={false}
                        >
                          {pieChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#1f2937",
                            border: "1px solid #374151",
                            borderRadius: "8px",
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-4 flex justify-center gap-6">
                      {pieChartData.map((entry, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <div
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: entry.color }}
                          />
                          <span className="text-sm text-gray-400">
                            {entry.name}: {entry.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Line Chart */}
                  <div className="rounded-xl border border-gray-800 bg-[#111827] p-6">
                    <h3 className="mb-4 text-lg font-semibold text-white">
                      اتجاه الثقة عبر الزمن
                    </h3>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={lineChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                        <XAxis
                          dataKey="date"
                          stroke="#9ca3af"
                          tick={{ fontSize: 12 }}
                        />
                        <YAxis
                          stroke="#9ca3af"
                          domain={[0, 100]}
                          tick={{ fontSize: 12 }}
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#1f2937",
                            border: "1px solid #374151",
                            borderRadius: "8px",
                          }}
                          formatter={(value: number) => [`${value}%`, "الثقة"]}
                        />
                        <Line
                          type="monotone"
                          dataKey="confidence"
                          stroke="#3b82f6"
                          strokeWidth={2}
                          dot={{ fill: "#3b82f6", strokeWidth: 2 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-gray-800 bg-[#111827] py-20">
                <BarChart3 className="mb-4 h-16 w-16 text-gray-600" />
                <p className="text-lg text-gray-400">
                  لا توجد بيانات كافية للإحصاءات
                </p>
                <p className="text-sm text-gray-500">
                  قم بإجراء بعض التحليلات أولاً
                </p>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Toast */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}
