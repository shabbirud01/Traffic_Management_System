"use client";

import { useState, useEffect, useRef } from "react";
import { ML_STREAM_URL } from "@/lib/api";

interface LiveFeedProps {
  streamUrl?: string;
  title?: string;
}

export default function LiveFeed({
  streamUrl = ML_STREAM_URL,
  title = "Video Feed",
}: LiveFeedProps) {
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const retryTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-reconnect: try again every 5 seconds when feed is down
  useEffect(() => {
    if (hasError) {
      retryTimerRef.current = setTimeout(() => {
        setHasError(false);
        setIsLoading(true);
        setRetryCount((c) => c + 1);
      }, 5000);
    }
    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, [hasError, retryCount]);

  // Force fresh URL on each retry to bypass browser cache
  const feedUrl = retryCount > 0 ? `${streamUrl}?r=${retryCount}` : streamUrl;

  return (
    <div className="bg-gray-900 rounded-xl overflow-hidden shadow-lg">
      <div className="flex items-center justify-between px-4 py-3 bg-gray-800">
        <div className="flex items-center gap-2">
          <span className="relative flex h-3 w-3">
            {hasError ? (
              <span className="relative inline-flex rounded-full h-3 w-3 bg-gray-500"></span>
            ) : (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </>
            )}
          </span>
          <h3 className="text-white font-semibold text-sm">{title}</h3>
        </div>
        <span className={`text-xs ${hasError ? "text-yellow-400" : "text-gray-400"}`}>
          {hasError ? "RECONNECTING..." : "LIVE"}
        </span>
      </div>

      <div className="relative aspect-video bg-black">
        {isLoading && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white mx-auto mb-2"></div>
              <p className="text-gray-400 text-sm">Loading video feed...</p>
            </div>
          </div>
        )}

        {hasError ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center px-6">
              <svg
                className="w-12 h-12 text-gray-600 mx-auto mb-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
              <p className="text-gray-400 text-sm mb-2">Video feed unavailable</p>
              <p className="text-gray-500 text-xs">
                Start the ML service to begin processing. Auto-reconnecting...
              </p>
              <button
                onClick={() => {
                  if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
                  setHasError(false);
                  setIsLoading(true);
                  setRetryCount((c) => c + 1);
                }}
                className="mt-3 px-4 py-1.5 bg-gray-700 text-gray-300 rounded text-xs hover:bg-gray-600 transition"
              >
                Retry Now
              </button>
            </div>
          </div>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={feedUrl}
            alt="Processed traffic video feed"
            className="w-full h-full object-contain"
            onLoad={() => {
              setIsLoading(false);
              setRetryCount(0);
            }}
            onError={() => {
              setHasError(true);
              setIsLoading(false);
            }}
          />
        )}
      </div>
    </div>
  );
}
