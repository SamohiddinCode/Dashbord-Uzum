export function UzumLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Uzum"
    >
      {/* Circle icon */}
      <circle cx="30" cy="30" r="28" fill="#7B2FBE" />
      {/* Power button / U shape */}
      <path
        d="M30 16 L30 22"
        stroke="white"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M22 20 C16 23 13 29 13 30 C13 39.4 20.6 47 30 47 C39.4 47 47 39.4 47 30 C47 29 44 23 38 20"
        stroke="white"
        strokeWidth="3.5"
        strokeLinecap="round"
        fill="none"
      />
      {/* "uzum" text */}
      <text
        x="68"
        y="40"
        fontFamily="'Inter', 'Arial Rounded MT Bold', Arial, sans-serif"
        fontWeight="700"
        fontSize="28"
        fill="#7B2FBE"
        letterSpacing="-0.5"
      >
        uzum
      </text>
    </svg>
  );
}
