export default function BackgroundDecor() {
  return (
    <div className="bg-canvas" aria-hidden="true">
      <svg
        className="decor-leaf decor-leaf-top-right"
        viewBox="0 0 260 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M235 18C162 24 98 68 62 134C42 170 36 212 44 244C82 238 134 216 174 176C216 134 236 78 235 18Z"
          fill="url(#leafGradTop)"
        />
        <path
          d="M225 28C165 86 112 146 52 236"
          stroke="rgba(124, 58, 237, 0.22)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M150 96C136 74 118 62 96 58M124 132C102 114 82 106 60 108M100 168C84 156 68 152 50 156"
          stroke="rgba(124, 58, 237, 0.16)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <defs>
          <linearGradient
            id="leafGradTop"
            x1="44"
            y1="244"
            x2="235"
            y2="18"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#C4B5FD" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.12" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
