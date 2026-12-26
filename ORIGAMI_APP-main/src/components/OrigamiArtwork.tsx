import { cn } from '../lib/utils';

type Motif =
  | 'fox'
  | 'crane'
  | 'frog'
  | 'fish'
  | 'butterfly'
  | 'lotus'
  | 'leaf'
  | 'boat'
  | 'star'
  | 'cube'
  | 'pyramid'
  | 'diamond'
  | 'envelope'
  | 'modular';

const CATEGORY_GRADIENTS: Record<string, string> = {
  Animals: 'linear-gradient(135deg, #fde6d8 0%, #f5c6aa 100%)',
  Objects: 'linear-gradient(135deg, #e3ecfa 0%, #c8daf7 100%)',
  Nature: 'linear-gradient(135deg, #dff3e4 0%, #bce3c8 100%)',
  Flowers: 'linear-gradient(135deg, #fce1ea 0%, #f7c5d7 100%)',
  Modular: 'linear-gradient(135deg, #ebe3fa 0%, #d4c4f5 100%)',
  Geometrical: 'linear-gradient(135deg, #f3ead8 0%, #e5d2b0 100%)',
  Traditional: 'linear-gradient(135deg, #f6efe2 0%, #e7dac2 100%)',
  Useful: 'linear-gradient(135deg, #e4eef2 0%, #c7dde6 100%)',
  Beginner: 'linear-gradient(135deg, #eef2e2 0%, #d8e3bf 100%)',
};

const DEFAULT_FALLBACK_GRADIENT = 'linear-gradient(135deg, #f3efe7 0%, #e4ddd0 100%)';

export function resolveVisualGradient(placeholderColor?: string, category?: string): string {
  const trimmed = placeholderColor?.trim();
  // Replace near-white default placeholders with warm paper tones so cards never look blank.
  if (trimmed && !trimmed.includes('#fdfbfb')) {
    return trimmed;
  }
  if (category && CATEGORY_GRADIENTS[category]) {
    return CATEGORY_GRADIENTS[category];
  }
  return DEFAULT_FALLBACK_GRADIENT;
}

function resolveMotif(slug?: string, title?: string, category?: string): Motif {
  const key = `${slug ?? ''} ${title ?? ''}`.toLowerCase();
  if (/fox|cat/.test(key)) return 'fox';
  if (/crane|bird|phoenix/.test(key)) return 'crane';
  if (/frog/.test(key)) return 'frog';
  if (/fish|penguin/.test(key)) return 'fish';
  if (/butterfly/.test(key)) return 'butterfly';
  if (/leaf|sprout/.test(key)) return 'leaf';
  if (/lotus|flower|blossom|tulip|iris|bud/.test(key)) return 'lotus';
  if (/boat|ship/.test(key)) return 'boat';
  if (/star|plate/.test(key)) return 'star';
  if (/pyramid/.test(key)) return 'pyramid';
  if (/envelope/.test(key)) return 'envelope';
  if (/diamond/.test(key)) return 'diamond';
  if (/cube|box/.test(key)) return 'cube';
  if (/modular|sonobe|kusudama|ring|coaster|corner|frame|pagoda/.test(key)) return 'modular';

  switch ((category ?? '').toLowerCase()) {
    case 'animals':
      return 'fox';
    case 'objects':
    case 'useful':
      return 'cube';
    case 'nature':
    case 'flowers':
      return 'lotus';
    case 'modular':
      return 'modular';
    case 'geometrical':
      return 'pyramid';
    default:
      return 'crane';
  }
}

