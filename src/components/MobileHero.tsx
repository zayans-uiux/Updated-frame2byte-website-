import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface MonsterExpression {
  id: string;
  faceX: number;
  faceY: number;
  faceRotate: number;
  pupilX: number;
  pupilY: number;
  mouthType: 'happy-teeth' | 'smile-left' | 'grin-right' | 'sad' | 'happy-wide';
}

const EXPRESSIONS: MonsterExpression[] = [
  {
    id: 'happy-teeth',
    faceX: 0,
    faceY: 0,
    faceRotate: 0,
    pupilX: 0,
    pupilY: 2,
    mouthType: 'happy-teeth',
  },
  {
    id: 'look-left-smile',
    faceX: -12,
    faceY: 1,
    faceRotate: -2.5,
    pupilX: -9,
    pupilY: -1,
    mouthType: 'smile-left',
  },
  {
    id: 'look-right-grin',
    faceX: 12,
    faceY: -1,
    faceRotate: 2.5,
    pupilX: 9,
    pupilY: -1,
    mouthType: 'grin-right',
  },
  {
    id: 'sad-pout',
    faceX: -4,
    faceY: 4,
    faceRotate: -1.5,
    pupilX: -4,
    pupilY: 4,
    mouthType: 'sad',
  },
  {
    id: 'happy-wide',
    faceX: 0,
    faceY: -2,
    faceRotate: 0,
    pupilX: 0,
    pupilY: 0,
    mouthType: 'happy-wide',
  },
];

