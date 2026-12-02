import { MASCOT_MESSAGES, type MascotMood } from '../../lib/mascotUtils';
import type { MascotType } from '../../types/schema';

interface MascotAvatarSVGProps {
  type: Exclude<MascotType, 'off'>;
  mood: MascotMood;
  className?: string;
}

/**
 * Pure vector inline SVG Mascot (Orange Tabby Cat or Corgi Puppy)
 * Zero external image dependencies — works 100% offline in PWA.
 */
export function MascotAvatarSVG({ type, mood, className = 'h-14 w-14' }: MascotAvatarSVGProps) {
  const isSad = mood === 'sad';
  const isSweat = mood === 'sweat';
  const isHappy = mood === 'happy' || mood === 'celebrate';
  const isCelebrate = mood === 'celebrate';

  const bodyAnimClass = isHappy
    ? 'mascot-bounce'
    : isSad
      ? 'mascot-sad'
      : 'mascot-float';

  const renderCrown = () =>
    isCelebrate ? (
      <g className="mascot-crown">
        <path
          d="M40 24 L45 10 L55 18 L60 7 L65 18 L75 10 L80 24 Z"
          fill="#FACC15"
          stroke="#CA8A04"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <rect x="40" y="23" width="40" height="5" rx="2.5" fill="#F59E0B" stroke="#CA8A04" strokeWidth="1.6" />
        <circle cx="60" cy="17" r="2.3" fill="#EF4444" />
        <circle cx="49" cy="19" r="1.8" fill="#38BDF8" />
        <circle cx="71" cy="19" r="1.8" fill="#34D399" />
      </g>
    ) : null;

  const renderSparkles = () =>
    isHappy ? (
      <g>
        {/* Floating Red Heart */}
        <path
          className="mascot-sparkle"
          d="M17 30 C17 26.5 12 26.5 12 30 C12 33 17 36.5 17 36.5 C17 36.5 22 33 22 30 C22 26.5 17 26.5 17 30 Z"
          fill="#F43F5E"
        />
        {/* Golden 4-point Stars */}
        <path
          className="mascot-sparkle-delay"
          d="M102 22 L104 27 L109 29 L104 31 L102 36 L100 31 L95 29 L100 27 Z"
          fill="#FACC15"
        />
        <path
          className="mascot-sparkle"
          d="M96 44 L97.5 47.5 L101 49 L97.5 50.5 L96 54 L94.5 50.5 L91 49 L94.5 47.5 Z"
          fill="#FB923C"
        />
        {isCelebrate && (
          <path
            className="mascot-sparkle-delay"
            d="M22 48 L23.8 52 L28 53.8 L23.8 55.6 L22 59.8 L20.2 55.6 L16 53.8 L20.2 52 Z"
            fill="#34D399"
          />
        )}
      </g>
    ) : null;

  const renderSweatDrop = () =>
    isSweat ? (
      <g className="mascot-sweat">
        <path
          d="M90 36 C90 36 96 45 96 49 C96 52.3 93.3 55 90 55 C86.7 55 84 52.3 84 49 C84 45 90 36 90 36 Z"
          fill="#38BDF8"
          stroke="#0284C7"
          strokeWidth="1.6"
        />
        <circle cx="88.5" cy="48.5" r="1.4" fill="#E0F2FE" />
      </g>
    ) : null;

  const renderEyes = () => {
    if (isHappy) {
      return (
        <g stroke="#292524" strokeWidth="3.2" strokeLinecap="round" fill="none">
          <path d="M39 62 Q45 54 51 62" />
          <path d="M69 62 Q75 54 81 62" />
        </g>
      );
    }

    if (isSad) {
      return (
        <g>
          {/* Worried brows */}
          <path d="M37 52 Q43 54 49 50" stroke="#78350F" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M83 52 Q77 54 71 50" stroke="#78350F" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          {/* Watery glassy eyes */}
          <circle cx="45" cy="61" r="5.2" fill="#1C1917" />
          <circle cx="75" cy="61" r="5.2" fill="#1C1917" />
          <circle cx="43.5" cy="59.2" r="2.2" fill="#FFFFFF" />
          <circle cx="73.5" cy="59.2" r="2.2" fill="#FFFFFF" />
          <circle cx="46.8" cy="63" r="1.3" fill="#BAE6FD" />
          <circle cx="76.8" cy="63" r="1.3" fill="#BAE6FD" />
          {/* Animated falling teardrops */}
          <path
            className="mascot-tear"
            d="M42 67 C42 67 45.5 72.5 45.5 74.8 C45.5 76.7 44 78.2 42 78.2 C40 78.2 38.5 76.7 38.5 74.8 C38.5 72.5 42 67 42 67 Z"
            fill="#38BDF8"
          />
          <path
            className="mascot-tear-delay"
            d="M78 67 C78 67 81.5 72.5 81.5 74.8 C81.5 76.7 80 78.2 78 78.2 C76 78.2 74.5 76.7 74.5 74.8 C74.5 72.5 78 67 78 67 Z"
            fill="#38BDF8"
          />
        </g>
      );
    }

    if (isSweat) {
      return (
        <g>
          {/* Focused brows */}
          <path d="M38 52 L50 55" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M82 52 L70 55" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="45" cy="61" r="4.6" fill="#1C1917" />
          <circle cx="75" cy="61" r="4.6" fill="#1C1917" />
          <circle cx="43.5" cy="59.5" r="1.7" fill="#FFFFFF" />
          <circle cx="73.5" cy="59.5" r="1.7" fill="#FFFFFF" />
        </g>
      );
    }

    // Idle glossy blinking eyes
    return (
      <g className="mascot-blink">
        <circle cx="45" cy="60" r="5" fill="#1C1917" />
        <circle cx="75" cy="60" r="5" fill="#1C1917" />
        <circle cx="43.3" cy="58.2" r="2" fill="#FFFFFF" />
        <circle cx="73.3" cy="58.2" r="2" fill="#FFFFFF" />
        <circle cx="46.8" cy="61.8" r="0.9" fill="#FFFFFF" opacity="0.85" />
        <circle cx="76.8" cy="61.8" r="0.9" fill="#FFFFFF" opacity="0.85" />
      </g>
    );
  };

  if (type === 'dog') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        {renderSparkles()}
        <g className={bodyAnimClass}>
          {renderCrown()}

          {/* Soft collar/body shoulder */}
          <ellipse cx="60" cy="103" rx="28" ry="13" fill="#EA580C" />
          <rect x="44" y="92" width="32" height="7" rx="3.5" fill="#C83E37" />
          <circle cx="60" cy="99" r="4.2" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.2" />

          {/* Puppy Ears (droop low when sad, perk/twitch when idle/happy) */}
          <g
            transform={isSad ? 'rotate(-24 30 48) translate(-3 8)' : undefined}
            className={!isSad ? 'mascot-ear-twitch' : undefined}
          >
            <ellipse
              cx="28"
              cy="46"
              rx="13"
              ry="20"
              transform="rotate(20 28 46)"
              fill="#C26D27"
              stroke="#92400E"
              strokeWidth="2.2"
            />
            <ellipse
              cx="29"
              cy="47"
              rx="6.5"
              ry="12"
              transform="rotate(20 29 47)"
              fill="#FDBA74"
              opacity="0.7"
            />
          </g>
          <g transform={isSad ? 'rotate(24 90 48) translate(3 8)' : undefined}>
            <ellipse
              cx="92"
              cy="46"
              rx="13"
              ry="20"
              transform="rotate(-20 92 46)"
              fill="#C26D27"
              stroke="#92400E"
              strokeWidth="2.2"
            />
            <ellipse
              cx="91"
              cy="47"
              rx="6.5"
              ry="12"
              transform="rotate(-20 91 47)"
              fill="#FDBA74"
              opacity="0.7"
            />
          </g>

          {/* Head */}
          <ellipse
            cx="60"
            cy="63"
            rx="36"
            ry="32"
            fill="#E8923C"
            stroke="#92400E"
            strokeWidth="2.4"
          />

          {/* Cream Shiba/Corgi Face Mask */}
          <path
            d="M32 72 C32 54 46 53 60 60 C74 53 88 54 88 72 C88 86 76 93 60 93 C44 93 32 86 32 72 Z"
            fill="#FFF7ED"
          />
          {/* Cute Shiba Cream Eyebrow Dots */}
          <ellipse cx="45" cy="48" rx="4.2" ry="2.6" fill="#FEF3C7" />
          <ellipse cx="75" cy="48" rx="4.2" ry="2.6" fill="#FEF3C7" />

          {/* Rosy Cheeks */}
          <ellipse
            cx="36"
            cy="70"
            rx="6"
            ry="3.6"
            fill="#FB7185"
            opacity={isHappy ? 0.65 : 0.35}
          />
          <ellipse
            cx="84"
            cy="70"
            rx="6"
            ry="3.6"
            fill="#FB7185"
            opacity={isHappy ? 0.65 : 0.35}
          />

          {renderEyes()}

          {/* Dark Button Nose */}
          <ellipse cx="60" cy="69" rx="5.2" ry="3.8" fill="#292524" />
          <ellipse cx="58.5" cy="68" rx="1.6" ry="1" fill="#78716C" />

          {/* Mouth & Tongue */}
          {isHappy ? (
            <g>
              <path
                d="M52 75 Q56 79 60 75 Q64 79 68 75"
                stroke="#292524"
                strokeWidth="2.3"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M56 77 C56 85 64 85 64 77 Z"
                fill="#FB7185"
                stroke="#E11D48"
                strokeWidth="1.3"
              />
            </g>
          ) : isSad ? (
            <path
              d="M53 79 Q60 74 67 79"
              stroke="#292524"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />
          ) : isSweat ? (
            <path
              d="M55 77 Q60 75 65 77"
              stroke="#292524"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />
          ) : (
            <path
              d="M53 75 Q56.5 79 60 75 Q63.5 79 67 75"
              stroke="#292524"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />
          )}

          {renderSweatDrop()}
        </g>
      </svg>
    );
  }

  // Default: Cute Orange Tabby Cat (Mèo Cam)
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      {renderSparkles()}
      <g className={bodyAnimClass}>
        {renderCrown()}

        {/* Soft body & red collar with golden bell */}
        <ellipse cx="60" cy="104" rx="26" ry="12" fill="#F59E0B" />
        <rect x="45" y="92" width="30" height="6.5" rx="3.2" fill="#C83E37" />
        <circle cx="60" cy="99" r="4.2" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.2" />

        {/* Left Ear (droops when sad, twitches gently when idle) */}
        <g
          transform={isSad ? 'rotate(-30 34 40) translate(-4 6)' : undefined}
          className={!isSad ? 'mascot-ear-twitch' : undefined}
        >
          <path
            d="M27 52 L24 22 L50 36 Z"
            fill="#F59E0B"
            stroke="#B45309"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M30 47 L28 29 L44 38 Z" fill="#FDA4AF" opacity="0.85" />
        </g>

        {/* Right Ear */}
        <g transform={isSad ? 'rotate(30 86 40) translate(4 6)' : undefined}>
          <path
            d="M93 52 L96 22 L70 36 Z"
            fill="#F59E0B"
            stroke="#B45309"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M90 47 L92 29 L76 38 Z" fill="#FDA4AF" opacity="0.85" />
        </g>

        {/* Round Ginger Head */}
        <ellipse
          cx="60"
          cy="64"
          rx="36"
          ry="31"
          fill="#FBBF24"
          stroke="#B45309"
          strokeWidth="2.4"
        />

        {/* Cream Muzzle */}
        <ellipse cx="60" cy="75" rx="22" ry="15" fill="#FFFBEB" />

        {/* Ginger Tabby Forehead Stripes */}
        <path
          d="M60 34 L60 44 M52 36 L54 44 M68 36 L66 44"
          stroke="#B45309"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Whiskers */}
        <g stroke="#92400E" strokeWidth="1.8" strokeLinecap="round" opacity="0.75">
          <path d="M18 65 L31 67 M17 72 L30 72" />
          <path d="M102 65 L89 67 M103 72 L90 72" />
        </g>

        {/* Rosy Cheeks */}
        <ellipse
          cx="35"
          cy="70"
          rx="6"
          ry="3.6"
          fill="#FB7185"
          opacity={isHappy ? 0.7 : 0.38}
        />
        <ellipse
          cx="85"
          cy="70"
          rx="6"
          ry="3.6"
          fill="#FB7185"
          opacity={isHappy ? 0.7 : 0.38}
        />

        {renderEyes()}

        {/* Cute Pink Cat Nose */}
        <path d="M56.5 68 L63.5 68 L60 72 Z" fill="#F43F5E" />

        {/* Mouth */}
        {isHappy ? (
          <g>
            <path
              d="M52 74 Q56 79 60 74 Q64 79 68 74"
              stroke="#292524"
              strokeWidth="2.3"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M56.5 76.5 Q60 83 63.5 76.5 Z" fill="#FDA4AF" />
          </g>
        ) : isSad ? (
          <path
            d="M53 79 Q56.5 76 60 78 Q63.5 76 67 79"
            stroke="#292524"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
        ) : isSweat ? (
          <path
            d="M55 77 Q60 75 65 77"
            stroke="#292524"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <path
            d="M53 74 Q56.5 78.5 60 74 Q63.5 78.5 67 74"
            stroke="#292524"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {renderSweatDrop()}
      </g>
    </svg>
  );
}

