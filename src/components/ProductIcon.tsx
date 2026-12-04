import React from 'react';
import type { ItemCategory } from '../types';

/**
 * Hand-drawn SVG pictures for the menu tiles.
 * The POS runs offline, so every picture is drawn in the app instead of loading
 * a photo from the network. Shapes share one 64x64 grid and one visual weight so
 * the grid reads as a set.
 */

type IconProps = { className?: string };

const SodaCan: React.FC<{ body: string; band: string; label: string }> = ({ body, band, label }) => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="20" y="10" width="24" height="44" rx="7" fill={body} />
    <rect x="20" y="10" width="7" height="44" rx="3.5" fill="#ffffff" opacity="0.16" />
    <rect x="20" y="24" width="24" height="12" fill={band} />
    <rect x="20" y="24" width="24" height="12" fill="#ffffff" opacity="0.08" />
    <text x="32" y="33.4" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#ffffff" opacity="0.92">{label}</text>
    <ellipse cx="32" cy="10.5" rx="12" ry="3.4" fill="#d4d4d8" />
    <ellipse cx="32" cy="10" rx="9.5" ry="2.4" fill="#a1a1aa" />
    <rect x="28" y="8.6" width="7" height="2" rx="1" fill="#e4e4e7" />
    <ellipse cx="32" cy="53" rx="12" ry="3.2" fill="#000000" opacity="0.25" />
  </svg>
);

const WaterBottle: React.FC<IconProps> = () => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="27" y="6" width="10" height="6" rx="2" fill="#38bdf8" />
    <rect x="28.5" y="11" width="7" height="6" fill="#a5f3fc" opacity="0.6" />
    <path d="M25 17h14a5 5 0 0 1 5 5v27a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5V22a5 5 0 0 1 5-5Z" fill="#e0f2fe" opacity="0.28" />
    <path d="M25 17h14a5 5 0 0 1 5 5v9H20v-9a5 5 0 0 1 5-5Z" fill="#e0f2fe" opacity="0.14" />
    <path d="M20 31h24v18a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5V31Z" fill="#38bdf8" opacity="0.75" />
    <path d="M23 33h5v19h-5z" fill="#ffffff" opacity="0.25" />
    <path d="M20 31h24" stroke="#7dd3fc" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

const ChipsBag: React.FC<IconProps> = () => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M19 12h26l-3 8 3 6-3 6 3 6-3 6 3 6H19l3-6-3-6 3-6-3-6 3-6-3-8Z" fill="#f59e0b" opacity="0.85" />
    <path d="M19 12h26l-3 8H22l-3-8Z" fill="#fbbf24" />
    <path d="M19 52h26l-3-6H22l-3 6Z" fill="#d97706" opacity="0.6" />
    <circle cx="32" cy="32" r="8" fill="#fde68a" opacity="0.9" />
    <path d="M27 34c2-4 8-4 10 0-3 3-7 3-10 0Z" fill="#b45309" opacity="0.7" />
    <path d="M23 20h6M23 44h6" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.5" />
  </svg>
);

const HotCup: React.FC<{ tea?: boolean }> = ({ tea }) => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M17 26h30v14a15 15 0 0 1-15 15h0a15 15 0 0 1-15-15V26Z" fill={tea ? '#a16207' : '#e4e4e7'} />
    <path d="M17 26h30v5H17z" fill="#ffffff" opacity="0.35" />
    <path d="M17 26h30v14a15 15 0 0 1-15 15h0a15 15 0 0 1-15-15V26Z" fill="#000000" opacity="0.06" />
    <path d="M47 30h4a7 7 0 0 1 0 14h-4" stroke="#d4d4d8" strokeWidth="3" strokeLinecap="round" />
    <ellipse cx="32" cy="26" rx="15" ry="3.6" fill={tea ? '#ca8a04' : '#8b5e3c'} />
    {tea ? (
      <>
        <path d="M44 22l8-8" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
        <rect x="48" y="10" width="7" height="6" rx="1" fill="#fde68a" />
      </>
    ) : (
      <>
        <path d="M27 18c0-3 3-3 3-6M34 18c0-3 3-3 3-6" stroke="#d4d4d8" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      </>
    )}
    <path d="M22 56h20" stroke="#52525b" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const ChocolateBar: React.FC<IconProps> = () => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="16" y="14" width="32" height="38" rx="4" fill="#78350f" />
    <rect x="18" y="16" width="28" height="34" rx="3" fill="#a16207" />
    <g fill="#78350f" opacity="0.55">
      <rect x="21" y="19" width="10" height="9" rx="1.5" />
      <rect x="33" y="19" width="10" height="9" rx="1.5" />
      <rect x="21" y="30" width="10" height="9" rx="1.5" />
      <rect x="33" y="30" width="10" height="9" rx="1.5" />
      <rect x="21" y="41" width="10" height="6" rx="1.5" />
      <rect x="33" y="41" width="10" height="6" rx="1.5" />
    </g>
    <path d="M18 22h28" stroke="#ffffff" strokeWidth="1.4" opacity="0.25" />
  </svg>
);

const NoodleCup: React.FC<IconProps> = () => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M18 22h28l-4 32a4 4 0 0 1-4 3.6H26a4 4 0 0 1-4-3.6L18 22Z" fill="#ef4444" opacity="0.85" />
    <path d="M18 22h28l-1 8H19l-1-8Z" fill="#fca5a5" opacity="0.8" />
    <ellipse cx="32" cy="22" rx="14" ry="4" fill="#fde68a" />
    <path d="M22 22c3-4 6 2 9-2s6 2 9-2" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
    <rect x="24" y="36" width="16" height="9" rx="2" fill="#ffffff" opacity="0.9" />
    <path d="M27 40.5h10" stroke="#ef4444" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M40 8l-6 12" stroke="#a1a1aa" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

