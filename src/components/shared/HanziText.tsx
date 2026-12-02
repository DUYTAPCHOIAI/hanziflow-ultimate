import { useMemo } from 'react';
import { getToneClassName, getToneColoredChars } from '../../lib/chineseUtils';

interface HanziTextProps {
  text: string;
  showToneColors?: boolean;
  showRubyPinyin?: boolean;
  className?: string;
  rubyClassName?: string;
}

/**
 * Renders Chinese text with crisp Noto Sans SC typography,
 * optional per-character tone color-coding (via pinyin-pro),
 * and optional inline ruby pinyin annotations.
 */
export function HanziText({
  text,
  showToneColors = true,
  showRubyPinyin = false,
  className = '',
  rubyClassName = 'text-[0.38em] font-sans font-medium tracking-normal opacity-80',
}: HanziTextProps) {
  const tokens = useMemo(() => getToneColoredChars(text), [text]);

  if (!showToneColors && !showRubyPinyin) {
    return <span className={`font-hanzi ${className}`}>{text}</span>;
  }

  return (
    <span className={`font-hanzi inline-flex flex-wrap items-end ${className}`}>
      {tokens.map((tok, i) => {
        const toneCls = showToneColors && tok.isHanzi ? getToneClassName(tok.tone) : '';
        if (showRubyPinyin && tok.isHanzi && tok.pinyin) {
          return (
            <ruby key={`${i}-${tok.char}`} className={`mx-[0.03em] ${toneCls}`}>
              {tok.char}
              <rt className={rubyClassName}>{tok.pinyin}</rt>
            </ruby>
          );
        }
        return (
          <span key={`${i}-${tok.char}`} className={toneCls}>
            {tok.char}
          </span>
        );
      })}
    </span>
  );
}