export default function MobileHero() {
  const [exprIndex, setExprIndex] = useState(0);
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    const moodTimer = window.setInterval(() => {
      setExprIndex((prev) => (prev + 1) % EXPRESSIONS.length);
    }, 2400);

    return () => window.clearInterval(moodTimer);
  }, []);

  useEffect(() => {
    const blinkInterval = window.setInterval(() => {
      setIsBlinking(true);
      window.setTimeout(() => setIsBlinking(false), 140);
    }, 3600);

    return () => window.clearInterval(blinkInterval);
  }, []);

  const current = EXPRESSIONS[exprIndex];

  const handleScrollDown = () => {
    const target = document.getElementById('social-proof');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollBy({ top: window.innerHeight * 0.85, behavior: 'smooth' });
    }
  };

  return (
    <section className="w-full h-[100dvh] min-h-[590px] max-h-[920px] bg-white flex flex-col overflow-hidden relative select-none">
      {/* Dedicated Header Breathing Zone — keeps FRAME2BYTE header & circle button completely clear */}
      <div className="w-full h-[68px] xs:h-[74px] bg-white shrink-0" />

      {/* 3-Bubble Cloud Crest: smaller balanced left/right bubbles + larger dominant center dome */}
      <div className="relative w-full h-[112px] xs:h-[122px] shrink-0 bg-white">
        <svg
          viewBox="0 0 390 120"
          preserveAspectRatio="none"
          className="w-full h-full block"
          aria-hidden="true"
        >
          {/* Left smaller bubble — fully visible inside left edge */}
          <ellipse cx="64" cy="116" rx="64" ry="54" fill="#FF3131" />
          {/* Centre largest, highest bubble */}
          <ellipse cx="195" cy="94" rx="74" ry="82" fill="#FF3131" />
          {/* Right smaller bubble — symmetrically balanced and inside right edge */}
          <ellipse cx="326" cy="116" rx="64" ry="54" fill="#FF3131" />
          {/* Seamless join into the orange body below */}
          <rect x="0" y="112" width="390" height="12" fill="#FF3131" />
        </svg>
      </div>

      {/* Main Cloudy Orange Monster Body */}
      <div className="flex-1 bg-[#FF3131] flex flex-col items-center justify-between px-5 pt-2 pb-[74px] relative -mt-px">
        {/* Coordinated Animated Monster Face + Headline Cluster */}
        <div className="flex-1 w-full flex flex-col items-center justify-center max-w-[340px] mx-auto -mt-4">
          <div
            onClick={() => setExprIndex((prev) => (prev + 1) % EXPRESSIONS.length)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                setExprIndex((prev) => (prev + 1) % EXPRESSIONS.length);
              }
            }}
            aria-label="Animated Frame2Byte character"
            className="w-[245px] xs:w-[270px] h-[145px] xs:h-[160px] cursor-pointer active:scale-[0.98] transition-transform"
          >
            <svg viewBox="0 0 280 165" className="w-full h-full overflow-visible">
              <defs>
                <clipPath id="left-eye-dome">
                  <path d="M 52 84 A 34 34 0 0 1 120 84 Z" />
                </clipPath>
                <clipPath id="right-eye-dome">
                  <path d="M 160 84 A 34 34 0 0 1 228 84 Z" />
                </clipPath>
              </defs>

              <motion.g
                animate={{
                  x: current.faceX,
                  y: current.faceY,
                  rotate: current.faceRotate,
                }}
                transition={{ type: 'spring', stiffness: 210, damping: 20 }}
                style={{ transformOrigin: '140px 88px' }}
              >
                <motion.g
                  animate={{ y: [0, -3, 0] }}
                  transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
                >
                  {/* LEFT EYE */}
                  <motion.g
                    animate={{ scaleY: isBlinking ? 0.08 : 1 }}
                    transition={{ duration: 0.09 }}
                    style={{ transformOrigin: '86px 84px' }}
                  >
                    <path d="M 52 84 A 34 34 0 0 1 120 84 Z" fill="#FFFFFF" />
                    <g clipPath="url(#left-eye-dome)">
                      <motion.circle
                        cx={86}
                        cy={84}
                        r={18}
                        fill="#0B0B0B"
                        animate={{
                          x: current.pupilX,
                          y: current.pupilY,
                        }}
                        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                      />
                    </g>
                    <motion.path
                      d="M 50 56 Q 68 48 92 44"
                      stroke="#FF3131"
                      strokeWidth="6"
                      strokeLinecap="round"
                      fill="none"
                      animate={{ opacity: current.mouthType === 'sad' ? 1 : 0 }}
                      transition={{ duration: 0.2 }}
                    />
                  </motion.g>

                  {/* RIGHT EYE */}
                  <motion.g
                    animate={{ scaleY: isBlinking ? 0.08 : 1 }}
                    transition={{ duration: 0.09 }}
                    style={{ transformOrigin: '194px 84px' }}
                  >
                    <path d="M 160 84 A 34 34 0 0 1 228 84 Z" fill="#FFFFFF" />
                    <g clipPath="url(#right-eye-dome)">
                      <motion.circle
                        cx={194}
                        cy={84}
                        r={18}
                        fill="#0B0B0B"
                        animate={{
                          x: current.pupilX,
                          y: current.pupilY,
                        }}
                        transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                      />
                    </g>
                    <motion.path
                      d="M 230 56 Q 212 48 188 44"
                      stroke="#FF3131"
                      strokeWidth="6"
                      strokeLinecap="round"
                      fill="none"
                      animate={{ opacity: current.mouthType === 'sad' ? 1 : 0 }}
                      transition={{ duration: 0.2 }}
                    />
                  </motion.g>

                  {/* 1. Happy Open Smile with 2 Cute Teeth */}
                  <motion.g
                    initial={false}
                    animate={{
                      opacity: current.mouthType === 'happy-teeth' ? 1 : 0,
                      scale: current.mouthType === 'happy-teeth' ? 1 : 0.85,
                    }}
                    transition={{ duration: 0.2 }}
                    style={{ transformOrigin: '140px 116px' }}
                  >
                    <path
                      d="M 103 102 L 177 102 A 37 36 0 0 1 103 102 Z"
                      fill="#0B0B0B"
                    />
                    <rect x="130" y="102" width="9" height="11" rx="3" fill="#FFFFFF" />
                    <rect x="141" y="102" width="9" height="11" rx="3" fill="#FFFFFF" />
                  </motion.g>

                  {/* 2. Sweet Warm Smile */}
                  <motion.path
                    d="M 110 112 Q 140 137 170 112"
                    stroke="#0B0B0B"
                    strokeWidth="9"
                    strokeLinecap="round"
                    fill="none"
                    initial={false}
                    animate={{
                      opacity: current.mouthType === 'smile-left' ? 1 : 0,
                      scale: current.mouthType === 'smile-left' ? 1 : 0.85,
                    }}
                    transition={{ duration: 0.2 }}
                    style={{ transformOrigin: '140px 120px' }}
                  />

                  {/* 3. Cheerful Grin */}
                  <motion.g
                    initial={false}
                    animate={{
                      opacity: current.mouthType === 'grin-right' ? 1 : 0,
                      scale: current.mouthType === 'grin-right' ? 1 : 0.85,
                    }}
                    transition={{ duration: 0.2 }}
                    style={{ transformOrigin: '140px 116px' }}
                  >
                    <path
                      d="M 100 105 Q 140 100 180 105 A 40 32 0 0 1 100 105 Z"
                      fill="#0B0B0B"
                    />
                    <path
                      d="M 118 103 L 162 103 L 160 112 Q 140 115 120 112 Z"
                      fill="#FFFFFF"
                    />
                  </motion.g>

                  {/* 4. Cute Sad Frown */}
                  <motion.path
                    d="M 112 132 Q 140 106 168 132"
                    stroke="#0B0B0B"
                    strokeWidth="8.5"
                    strokeLinecap="round"
                    fill="none"
                    initial={false}
                    animate={{
                      opacity: current.mouthType === 'sad' ? 1 : 0,
                      scale: current.mouthType === 'sad' ? 1 : 0.85,
                    }}
                    transition={{ duration: 0.2 }}
                    style={{ transformOrigin: '140px 120px' }}
                  />

                  {/* 5. Joyful Happy Wide Smile */}
                  <motion.g
                    initial={false}
                    animate={{
                      opacity: current.mouthType === 'happy-wide' ? 1 : 0,
                      scale: current.mouthType === 'happy-wide' ? 1 : 0.85,
                    }}
                    transition={{ duration: 0.2 }}
                    style={{ transformOrigin: '140px 118px' }}
                  >
                    <path
                      d="M 104 103 Q 140 110 176 103 A 37 35 0 0 1 104 103 Z"
                      fill="#0B0B0B"
                    />
                    <path
                      d="M 124 128 Q 140 120 156 128 A 18 12 0 0 1 124 128 Z"
                      fill="#FFFFFF"
                      opacity="0.92"
                    />
                  </motion.g>
                </motion.g>
              </motion.g>
            </svg>
          </div>

          <h1 className="mt-2 font-display font-black uppercase text-white text-[1.72rem] xs:text-[1.95rem] leading-[0.98] tracking-tight text-center">
            WHERE CONTENT <br />
            MEETS ATTENTION
          </h1>
        </div>

        <button
          type="button"
          onClick={handleScrollDown}
          className="text-white/75 hover:text-white font-mono font-bold text-[10px] uppercase tracking-widest py-1 cursor-pointer transition-colors"
        >
          SCROLL ↓
        </button>
      </div>
    </section>
  );
}
