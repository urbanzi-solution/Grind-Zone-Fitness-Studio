"use client";

import { useEffect, useRef, useState } from "react";

export default function AddProPic({ open, onClose, membershipId = "", onUploaded }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState("");
  const [dragOver, setDragOver] = useState(false);

  // camera state
  const [mode, setMode] = useState("upload"); // "upload" | "camera"
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [captured, setCaptured] = useState(false);
  const [facingMode, setFacingMode] = useState("user");

  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  // Reset everything when modal opens
  useEffect(() => {
    if (open) {
      setFile(null);
      setPreview("");
      setUploadProgress(null);
      setUploading(false);
      setUploadedUrl("");
      setDragOver(false);
      setMode("upload");
      setCameraActive(false);
      setCameraError("");
      setCaptured(false);
      setFacingMode("user");
      stopStream();
    } else {
      stopStream();
    }
  }, [open]);

  // Revoke preview blob on change
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  // Stop camera stream when modal closes or component unmounts
  useEffect(() => {
    return () => stopStream();
  }, []);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  // Switch to camera mode and start stream
  const startCamera = async (facing) => {
    const useFacing = facing || "user";
    setCameraError("");
    setCaptured(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: useFacing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError("Camera access denied or not available.");
    }
  };

  // Switch tabs
  const switchMode = (newMode) => {
    if (newMode === mode) return;
    if (newMode === "camera") {
      stopStream();
      setMode("camera");
      // slight delay so videoRef is mounted
      setTimeout(() => startCamera(facingMode), 100);
    } else {
      stopStream();
      setMode("upload");
    }
  };

  // Capture a frame from the video stream
  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    // Compute centered square from video dimensions
    const vw = video.videoWidth || video.clientWidth || 640;
    const vh = video.videoHeight || video.clientHeight || 480;
    const size = Math.min(vw, vh) || 640;
    const sx = Math.max(0, Math.floor((vw - size) / 2));
    const sy = Math.max(0, Math.floor((vh - size) / 2));

    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          alert("Error: Could not capture image from camera feed.");
          return;
        }
        const capturedFile = new File([blob], "camera-capture.jpg", { type: "image/jpeg" });
        stopStream();
        setCaptured(true);
        applyFile(capturedFile);
      },
      "image/jpeg",
      0.92
    );
  };

  // Re-take: restart camera
  const retake = () => {
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview("");
    setUploadProgress(null);
    setUploadedUrl("");
    setCaptured(false);
    const currentFacing = facingMode;
    setTimeout(() => startCamera(currentFacing), 100);
  };

  const flipCamera = () => {
    const newFacing = facingMode === "user" ? "environment" : "user";
    setFacingMode(newFacing);
    stopStream();
    setTimeout(() => startCamera(newFacing), 100);
  };

  const applyFile = (f) => {
    if (!f) return;
    setFile(f);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(URL.createObjectURL(f));
    setUploadProgress(null);
    setUploadedUrl("");
  };

  const handleSelect = (e) => {
    applyFile(e.target.files?.[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    applyFile(e.dataTransfer.files?.[0]);
  };

  const handleUpload = () => {
    if (!file || !membershipId) return;
    setUploading(true);
    setUploadProgress(0);

    const fd = new FormData();
    fd.append("membership_id", membershipId);
    fd.append("pro_pic", file, file.name);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/add_pro_pic");

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setUploadProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploading(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText || "{}");
          const p = res.path || `/uploads/profiles/${membershipId}.webp`;
          setUploadedUrl(p);
          setUploadProgress(100);
          if (onUploaded) onUploaded(p);
        } catch {
          const p = `/uploads/profiles/${membershipId}.webp`;
          setUploadedUrl(p);
          setUploadProgress(100);
          if (onUploaded) onUploaded(p);
        }
      } else {
        setUploadProgress(null);
        let errMsg = xhr.statusText;
        try {
          const res = JSON.parse(xhr.responseText);
          if (res.error) errMsg = res.error;
        } catch (e) { }
        alert(`Upload failed: ${errMsg} (Status: ${xhr.status})`);
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      setUploadProgress(null);
      alert("Upload failed: Network error or server unreachable.");
    };

    xhr.send(fd);
  };

  const isComplete = uploadProgress === 100 && uploadedUrl;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        aria-hidden
      />

      {/* Modal */}
      <div
        className="glass-navbar relative z-10 w-full max-w-lg rounded-3xl p-6 shadow-2xl"
        style={{ color: "var(--foreground, white)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-lg font-semibold">Add Profile Picture</h3>
            {membershipId && (
              <p className="text-xs mt-0.5 opacity-60">ID: {membershipId}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/20 transition text-xl leading-none opacity-70 hover:opacity-100"
          >
            ×
          </button>
        </div>

        {/* Mode Tabs */}
        <div
          className="flex rounded-xl overflow-hidden mb-5"
          style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)" }}
        >
          {[
            { key: "upload", label: "📁 Upload File" },
            { key: "camera", label: "📷 Use Camera" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchMode(tab.key)}
              className="flex-1 py-2 text-sm font-medium transition-all duration-200"
              style={{
                background:
                  mode === tab.key
                    ? "linear-gradient(135deg, rgba(255,255,255,0.25), rgba(255,255,255,0.12))"
                    : "transparent",
                color: mode === tab.key ? "white" : "rgba(255,255,255,0.55)",
                borderRight: tab.key === "upload" ? "1px solid rgba(255,255,255,0.12)" : "none",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="space-y-5">
          {/* ─── UPLOAD MODE ─── */}
          {mode === "upload" && (
            <>
              {/* Drop zone / preview */}
              <div
                onClick={() => !preview && inputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`
                  relative flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed
                  transition-all duration-200 cursor-pointer overflow-hidden
                  ${dragOver
                    ? "border-white/60 bg-white/20 scale-[1.01]"
                    : preview
                      ? "border-white/20 bg-white/5"
                      : "border-white/30 bg-white/10 hover:bg-white/15 hover:border-white/50"
                  }
                `}
                style={{ minHeight: "160px" }}
              >
                {preview ? (
                  <>
                    <img
                      src={preview}
                      alt="preview"
                      className="w-full h-48 object-cover"
                    />
                    <div
                      className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 hover:opacity-100 transition-opacity"
                      onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
                    >
                      <span className="text-sm font-medium text-white bg-white/20 px-3 py-1.5 rounded-full">
                        Change photo
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-2 py-6 px-4 text-center pointer-events-none">
                    <span className="text-4xl select-none">📁</span>
                    <p className="text-sm font-medium opacity-80">
                      Drag &amp; drop or click to select
                    </p>
                    <p className="text-xs opacity-50">PNG, JPG, WEBP, GIF — any image</p>
                  </div>
                )}
              </div>

              {/* Hidden file input */}
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                onChange={handleSelect}
                className="hidden"
              />
            </>
          )}

          {/* ─── CAMERA MODE ─── */}
          {mode === "camera" && (
            <div className="space-y-3">
              {cameraError && (
                <div
                  className="rounded-xl px-4 py-3 text-sm text-red-200"
                  style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)" }}
                >
                  ⚠️ {cameraError}
                </div>
              )}

              {/* Live viewfinder (hidden once captured) */}
              {!captured && (
                <div
                  className="relative rounded-2xl overflow-hidden"
                  style={{
                    border: "2px solid rgba(255,255,255,0.2)",
                    background: "rgba(0,0,0,0.4)",
                    width: "100%",
                    maxWidth: "520px",
                    aspectRatio: "1/1",
                    position: "relative",
                    margin: "0 auto",
                    maxHeight: "320px",
                  }}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="rounded-2xl object-cover"
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: "100%",
                      display: cameraActive ? "block" : "none",
                      objectFit: "cover",
                    }}
                  />
                  {!cameraActive && !cameraError && (
                    <div style={{ position: "absolute", inset: 0 }} className="flex flex-col items-center justify-center py-12 gap-3">
                      <span className="text-4xl animate-pulse">📷</span>
                      <p className="text-sm opacity-60">Starting camera…</p>
                    </div>
                  )}
                  {/* viewfinder overlay corners */}
                  {cameraActive && (
                    <div className="absolute inset-0 pointer-events-none">
                      <div className="absolute top-3 left-3 w-8 h-8 border-t-2 border-l-2 border-white/50 rounded-tl-lg" />
                      <div className="absolute top-3 right-3 w-8 h-8 border-t-2 border-r-2 border-white/50 rounded-tr-lg" />
                      <div className="absolute bottom-3 left-3 w-8 h-8 border-b-2 border-l-2 border-white/50 rounded-bl-lg" />
                      <div className="absolute bottom-3 right-3 w-8 h-8 border-b-2 border-r-2 border-white/50 rounded-br-lg" />
                    </div>
                  )}
                </div>
              )}

              {/* Captured preview */}
              {captured && preview && (
                <div
                  className="relative rounded-2xl overflow-hidden"
                  style={{ border: "2px solid rgba(255,255,255,0.2)", width: "100%", maxWidth: "520px", aspectRatio: "1/1", position: "relative", margin: "0 auto", maxHeight: "320px" }}
                >
                  <img
                    src={preview}
                    alt="captured"
                    style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <div className="absolute top-2 right-2">
                    <span
                      className="text-xs font-medium px-2 py-1 rounded-full"
                      style={{ background: "rgba(34,197,94,0.25)", color: "#4ade80", border: "1px solid rgba(34,197,94,0.4)" }}
                    >
                      ✓ Captured
                    </span>
                  </div>
                </div>
              )}

              {/* Hidden canvas for capture */}
              <canvas ref={canvasRef} className="hidden" />

              {/* Camera action buttons */}
              <div className="flex gap-3">
                {!captured ? (
                  <>
                    <button
                      type="button"
                      onClick={flipCamera}
                      disabled={!cameraActive}
                      title={facingMode === "user" ? "Switch to back camera" : "Switch to front camera"}
                      className="flex items-center justify-center rounded-xl px-3 py-2.5 transition disabled:opacity-40 disabled:cursor-not-allowed"
                      style={{ border: "1px solid rgba(255,255,255,0.2)", color: "white" }}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 4v6h6" />
                        <path d="M23 20v-6h-6" />
                        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" />
                        <path d="M20.49 15a9 9 0 0 1-14.85 3.36L1 14" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={capturePhoto}
                      disabled={!cameraActive}
                      className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
                      style={{
                        background: cameraActive
                          ? "linear-gradient(135deg, rgba(255,255,255,0.85), rgba(255,255,255,0.65))"
                          : "rgba(255,255,255,0.15)",
                        color: "var(--custom-primary, #1e1b4b)",
                      }}
                    >
                      <span>⚡</span> Capture Photo
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={retake}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition"
                    style={{ border: "1px solid rgba(255,255,255,0.2)" }}
                  >
                    🔄 Retake
                  </button>
                )}
              </div>
            </div>
          )}

          {/* File name chip (both modes) */}
          {file && (
            <div className="flex items-center gap-2 text-sm">
              <span className="opacity-50">{mode === "camera" ? "📷" : "📄"}</span>
              <span className="opacity-70 truncate">{file.name}</span>
              <span className="ml-auto opacity-40 text-xs shrink-0">
                {(file.size / 1024).toFixed(1)} KB
              </span>
            </div>
          )}

          {/* Progress bar */}
          {uploadProgress !== null && (
            <div className="space-y-2">
              <div
                className="relative h-3 w-full rounded-full overflow-hidden"
                style={{ background: "rgba(255,255,255,0.15)" }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${uploadProgress}%`,
                    background: "linear-gradient(90deg, #22c55e, #4ade80)",
                    boxShadow: "0 0 8px rgba(74, 222, 128, 0.7)",
                  }}
                />
              </div>

              {isComplete ? (
                <div className="flex items-center gap-1.5 text-sm font-semibold text-green-400">
                  <span>✅</span>
                  <span>Upload complete!</span>
                </div>
              ) : (
                <p className="text-sm font-medium text-green-400">
                  {uploadProgress}% uploaded
                </p>
              )}
            </div>
          )}

          {/* Uploaded image preview */}
          {isComplete && (
            <div
              className="flex items-center gap-4 rounded-2xl p-3"
              style={{ background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)" }}
            >
              <img
                src={uploadedUrl}
                alt="uploaded"
                className="h-14 w-14 rounded-xl object-cover border border-green-400/30 shrink-0"
              />
              <div>
                <p className="text-sm font-medium text-green-400">Profile picture saved</p>
                <p className="text-xs opacity-50 mt-0.5 break-all">{uploadedUrl}</p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-5 py-2 text-sm font-medium transition hover:bg-white/15"
              style={{ border: "1px solid rgba(255,255,255,0.2)" }}
            >
              {isComplete ? "Close" : "Cancel"}
            </button>

            {!isComplete && (
              <button
                type="button"
                onClick={handleUpload}
                disabled={!file || uploading}
                className="rounded-xl px-5 py-2 text-sm font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background: file && !uploading
                    ? "linear-gradient(135deg, rgba(255,255,255,0.85), rgba(255,255,255,0.65))"
                    : "rgba(255,255,255,0.2)",
                  color: "var(--custom-primary, #1e1b4b)",
                }}
              >
                {uploading ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.3" />
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    Uploading…
                  </span>
                ) : "Save Image"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