const EnergyCan: React.FC<IconProps> = () => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="22" y="8" width="20" height="48" rx="6" fill="#27272a" />
    <rect x="22" y="8" width="6" height="48" rx="3" fill="#ffffff" opacity="0.1" />
    <rect x="22" y="20" width="20" height="24" fill="#84cc16" opacity="0.9" />
    <path d="M34 23l-6 10h4l-2 8 7-11h-4l1-7Z" fill="#18181b" />
    <ellipse cx="32" cy="8.5" rx="10" ry="3" fill="#a1a1aa" />
    <rect x="28" y="7" width="6" height="1.8" rx="0.9" fill="#e4e4e7" />
  </svg>
);

const JuiceBox: React.FC<IconProps> = () => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M20 22h24v34H20z" fill="#f97316" opacity="0.85" />
    <path d="M20 22l6-6h24l-6 6H20Z" fill="#fdba74" />
    <path d="M44 22l6-6v34l-6 6V22Z" fill="#c2410c" opacity="0.7" />
    <circle cx="32" cy="38" r="8" fill="#ffedd5" opacity="0.9" />
    <path d="M32 31c3 3 3 7 0 10-3-3-3-7 0-10Z" fill="#f97316" />
    <path d="M38 16V8" stroke="#e4e4e7" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

const GamepadIcon: React.FC<IconProps> = () => (
  <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="14" y="22" width="36" height="22" rx="10" fill="#8b5cf6" opacity="0.85" />
    <rect x="20" y="29" width="10" height="3" rx="1.5" fill="#f4f4f5" />
    <rect x="23.5" y="25.5" width="3" height="10" rx="1.5" fill="#f4f4f5" />
    <circle cx="43" cy="28" r="2.6" fill="#f4f4f5" />
    <circle cx="47.5" cy="33" r="2.6" fill="#f4f4f5" />
  </svg>
);

type Kind =
  | 'pepsi' | 'sevenUp' | 'water' | 'chips' | 'coffee' | 'tea'
  | 'chocolate' | 'noodles' | 'energy' | 'juice' | 'gamepad';

const match = (text: string, words: string[]) => words.some((w) => text.includes(w));

/** Pick a picture from the item's own names, falling back to its category. */
const iconKindFor = (nameEnglish: string, nameArabic: string, category: ItemCategory): Kind => {
  const en = (nameEnglish || '').toLowerCase();
  const ar = nameArabic || '';
  const both = `${en} ${ar}`;

  if (match(both, ['7up', '7 up', 'seven up', 'سفن', 'سفن اب', 'سفن أب'])) return 'sevenUp';
  if (match(both, ['pepsi', 'cola', 'كولا', 'ببسي', 'بيبسي'])) return 'pepsi';
  if (match(both, ['energy', 'red bull', 'ريد بُل', 'ريد بول', 'طاقة', 'مشروب طاقة'])) return 'energy';
  if (match(both, ['water', 'مياه', 'مياة', 'ماء'])) return 'water';
  if (match(both, ['juice', 'عصير', 'مانجا', 'برتقال'])) return 'juice';
  if (match(both, ['coffee', 'espresso', 'latte', 'قهوة', 'نسكافيه', 'كوفي'])) return 'coffee';
  if (match(both, ['tea', 'شاي'])) return 'tea';
  if (match(both, ['chips', 'chip', 'شيبس', 'بطاطس', 'بطاطا'])) return 'chips';
  if (match(both, ['noodle', 'indomie', 'اندومي', 'إندومي', 'نودلز', 'شعرية'])) return 'noodles';
  if (match(both, ['chocolate', 'شوكولاتة', 'شوكولا', 'شيكولاتة'])) return 'chocolate';
  if (match(both, ['gamepad', 'ps', 'playstation'])) return 'gamepad';

  switch (category) {
    case 'Cold Drinks':
      return 'pepsi';
    case 'Hot Drinks':
      return 'coffee';
    case 'Snacks':
      return 'chips';
    case 'Bar':
    default:
      return 'chocolate';
  }
};

export const ProductIcon: React.FC<{
  nameEnglish: string;
  nameArabic: string;
  category: ItemCategory;
  className?: string;
}> = ({ nameEnglish, nameArabic, category, className }) => {
  const kind = iconKindFor(nameEnglish, nameArabic, category);

  let picture: React.ReactNode;
  switch (kind) {
    case 'pepsi':
      picture = <SodaCan body="#1d4ed8" band="#1e3a8a" label="COLA" />;
      break;
    case 'sevenUp':
      picture = <SodaCan body="#15803d" band="#166534" label="LEMON" />;
      break;
    case 'water':
      picture = <WaterBottle />;
      break;
    case 'chips':
      picture = <ChipsBag />;
      break;
    case 'coffee':
      picture = <HotCup />;
      break;
    case 'tea':
      picture = <HotCup tea />;
      break;
    case 'chocolate':
      picture = <ChocolateBar />;
      break;
    case 'noodles':
      picture = <NoodleCup />;
      break;
    case 'energy':
      picture = <EnergyCan />;
      break;
    case 'juice':
      picture = <JuiceBox />;
      break;
    case 'gamepad':
    default:
      picture = <GamepadIcon />;
      break;
  }

  return (
    <span className={className} aria-hidden="true">
      <span className="block h-full w-full">{picture}</span>
    </span>
  );
};
