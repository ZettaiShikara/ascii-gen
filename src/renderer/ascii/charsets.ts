import type { CharsetId } from '../state/types';

export const CHARSETS: Record<Exclude<CharsetId, 'custom'>, string> = {
  standard: ' .:-=+*#%@',
  detailed:
    " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: ' ░▒▓█',
  braille: ' ⠁⠃⠇⠏⠟⠿⡿⣿',
  binary: ' 01',
  hex: ' .0123456789ABCDEF',
  katakana:
    ' ･ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ',
  shades: ' .░▒▓█',
  dots: ' ·∙•◦○●',
  dotdense: ' •◦·.•○●',
  numbers: ' 0123456789',
  roman: ' .:-=+*#%@IVXLCDM',
  brackets: ' []{}()<>/\\|',
  symbols: ' .,;:!?*+-=#%@&$',
  box: ' ─│┌┐└┘├┤┬┴┼█',
  lines: ' ─/\\|_-~=',
  arrows: ' ←↑→↓↖↗↘↙→',
  circles: ' ○◔◑◕●◌◎◍◉◐',
  asciiart: " .'`,:;!i~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  matrix: ' ･ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789',
};

export const EDGE_CHARS = ['/', '\\', '|', '-', '_'] as const;

export const CHARSET_IDS: ReadonlyArray<CharsetId> = [
  'standard',
  'detailed',
  'blocks',
  'braille',
  'binary',
  'hex',
  'katakana',
  'shades',
  'dots',
  'dotdense',
  'numbers',
  'roman',
  'brackets',
  'symbols',
  'box',
  'lines',
  'arrows',
  'circles',
  'asciiart',
  'matrix',
  'custom',
];

export function resolveCharset(id: CharsetId, customCharset: string): string {
  if (id === 'custom') {
    const cleaned = customCharset.length > 0 ? customCharset : ' .';
    // Count Unicode code points, not UTF-16 code units, so astral glyphs (emoji) work.
    return Array.from(cleaned).length === 1 ? ` ${cleaned}` : cleaned;
  }
  // Unknown ids (e.g. corrupted persisted state) fall back to the standard ramp.
  return CHARSETS[id] ?? CHARSETS.standard;
}
