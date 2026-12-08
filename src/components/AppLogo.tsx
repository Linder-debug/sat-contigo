import { HTMLAttributes } from 'react';

interface AppLogoProps extends HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'custom';
  className?: string;
  showText?: boolean;
}

export function AppLogoIcon({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg' | 'xl', className?: string }) {
  const dimensions = {
    sm: 'h-10 w-10',
    md: 'h-16 w-16',
    lg: 'h-24 w-24',
    xl: 'h-36 w-36',
  }[size];

  return (
    <svg
      viewBox="0 0 400 320"
      className={`${dimensions} ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Outer Left Arch (Teal/Mint) */}
      <path
        d="M 150 55 C 105 75, 45 135, 60 215 C 65 242, 85 272, 95 285"
        stroke="#00B5A3"
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
      />
      {/* Outer Right Arch (Dark Blue) */}
      <path
        d="M 250 55 C 295 75, 355 135, 340 215 C 335 242, 315 272, 305 285"
        stroke="#003C71"
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
      />

      {/* Main Inner Circle - Split Border */}
      {/* Top Left Teal Border */}
      <path
        d="M 200 30 A 105 105 0 0 0 95 135 A 105 105 0 0 0 197 240"
        stroke="#00B5A3"
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
      />
      {/* Bottom Right Blue Border */}
      <path
        d="M 203 30 A 105 105 0 0 1 305 135 A 105 105 0 0 1 203 240"
        stroke="#003C71"
        strokeWidth="11"
        strokeLinecap="round"
        fill="none"
      />

      {/* Inner Elements (Checkmark, digital hand, organic hand) */}
      
      {/* Organic Hand - Dark Blue */}
      <path
        d="M 180 215 C 192 225, 235 210, 245 190 C 255 170, 260 148, 258 123 C 256 112, 252 101, 248 95 C 245 90, 242 93, 243 97 C 246 104, 252 118, 250 130 C 248 138, 241 142, 243 130 C 245 118, 243 110, 238 106 C 234 102, 231 106, 233 112 C 237 124, 236 135, 230 144 C 226 150, 224 145, 226 140 C 229 130, 228 122, 224 119 C 220 116, 218 120, 219 127 C 222 139, 219 152, 211 161 C 207 165, 204 163, 206 158 C 210 147, 208 141, 202 139 C 197 137, 196 142, 197 148 C 199 158, 194 172, 185 180 C 175 188, 162 195, 145 195"
        fill="#003C71"
      />

      {/* Stylized Pixel/Digital Hand - Teal/Mint */}
      <path
        d="M 140 190 L 160 170 L 182 150 L 195 135 L 202 128"
        stroke="#00B5A3"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <path
        d="M 130 178 L 150 158 L 175 133"
        stroke="#00B5A3"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <path
        d="M 120 166 L 140 146 L 155 131"
        stroke="#00B5A3"
        strokeWidth="11"
        strokeLinecap="round"
      />
      <path
        d="M 110 154 L 126 138"
        stroke="#00B5A3"
        strokeWidth="11"
        strokeLinecap="round"
      />

      {/* Digital Pixel blocks */}
      <rect x="156" y="105" width="8" height="8" fill="#00B5A3" rx="1.5" />
      <rect x="168" y="115" width="8" height="8" fill="#00B5A3" rx="1.5" />
      <rect x="145" y="118" width="8" height="8" fill="#00B5A3" rx="1.5" />
      <rect x="135" y="128" width="8" height="8" fill="#00B5A3" rx="1.5" />
      <rect x="122" y="110" width="8" height="8" fill="#00B5A3" rx="1.5" />
      <rect x="110" y="122" width="8" height="8" fill="#00B5A3" rx="1.5" />
      <rect x="111" y="138" width="5" height="5" fill="#00B5A3" rx="1" />
      <rect x="128" y="148" width="6" height="6" fill="#00B5A3" rx="1" />
      <rect x="142" y="160" width="7" height="7" fill="#00B5A3" rx="1.5" />
      <rect x="156" y="148" width="6" height="6" fill="#00B5A3" rx="1" />
      <rect x="155" y="132" width="7" height="7" fill="#00B5A3" rx="1.5" />
      <rect x="164" y="90" width="10" height="10" fill="#00B5A3" rx="2" />
      <rect x="145" y="85" width="10" height="10" fill="#00B5A3" rx="2" />

      {/* Styled Tick / Checkmark */}
      <path
        d="M 183 148 L 222 105 L 290 55"
        stroke="#00B5A3"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export default function AppLogo({ size = 'md', className = '', showText = true, ...props }: AppLogoProps) {
  const sizeClasses = {
    sm: 'gap-2',
    md: 'gap-3',
    lg: 'gap-4',
    xl: 'gap-5',
    custom: '',
  }[size];

  const textGroupClasses = {
    sm: 'text-left',
    md: 'text-center',
    lg: 'text-center',
    xl: 'text-center',
    custom: 'text-left',
  }[size];

  return (
    <div className={`flex flex-col items-center justify-center ${sizeClasses} ${className}`} {...props}>
      <AppLogoIcon size={size === 'custom' ? 'md' : size} />
      {showText && (
        <div className={`mt-1 ${textGroupClasses} leading-none`}>
          <h1 className="font-sans font-extrabold text-[#003C71] uppercase tracking-wider text-3xl sm:text-4xl">
            SAT
          </h1>
          <p className="font-sans font-light text-[#003C71] text-lg sm:text-xl tracking-wide -mt-0.5">
            Contigo
          </p>
        </div>
      )}
    </div>
  );
}