interface StudyMascotProps {
  mascotType?: MascotType;
  mood: MascotMood;
  message?: string;
  size?: 'compact' | 'celebrate';
  onPat?: () => void;
}

const BUBBLE_STYLES: Record<MascotMood, string> = {
  idle: 'border-stone-200 bg-white text-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200',
  sad: 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200',
  sweat:
    'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-200',
  happy:
    'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-200',
  celebrate:
    'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200',
};

/**
 * Companion Mascot widget placed cleanly beside/above the study card header so it NEVER
 * obscures Hanzi characters or action buttons on mobile or desktop.
 */
export function StudyMascot({
  mascotType = 'cat',
  mood,
  message,
  size = 'compact',
  onPat,
}: StudyMascotProps) {
  if (mascotType === 'off') return null;

  const displayMsg = message || MASCOT_MESSAGES[mood][0];
  const mascotName = mascotType === 'dog' ? 'Cún Corgi' : 'Mèo Cam';

  if (size === 'celebrate') {
    return (
      <div className="flex flex-col items-center justify-center gap-2 text-center">
        <button
          type="button"
          onClick={onPat}
          title={`Vỗ đầu ${mascotName}`}
          className="cursor-pointer transition-transform active:scale-95"
        >
          <MascotAvatarSVG type={mascotType} mood="celebrate" className="h-28 w-28" />
        </button>
        <div
          className={`max-w-md rounded-2xl border px-4 py-2 text-xs font-bold shadow-2xs ${BUBBLE_STYLES.celebrate}`}
        >
          👑 {displayMsg}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-2.5">
      {/* Compact Speech Bubble */}
      <div
        className={`relative max-w-[230px] rounded-2xl border px-3 py-1.5 text-xs font-semibold shadow-2xs transition-colors sm:max-w-xs ${BUBBLE_STYLES[mood]}`}
      >
        <span className="line-clamp-2 leading-snug">{displayMsg}</span>
      </div>

      {/* Interactive Mascot Avatar */}
      <button
        type="button"
        onClick={onPat}
        aria-label={`Linh vật ${mascotName} — nhấn để tương tác`}
        title={`${mascotName} đồng hành (Nhấn để cổ vũ!)`}
        className="shrink-0 cursor-pointer rounded-2xl p-0.5 transition-transform hover:scale-105 active:scale-95"
      >
        <MascotAvatarSVG type={mascotType} mood={mood} className="h-14 w-14 sm:h-16 sm:w-16" />
      </button>
    </div>
  );
}