function MotifSvg({ motif }: { motif: Motif }) {
  const stroke = 'currentColor';
  switch (motif) {
    case 'fox':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="24,24 52,48 26,64" fill="currentColor" fillOpacity="0.16" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="96,24 68,48 94,64" fill="currentColor" fillOpacity="0.16" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="26,64 52,48 68,48 94,64 60,98" fill="currentColor" fillOpacity="0.1" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="60" y1="48" x2="60" y2="98" stroke={stroke} strokeWidth="2" strokeDasharray="4 4" opacity="0.55" />
          <polygon points="54,88 66,88 60,98" fill="currentColor" fillOpacity="0.7" />
        </svg>
      );
    case 'crane':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,26 84,56 60,72 36,56" fill="currentColor" fillOpacity="0.14" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="36,56 16,38 48,46" fill="currentColor" fillOpacity="0.2" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="84,56 102,32 94,48 72,62" fill="currentColor" fillOpacity="0.12" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="60,26 44,58 76,58" fill="currentColor" fillOpacity="0.08" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="60" y1="26" x2="60" y2="72" stroke={stroke} strokeWidth="2" strokeDasharray="4 4" opacity="0.5" />
        </svg>
      );
    case 'frog':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,24 88,52 60,82 32,52" fill="currentColor" fillOpacity="0.15" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="32,52 20,78 44,70" fill="currentColor" fillOpacity="0.18" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="88,52 100,78 76,70" fill="currentColor" fillOpacity="0.18" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="44,70 36,96 54,84" fill="currentColor" fillOpacity="0.12" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
          <polygon points="76,70 84,96 66,84" fill="currentColor" fillOpacity="0.12" stroke={stroke} strokeWidth="2.3" strokeLinejoin="round" />
        </svg>
      );
    case 'fish':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="22,60 56,30 82,60 56,90" fill="currentColor" fillOpacity="0.15" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="82,60 102,38 98,60 102,82" fill="currentColor" fillOpacity="0.22" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="56" y1="30" x2="56" y2="90" stroke={stroke} strokeWidth="2" strokeDasharray="4 4" opacity="0.5" />
          <circle cx="38" cy="56" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'butterfly':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,54 20,28 24,62 56,64" fill="currentColor" fillOpacity="0.18" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="60,54 100,28 96,62 64,64" fill="currentColor" fillOpacity="0.14" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="56,64 28,72 38,94 60,72" fill="currentColor" fillOpacity="0.12" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="64,64 92,72 82,94 60,72" fill="currentColor" fillOpacity="0.1" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="60" y1="36" x2="60" y2="88" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'lotus':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,22 76,56 60,84 44,56" fill="currentColor" fillOpacity="0.2" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="44,56 22,42 32,76 60,84" fill="currentColor" fillOpacity="0.13" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="76,56 98,42 88,76 60,84" fill="currentColor" fillOpacity="0.13" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="28,84 60,96 92,84 60,80" fill="currentColor" fillOpacity="0.1" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case 'leaf':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,20 88,58 60,96 32,58" fill="currentColor" fillOpacity="0.15" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="60" y1="20" x2="60" y2="104" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
          <polyline points="42,50 60,64 78,50" stroke={stroke} strokeWidth="2" opacity="0.6" />
          <polyline points="46,72 60,82 74,72" stroke={stroke} strokeWidth="2" opacity="0.6" />
        </svg>
      );
    case 'boat':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,26 84,68 36,68" fill="currentColor" fillOpacity="0.18" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="18,68 102,68 86,92 34,92" fill="currentColor" fillOpacity="0.12" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="60" y1="26" x2="60" y2="92" stroke={stroke} strokeWidth="2" strokeDasharray="4 4" opacity="0.5" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon
            points="60,20 71,45 98,48 77,67 83,94 60,80 37,94 43,67 22,48 49,45"
            fill="currentColor"
            fillOpacity="0.15"
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="60,20 60,80 37,94 43,67" fill="currentColor" fillOpacity="0.08" />
          <circle cx="60" cy="60" r="6" stroke={stroke} strokeWidth="2" opacity="0.5" />
        </svg>
      );
    case 'cube':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,22 94,42 60,62 26,42" fill="currentColor" fillOpacity="0.12" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="26,42 60,62 60,98 26,78" fill="currentColor" fillOpacity="0.2" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="94,42 60,62 60,98 94,78" fill="currentColor" fillOpacity="0.08" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="43" y1="32" x2="77" y2="52" stroke={stroke} strokeWidth="1.8" strokeDasharray="3 3" opacity="0.5" />
        </svg>
      );
    case 'pyramid':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,22 24,88 64,96" fill="currentColor" fillOpacity="0.18" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="60,22 64,96 98,78" fill="currentColor" fillOpacity="0.09" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="24" y1="88" x2="98" y2="78" stroke={stroke} strokeWidth="2" strokeDasharray="4 4" opacity="0.5" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,18 96,58 60,102 24,58" fill="currentColor" fillOpacity="0.14" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <polyline points="24,58 60,46 96,58" stroke={stroke} strokeWidth="2" opacity="0.65" />
          <line x1="60" y1="18" x2="60" y2="102" stroke={stroke} strokeWidth="2" strokeDasharray="4 4" opacity="0.55" />
        </svg>
      );
    case 'envelope':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <rect x="22" y="34" width="76" height="52" rx="6" fill="currentColor" fillOpacity="0.12" stroke={stroke} strokeWidth="2.5" />
          <polyline points="22,38 60,64 98,38" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
          <line x1="22" y1="82" x2="46" y2="56" stroke={stroke} strokeWidth="2" opacity="0.5" />
          <line x1="98" y1="82" x2="74" y2="56" stroke={stroke} strokeWidth="2" opacity="0.5" />
        </svg>
      );
    case 'modular':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full" fill="none">
          <polygon points="60,20 80,44 60,68 40,44" fill="currentColor" fillOpacity="0.18" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="40,44 60,68 40,92 20,68" fill="currentColor" fillOpacity="0.12" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="80,44 100,68 80,92 60,68" fill="currentColor" fillOpacity="0.14" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
          <polygon points="60,68 80,92 60,104 40,92" fill="currentColor" fillOpacity="0.09" stroke={stroke} strokeWidth="2.4" strokeLinejoin="round" />
        </svg>
      );
  }
}

interface OrigamiArtworkProps {
  slug?: string;
  title?: string;
  category?: string;
  placeholderColor?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Renders deterministic folded-paper vector artwork and warm paper gradients
 * for categories, bundled models, or remote images that are loading/unavailable.
 */
export function OrigamiArtwork({
  slug,
  title,
  category,
  placeholderColor,
  className,
  compact = false,
}: OrigamiArtworkProps) {
  const motif = resolveMotif(slug, title, category);
  const background = resolveVisualGradient(placeholderColor, category);

  return (
    <div
      aria-hidden="true"
      className={cn('relative overflow-hidden flex items-center justify-center', className)}
      style={{ background }}
    >
      <div className="absolute inset-0 opacity-20 dark:opacity-10 bg-[radial-gradient(circle_at_25%_20%,rgba(255,255,255,0.9),transparent_60%)] pointer-events-none" />
      <div
        className={cn(
          'relative text-[#2D2D2D]/85 transition-transform duration-500',
          compact ? 'w-14 h-14' : 'w-28 h-28',
        )}
      >
        <MotifSvg motif={motif} />
      </div>
    </div>
  );
}
