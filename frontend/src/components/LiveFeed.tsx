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
    <div className="feed-container">
      <div className="feed-header">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            {hasError ? (
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-steel-600" />
            ) : (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
              </>
            )}
          </span>
          <h3 className="text-white font-semibold text-sm">{title}</h3>
        </div>
        <span className={`text-xs font-medium ${hasError ? "text-amber-400" : "text-steel-500"}`}>
          {hasError ? "RECONNECTING..." : "LIVE"}
        </span>
      </div>

      <div className="relative aspect-video bg-navy-950">
        {isLoading && !hasError && (
          <div className="absolute inset-0 flex items-center justify-center z-10">
            <div className="text-center">
              <div className="spinner mx-auto mb-3" style={{ width: 32, height: 32 }} />
              <p className="text-steel-500 text-sm">Loading video feed...</p>
            </div>
          </div>
        )}

        {hasError ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center px-6">
              <div className="w-14 h-14 rounded-2xl bg-steel-700/15 flex items-center justify-center mx-auto mb-4">
                <svg
                  className="w-7 h-7 text-steel-600"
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
              </div>
              <p className="text-steel-400 text-sm mb-1">Video feed unavailable</p>
              <p className="text-steel-600 text-xs mb-4">
                Start the ML service to begin processing. Auto-reconnecting...
              </p>
              <button
                onClick={() => {
                  if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
                  setHasError(false);
                  setIsLoading(true);
                  setRetryCount((c) => c + 1);
                }}
                className="btn-ghost text-xs"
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
