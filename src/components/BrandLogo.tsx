import React from "react";

export function BrandLogo({
  className = "h-9 w-9",
  inverted = false,
}: {
  className?: string;
  inverted?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        width="40"
        height="40"
        rx="10"
        fill={inverted ? "rgba(255,255,255,0.14)" : "#1E3A5F"}
        stroke={inverted ? "rgba(255,255,255,0.28)" : "none"}
      />
      {/* Open archival book / exam folio */}
      <path
        d="M9.5 13.5C9.5 12.6716 10.1716 12 11 12H16.5C18.433 12 20 13.567 20 15.5V28.5C20 27.1193 18.8807 26 17.5 26H11C10.1716 26 9.5 25.3284 9.5 24.5V13.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M30.5 13.5C30.5 12.6716 29.8284 12 29 12H23.5C21.567 12 20 13.567 20 15.5V28.5C20 27.1193 21.1193 26 22.5 26H29C29.8284 26 30.5 25.3284 30.5 24.5V13.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      {/* Page lines */}
      <path
        d="M13 16.5H16.5M13 20H16.5M23.5 16.5H27M23.5 20H27"
        stroke="#FCD34D"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Bookmark ribbon accent */}
      <path
        d="M25.5 12V8.5H28.5V12"
        stroke="#F59E0B"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
