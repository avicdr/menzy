import {
  buildFontCssStack,
  normalizeThemeFont,
  pickContrastForeground,
} from '@/lib/theme/theme-presets';

export type TableTentFormat = 'TABLE_STAND' | 'A4_POSTER';
export type TableTentTemplateId =
  | 'BRAND'
  | 'EDITORIAL_CREAM'
  | 'MIDNIGHT_LUXE'
  | 'BOLD_ACCENT';

export interface TableTentConfig {
  format: TableTentFormat;
  template: TableTentTemplateId;
  accentColorOverride: string | null;
  headingFont: string | null;
  bodyFont: string | null;
  headline: string;
  subtitle: string;
  showLogo: boolean;
  showBanner: boolean;
  showSection: boolean;
  showSteps: boolean;
  showWifi: boolean;
  showNfc?: boolean;
  nfcPrompt?: string;
}

export interface TableTentBrandContext {
  restaurantName: string;
  tableName: string;
  tableSection?: string | null;
  qrDataUrl: string;
  menzyLogoDataUrl?: string | null;
  logoDataUrl?: string | null;
  coverDataUrl?: string | null;
  wifiSsid?: string | null;
  wifiPassword?: string | null;
  embeddedFontCss?: string | null;
  useInlineCssVars?: boolean;
  svgIdPrefix?: string;
  brandTheme?: {
    backgroundColor?: string | null;
    surfaceColor?: string | null;
    primaryTextColor?: string | null;
    secondaryTextColor?: string | null;
    accentColor?: string | null;
    headingFont?: string | null;
    bodyFont?: string | null;
  } | null;
}

export const TABLE_TENT_HEADLINE_PRESETS = [
  'Scan to View Menu & Order',
  'Hungry? Scan for Our Digital Menu',
  'Explore Dishes & Order From Your Table',
  'Browse Photos, Pairings & Order Instantly',
] as const;

export function getDefaultTableTentConfig(options?: {
  showLogo?: boolean;
  hasBanner?: boolean;
  hasWifi?: boolean;
  showNfc?: boolean;
}): TableTentConfig {
  return {
    format: 'TABLE_STAND',
    template: 'BRAND',
    accentColorOverride: null,
    headingFont: null,
    bodyFont: null,
    headline: 'Scan to View Menu & Order',
    subtitle: 'Explore dish photos, dietary tags & send your order straight to our kitchen.',
    showLogo: options?.showLogo !== false,
    showBanner: Boolean(options?.hasBanner),
    showSection: true,
    showSteps: true,
    showWifi: Boolean(options?.hasWifi),
    showNfc: options?.showNfc ?? true,
    nfcPrompt: 'Tap Your Phone Here to Open The Menu',
  };
}

const SERIF_FONT_SET = new Set(['Lora', 'Playfair Display', 'DM Serif Display']);

const FONT_VAR_PROP_MAP: Record<string, string> = {
  'Plus Jakarta Sans': '--font-next-plus-jakarta-sans',
  Inter: '--font-next-inter',
  'DM Sans': '--font-next-dm-sans',
  Lora: '--font-next-lora',
  'DM Serif Display': '--font-next-dm-serif-display',
  'Playfair Display': '--font-next-playfair-display',
  Manrope: '--font-next-manrope',
  Outfit: '--font-next-outfit',
};

const embeddedFontFaceCache = new Map<string, string>();

function buildExportFontStack(fontName: string): string {
  return SERIF_FONT_SET.has(fontName)
    ? `'${fontName}', Georgia, 'Times New Roman', serif`
    : `'${fontName}', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`;
}

export function resolveTentFonts(
  config: Pick<TableTentConfig, 'headingFont' | 'bodyFont'>,
  brandTheme?: TableTentBrandContext['brandTheme']
): { headingFont: string; bodyFont: string } {
  return {
    headingFont: normalizeThemeFont(
      config.headingFont || brandTheme?.headingFont,
      'Playfair Display'
    ),
    bodyFont: normalizeThemeFont(config.bodyFont || brandTheme?.bodyFont, 'Inter'),
  };
}

export interface ResolvedTentPalette {
  cardBg: string;
  surfaceBg: string;
  textColor: string;
  mutedColor: string;
  accentColor: string;
  accentFg: string;
  borderColor: string;
  qrFrameBg: string;
  headerBg: string | null;
  headerTextColor: string | null;
  isDark: boolean;
}

export function resolveTentPalette(
  template: TableTentTemplateId,
  brandTheme?: TableTentBrandContext['brandTheme'],
  accentOverride?: string | null
): ResolvedTentPalette {
  const brandAccent = accentOverride || brandTheme?.accentColor || '#B86D52';

  if (template === 'MIDNIGHT_LUXE') {
    const accent = accentOverride || '#D49A54';
    return {
      cardBg: '#14110F',
      surfaceBg: '#1E1916',
      textColor: '#FAF6F0',
      mutedColor: '#B5A89A',
      accentColor: accent,
      accentFg: pickContrastForeground(accent),
      borderColor: 'rgba(212, 154, 84, 0.36)',
      qrFrameBg: '#FFFFFF',
      headerBg: null,
      headerTextColor: null,
      isDark: true,
    };
  }

  if (template === 'EDITORIAL_CREAM') {
    const accent = accentOverride || '#B86D52';
    return {
      cardBg: '#FAF6EE',
      surfaceBg: '#FFFFFF',
      textColor: '#2B211A',
      mutedColor: '#756458',
      accentColor: accent,
      accentFg: pickContrastForeground(accent),
      borderColor: '#DFD3C3',
      qrFrameBg: '#FFFFFF',
      headerBg: null,
      headerTextColor: null,
      isDark: false,
    };
  }

  if (template === 'BOLD_ACCENT') {
    const accent = brandAccent;
    return {
      cardBg: '#FFFFFF',
      surfaceBg: '#FAF8F5',
      textColor: '#1E1916',
      mutedColor: '#6D6057',
      accentColor: accent,
      accentFg: pickContrastForeground(accent),
      borderColor: '#E5DDD3',
      qrFrameBg: '#FFFFFF',
      headerBg: accent,
      headerTextColor: pickContrastForeground(accent),
      isDark: false,
    };
  }

  // BRAND — auto-synced to restaurant's Theme Studio palette
  const cardBg = brandTheme?.backgroundColor || '#FAF7F2';
  const surfaceBg = brandTheme?.surfaceColor || '#FFFFFF';
  const textColor = brandTheme?.primaryTextColor || '#2B231D';
  const mutedColor = brandTheme?.secondaryTextColor || '#7C695C';
  const isDark = pickContrastForeground(cardBg) === '#FFFFFF';

  return {
    cardBg,
    surfaceBg,
    textColor,
    mutedColor,
    accentColor: brandAccent,
    accentFg: pickContrastForeground(brandAccent),
    borderColor: isDark ? 'rgba(255,255,255,0.18)' : 'rgba(43,35,29,0.16)',
    qrFrameBg: '#FFFFFF',
    headerBg: null,
    headerTextColor: null,
    isDark,
  };
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTextLines(text: string, maxCharsPerLine: number, maxLines: number): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
    } else if (lines.length < maxLines - 1) {
      if (current) lines.push(current);
      current = word;
    } else {
      // Final allowed line: keep fitting words cleanly before overflowing
      if (lines.length === maxLines - 1) {
        current = candidate.slice(0, maxCharsPerLine).trimEnd();
      }
      break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

export function getTentDimensions(format: TableTentFormat): {
  viewWidth: number;
  viewHeight: number;
  mmWidth: number;
  mmHeight: number;
  pngWidth: number;
  pngHeight: number;
  label: string;
  shortLabel: string;
} {
  if (format === 'A4_POSTER') {
    return {
      viewWidth: 840,
      viewHeight: 1188,
      mmWidth: 210,
      mmHeight: 297,
      pngWidth: 1654,
      pngHeight: 2339,
      label: 'A4 Poster (210 × 297 mm)',
      shortLabel: 'A4 Poster',
    };
  }
  return {
    viewWidth: 600,
    viewHeight: 850,
    mmWidth: 105,
    mmHeight: 148,
    pngWidth: 1200,
    pngHeight: 1700,
    label: 'Table Stand QR (A6 / 4×6")',
    shortLabel: 'Table Stand',
  };
}

/**
 * Build a self-contained print-ready SVG for either a Table Stand (A6 / 4x6") or A4 Poster.
 * Used both for vector SVG downloads, high-res PNG rasterization, and clean print sheets.
 */
export function buildTableTentSvg(
  config: TableTentConfig,
  ctx: TableTentBrandContext
): string {
  const dim = getTentDimensions(config.format);
  const W = dim.viewWidth;
  const H = dim.viewHeight;
  const isA4 = config.format === 'A4_POSTER';
  const scale = isA4 ? 1.4 : 1;

  const palette = resolveTentPalette(
    config.template,
    ctx.brandTheme,
    config.accentColorOverride
  );

  const resolvedFonts = resolveTentFonts(config, ctx.brandTheme);
  const headingFont = ctx.useInlineCssVars
    ? buildFontCssStack(resolvedFonts.headingFont, 'Playfair Display')
    : buildExportFontStack(resolvedFonts.headingFont);
  const bodyFont = ctx.useInlineCssVars
    ? buildFontCssStack(resolvedFonts.bodyFont, 'Inter')
    : buildExportFontStack(resolvedFonts.bodyFont);

  const rawPrefix = (ctx.svgIdPrefix || ctx.tableName || 'tent')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'tent';
  const cardClipId = `${rawPrefix}-cardClip`;
  const logoClipId = `${rawPrefix}-logoClip`;

  // Uniform outer margin across all 4 edges (top, right, bottom, left) with sharp 90° page corners
  const margin = Math.round(24 * scale);
  const frameWidth = W - margin * 2;
  const frameHeight = H - margin * 2;
  const hasBanner = Boolean(config.showBanner && ctx.coverDataUrl);
  const hasBoldHeader = Boolean(palette.headerBg) && !hasBanner;
  const hasNfc = Boolean(config.showNfc);
  const sectionGap = Math.round(14 * scale);

  const headerBandHeight = hasBanner
    ? Math.round((hasNfc && !isA4 ? 114 : 134) * scale)
    : hasBoldHeader
    ? Math.round((hasNfc && !isA4 ? 124 : 142) * scale)
    : 0;

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${dim.mmWidth}mm" height="${dim.mmHeight}mm" viewBox="0 0 ${W} ${H}">`
  );

  // Defs for embedded custom fonts + sharp page clip & rounded logo badge clip
  const logoSize = Math.round((hasNfc && !isA4 ? 44 : 50) * scale);
  const logoY = hasBanner
    ? margin + headerBandHeight - Math.round(logoSize / 2)
    : hasBoldHeader
    ? margin + Math.round(18 * scale)
    : margin + Math.round(20 * scale);

  const fontStyleBlock = ctx.embeddedFontCss
    ? `<style type="text/css"><![CDATA[${ctx.embeddedFontCss}]]></style>`
    : '';

  parts.push(`<defs>
    ${fontStyleBlock}
    <clipPath id="${cardClipId}"><rect x="0" y="0" width="${W}" height="${H}" /></clipPath>
    <clipPath id="${logoClipId}"><rect x="${W / 2 - logoSize / 2}" y="${logoY}" width="${logoSize}" height="${logoSize}" rx="${Math.round(12 * scale)}" /></clipPath>
  </defs>`);

  // Card Base (sharp 90° page corners)
  parts.push(`<g clip-path="url(#${cardClipId})">`);
  parts.push(`<rect x="0" y="0" width="${W}" height="${H}" fill="${escapeXml(palette.cardBg)}" />`);

  // Optional Cover Banner / Bold Header Band positioned inside the uniform outer margin
  if (hasBanner && ctx.coverDataUrl) {
    parts.push(
      `<image href="${escapeXml(ctx.coverDataUrl)}" x="${margin}" y="${margin}" width="${frameWidth}" height="${headerBandHeight}" preserveAspectRatio="xMidYMid slice" />`
    );
    parts.push(
      `<rect x="${margin}" y="${margin}" width="${frameWidth}" height="${headerBandHeight}" fill="rgba(18, 14, 11, 0.30)" />`
    );
  } else if (hasBoldHeader && palette.headerBg) {
    parts.push(
      `<rect x="${margin}" y="${margin}" width="${frameWidth}" height="${headerBandHeight}" fill="${escapeXml(palette.headerBg)}" />`
    );
  }

  // Uniform sharp-cornered page border on all 4 sides
  parts.push(
    `<rect x="${margin}" y="${margin}" width="${frameWidth}" height="${frameHeight}" fill="none" stroke="${escapeXml(palette.borderColor)}" stroke-width="${Math.round(1.4 * scale)}" />`
  );
  if (!hasBanner && !hasBoldHeader) {
    const innerInset = margin + Math.round(10 * scale);
    parts.push(
      `<rect x="${innerInset}" y="${innerInset}" width="${W - innerInset * 2}" height="${H - innerInset * 2}" fill="none" stroke="${escapeXml(palette.borderColor)}" stroke-width="${Math.round(0.8 * scale)}" stroke-opacity="0.6" />`
    );
  }

  // Track visual top Y carefully so gaps are symmetrical and predictable
  let topY = margin + Math.round(20 * scale);

  // Logo / Monogram
  if (config.showLogo) {
    const lx = W / 2 - logoSize / 2;
    const badgeFill = hasBoldHeader ? 'rgba(255,255,255,0.18)' : palette.accentColor;
    const badgeStroke = hasBanner ? palette.cardBg : 'none';
    parts.push(
      `<rect x="${lx}" y="${logoY}" width="${logoSize}" height="${logoSize}" rx="${Math.round(12 * scale)}" fill="${escapeXml(badgeFill)}" stroke="${escapeXml(badgeStroke)}" stroke-width="${hasBanner ? Math.round(3.5 * scale) : 0}" />`
    );
    if (ctx.logoDataUrl) {
      parts.push(
        `<image href="${escapeXml(ctx.logoDataUrl)}" x="${lx}" y="${logoY}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${logoClipId})" />`
      );
    } else {
      const initial = (ctx.restaurantName || 'M').trim().charAt(0).toUpperCase() || 'M';
      const initialColor = hasBoldHeader ? palette.headerTextColor || '#FFFFFF' : palette.accentFg;
      parts.push(
        `<text x="${W / 2}" y="${logoY + logoSize * 0.67}" text-anchor="middle" fill="${escapeXml(initialColor)}" font-family="${escapeXml(headingFont)}" font-size="${Math.round(22 * scale)}" font-weight="700">${escapeXml(initial)}</text>`
      );
    }
    if (!hasBanner && !hasBoldHeader) {
      topY = logoY + logoSize + Math.round(16 * scale);
    } else if (hasBanner) {
      topY = logoY + logoSize + Math.round(16 * scale);
    }
  } else if (hasBanner) {
    topY = margin + headerBandHeight + Math.round(20 * scale);
  }

  // Restaurant Name
  const nameFontSize = Math.round((ctx.restaurantName.length > 22 ? 19 : 23) * scale);
  const nameCap = Math.round(nameFontSize * 0.74);
  if (hasBoldHeader && palette.headerTextColor) {
    const nameY = config.showLogo
      ? logoY + logoSize + Math.round(28 * scale)
      : margin + Math.round(64 * scale);
    parts.push(
      `<text x="${W / 2}" y="${nameY}" text-anchor="middle" fill="${escapeXml(palette.headerTextColor)}" font-family="${escapeXml(headingFont)}" font-size="${nameFontSize}" font-weight="700" letter-spacing="-0.02em">${escapeXml(ctx.restaurantName)}</text>`
    );
    if (config.showSection && ctx.tableSection) {
      parts.push(
        `<text x="${W / 2}" y="${nameY + Math.round(22 * scale)}" text-anchor="middle" fill="${escapeXml(palette.headerTextColor)}" fill-opacity="0.82" font-family="${escapeXml(bodyFont)}" font-size="${Math.round(10.5 * scale)}" font-weight="600" letter-spacing="0.16em">${escapeXml(ctx.tableSection.toUpperCase())}</text>`
      );
    }
    topY = margin + headerBandHeight + Math.round(18 * scale);
  } else {
    const nameBaseline = topY + nameCap;
    parts.push(
      `<text x="${W / 2}" y="${nameBaseline}" text-anchor="middle" fill="${escapeXml(palette.textColor)}" font-family="${escapeXml(headingFont)}" font-size="${nameFontSize}" font-weight="700" letter-spacing="-0.02em">${escapeXml(ctx.restaurantName)}</text>`
    );
    topY = nameBaseline + Math.round(14 * scale);
  }

  // Table Badge Pill (Table 01 • Section)
  const tableLabel =
    config.showSection && ctx.tableSection && !hasBoldHeader
      ? `${ctx.tableName}  •  ${ctx.tableSection}`
      : ctx.tableName;
  const pillFontSize = Math.round(14.5 * scale);
  const pillWidth = Math.min(
    frameWidth - Math.round(48 * scale),
    Math.max(Math.round(150 * scale), Math.round(tableLabel.length * 10 * scale + 48 * scale))
  );
  const pillHeight = Math.round(32 * scale);
  const pillY = topY;

  parts.push(
    `<rect x="${W / 2 - pillWidth / 2}" y="${pillY}" width="${pillWidth}" height="${pillHeight}" rx="${Math.round(pillHeight / 2)}" fill="${escapeXml(palette.accentColor)}" />`
  );
  parts.push(
    `<text x="${W / 2}" y="${pillY + Math.round(pillHeight * 0.66)}" text-anchor="middle" fill="${escapeXml(palette.accentFg)}" font-family="${escapeXml(bodyFont)}" font-size="${pillFontSize}" font-weight="700" letter-spacing="0.02em">${escapeXml(tableLabel)}</text>`
  );
  topY = pillY + pillHeight + Math.round(16 * scale);

  // Headline & Subtitle (visual bounds tracking)
  const headlineLines = wrapTextLines(config.headline || 'Scan to View Menu & Order', isA4 ? 34 : 30, 2);
  const headlineSize = Math.round(19 * scale);
  const headlineCap = Math.round(headlineSize * 0.74);
  const headlineStep = Math.round(23 * scale);
  for (let i = 0; i < headlineLines.length; i++) {
    const baseline = topY + headlineCap + i * headlineStep;
    parts.push(
      `<text x="${W / 2}" y="${baseline}" text-anchor="middle" fill="${escapeXml(palette.textColor)}" font-family="${escapeXml(headingFont)}" font-size="${headlineSize}" font-weight="700">${escapeXml(headlineLines[i])}</text>`
    );
  }
  topY += headlineCap + Math.max(0, headlineLines.length - 1) * headlineStep + Math.round(4 * scale);

  const subtitleLines = wrapTextLines(config.subtitle || '', isA4 ? 58 : 52, 2);
  const subtitleSize = Math.round(11.5 * scale);
  const subtitleCap = Math.round(subtitleSize * 0.74);
  const subtitleStep = Math.round(15.5 * scale);
  if (subtitleLines.length > 0) {
    topY += Math.round(8 * scale);
    for (let i = 0; i < subtitleLines.length; i++) {
      const baseline = topY + subtitleCap + i * subtitleStep;
      parts.push(
        `<text x="${W / 2}" y="${baseline}" text-anchor="middle" fill="${escapeXml(palette.mutedColor)}" font-family="${escapeXml(bodyFont)}" font-size="${subtitleSize}" font-weight="500">${escapeXml(subtitleLines[i])}</text>`
      );
    }
    topY += subtitleCap + (subtitleLines.length - 1) * subtitleStep + Math.round(3 * scale);
  }

  // Build bottom stack from the uniform bottom border upward so top and bottom inner padding match identically
  const bottomPad = Math.round(20 * scale);
  let bottomCursor = H - margin - bottomPad;

  // 1. Mandatory Menzy Logo + Wordmark Footer Lockup
  const menzyIconSize = Math.round(18 * scale);
  const footerCenterY = bottomCursor - Math.round(menzyIconSize / 2);
  const footerLockupParts: string[] = [];
  {
    const lockupGap = Math.round(8 * scale);
    const labelText = 'POWERED BY MENZY';
    const approxTextW = Math.round(labelText.length * 6.5 * scale);
    const totalLockupW = menzyIconSize + lockupGap + approxTextW;
    const lockupStartX = Math.round(W / 2 - totalLockupW / 2);

    if (ctx.menzyLogoDataUrl) {
      footerLockupParts.push(
        `<image href="${escapeXml(ctx.menzyLogoDataUrl)}" x="${lockupStartX}" y="${Math.round(footerCenterY - menzyIconSize / 2)}" width="${menzyIconSize}" height="${menzyIconSize}" preserveAspectRatio="xMidYMid meet" />`
      );
    } else {
      footerLockupParts.push(
        `<rect x="${lockupStartX}" y="${Math.round(footerCenterY - menzyIconSize / 2)}" width="${menzyIconSize}" height="${menzyIconSize}" rx="${Math.round(5 * scale)}" fill="#B86D52" />`
      );
      footerLockupParts.push(
        `<text x="${lockupStartX + Math.round(menzyIconSize / 2)}" y="${footerCenterY + Math.round(4 * scale)}" text-anchor="middle" fill="#FFFFFF" font-family="${escapeXml(headingFont)}" font-size="${Math.round(10 * scale)}" font-weight="700">M</text>`
      );
    }
    footerLockupParts.push(
      `<text x="${lockupStartX + menzyIconSize + lockupGap}" y="${footerCenterY + Math.round(3.5 * scale)}" text-anchor="start" fill="${escapeXml(palette.mutedColor)}" fill-opacity="0.88" font-family="${escapeXml(bodyFont)}" font-size="${Math.round(9.5 * scale)}" font-weight="700" letter-spacing="0.18em">${labelText}</text>`
    );
  }
  bottomCursor -= menzyIconSize + sectionGap;

  // 2. Optional Free Wi-Fi Pill
  const wifiParts: string[] = [];
  if (config.showWifi && ctx.wifiSsid) {
    const wifiText = ctx.wifiPassword
      ? `Free Wi-Fi: ${ctx.wifiSsid}  •  Pass: ${ctx.wifiPassword}`
      : `Free Wi-Fi: ${ctx.wifiSsid}`;
    const wifiW = Math.min(
      frameWidth - Math.round(48 * scale),
      Math.max(Math.round(200 * scale), Math.round(wifiText.length * 6.4 * scale + 32 * scale))
    );
    const wifiH = Math.round(24 * scale);
    const wifiTopY = bottomCursor - wifiH;
    wifiParts.push(
      `<rect x="${W / 2 - wifiW / 2}" y="${wifiTopY}" width="${wifiW}" height="${wifiH}" rx="${Math.round(wifiH / 2)}" fill="${escapeXml(palette.surfaceBg)}" stroke="${escapeXml(palette.borderColor)}" stroke-width="${Math.round(1 * scale)}" />`
    );
    wifiParts.push(
      `<text x="${W / 2}" y="${wifiTopY + Math.round(wifiH * 0.67)}" text-anchor="middle" fill="${escapeXml(palette.mutedColor)}" font-family="${escapeXml(bodyFont)}" font-size="${Math.round(10 * scale)}" font-weight="600">${escapeXml(wifiText)}</text>`
    );
    bottomCursor = wifiTopY - sectionGap;
  }

  // 3. Optional NFC Sticker Target Button (strictly 2.5 cm / 25 mm physical diameter)
  const nfcParts: string[] = [];
  if (hasNfc) {
    const nfcDiameterUnits = (25 / dim.mmWidth) * W;
    const nfcRadius = Number((nfcDiameterUnits / 2).toFixed(2));
    const iconScale = nfcRadius / 50; // Keeps internal waves/typography proportional at exact 25mm on both Stand and A4
    const nfcPromptText = config.nfcPrompt?.trim() || 'Tap Your Phone Here to Open The Menu';
    const promptSize = Math.round(11 * scale);
    const promptCap = Math.round(promptSize * 0.75);

    const promptBaseline = bottomCursor;
    const circleBottom = promptBaseline - promptCap - Math.round(8 * scale);
    const nfcCenterY = Number((circleBottom - nfcRadius).toFixed(2));
    const nfcTop = nfcCenterY - nfcRadius;

    nfcParts.push(`<!-- NFC Tap Button (25mm / 2.5cm diameter) -->`);
    nfcParts.push(`<g id="${rawPrefix}-nfc-spot" data-nfc-diameter-mm="25">`);
    // Outer 2.5 cm dashed placement ring
    nfcParts.push(
      `<circle cx="${W / 2}" cy="${nfcCenterY}" r="${nfcRadius}" fill="${palette.isDark ? 'rgba(255,255,255,0.06)' : palette.surfaceBg}" stroke="${escapeXml(palette.accentColor)}" stroke-width="${Number((1.8 * iconScale).toFixed(2))}" stroke-dasharray="${Number((5 * iconScale).toFixed(1))} ${Number((3.5 * iconScale).toFixed(1))}" />`
    );
    // Inner guide ring
    nfcParts.push(
      `<circle cx="${W / 2}" cy="${nfcCenterY}" r="${Number((nfcRadius * 0.84).toFixed(2))}" fill="none" stroke="${escapeXml(palette.accentColor)}" stroke-width="${Number((0.9 * iconScale).toFixed(2))}" stroke-opacity="0.32" />`
    );

    // Subtle inward quadrant ticks right on the 2.5 cm perimeter (no protrusion outside circle bounds)
    const nfcCx = W / 2;
    const tickIn = Number((4.5 * iconScale).toFixed(2));
    nfcParts.push(
      `<path d="M ${nfcCx} ${nfcCenterY - nfcRadius} V ${nfcCenterY - nfcRadius + tickIn} M ${nfcCx} ${nfcCenterY + nfcRadius} V ${nfcCenterY + nfcRadius - tickIn} M ${nfcCx - nfcRadius} ${nfcCenterY} H ${nfcCx - nfcRadius + tickIn} M ${nfcCx + nfcRadius} ${nfcCenterY} H ${nfcCx + nfcRadius - tickIn}" fill="none" stroke="${escapeXml(palette.accentColor)}" stroke-width="${Number((1.2 * iconScale).toFixed(2))}" stroke-opacity="0.6" />`
    );

    // Contactless wave icon centered inside upper half + crisp NFC label
    const waveCenterY = nfcCenterY - 7 * iconScale;
    for (const arc of [
      { dx: -8, ry: 5.5, r: 7 },
      { dx: -2, ry: 11, r: 14 },
      { dx: 4, ry: 16.5, r: 21 },
    ]) {
      const ax = Number((nfcCx + arc.dx * iconScale).toFixed(2));
      const ary = Number((arc.ry * iconScale).toFixed(2));
      const ar = Number((arc.r * iconScale).toFixed(2));
      nfcParts.push(
        `<path d="M ${ax} ${Number((waveCenterY - ary).toFixed(2))} A ${ar} ${ar} 0 0 1 ${ax} ${Number((waveCenterY + ary).toFixed(2))}" fill="none" stroke="${escapeXml(palette.accentColor)}" stroke-width="${Number((2.2 * iconScale).toFixed(2))}" stroke-linecap="round" />`
      );
    }
    nfcParts.push(
      `<text x="${nfcCx}" y="${Number((nfcCenterY + 24 * iconScale).toFixed(2))}" text-anchor="middle" fill="${escapeXml(palette.accentColor)}" font-family="${escapeXml(bodyFont)}" font-size="${Number((9.5 * iconScale).toFixed(1))}" font-weight="700" letter-spacing="0.18em">NFC</text>`
    );

    // Instruction prompt positioned directly beneath the 2.5 cm circle
    nfcParts.push(
      `<text x="${W / 2}" y="${promptBaseline}" text-anchor="middle" fill="${escapeXml(palette.textColor)}" font-family="${escapeXml(bodyFont)}" font-size="${promptSize}" font-weight="700" letter-spacing="0.01em">${escapeXml(nfcPromptText)}</text>`
    );
    nfcParts.push(`</g>`);

    bottomCursor = Math.floor(nfcTop) - sectionGap;
  }

  // 4. Optional 3-Step Cue
  const stepParts: string[] = [];
  if (config.showSteps) {
    const stepSize = Math.round(11 * scale);
    const stepCap = Math.round(stepSize * 0.75);
    const steps = hasNfc
      ? ['01  Scan or Tap', '02  Explore Menu', '03  Order at Table']
      : ['01  Scan QR', '02  Explore Menu', '03  Order at Table'];
    const stepText = steps.join('    •    ');
    stepParts.push(
      `<text x="${W / 2}" y="${bottomCursor}" text-anchor="middle" fill="${escapeXml(palette.textColor)}" fill-opacity="0.82" font-family="${escapeXml(bodyFont)}" font-size="${stepSize}" font-weight="600" letter-spacing="0.03em">${escapeXml(stepText)}</text>`
    );
    bottomCursor -= stepCap + sectionGap;
  }

  // Center QR Box cleanly in [qrAreaTop, qrAreaBottom] so top & bottom gaps match identically
  const brLen = Math.round(20 * scale);
  const brOff = Math.round(7 * scale);
  const brStroke = Math.round(2.8 * scale);
  const qrAreaTop = topY + sectionGap;
  const qrAreaBottom = bottomCursor;
  const availableForQrOuter = Math.max(Math.round(140 * scale), qrAreaBottom - qrAreaTop);
  const maxQrBoxSize = Math.round((isA4 ? 380 : 256) * scale);
  const qrBoxSize = Math.max(
    Math.round(140 * scale),
    Math.min(maxQrBoxSize, availableForQrOuter - brOff * 2)
  );
  const qrBoxX = W / 2 - qrBoxSize / 2;
  const qrBoxY = Math.round(qrAreaTop + (availableForQrOuter - qrBoxSize) / 2);
  const qrInnerPad = Math.round(14 * scale);

  // Crisp QR Card + Subtle Viewfinder Corner Brackets
  parts.push(
    `<rect x="${qrBoxX}" y="${qrBoxY}" width="${qrBoxSize}" height="${qrBoxSize}" rx="${Math.round(18 * scale)}" fill="${escapeXml(palette.qrFrameBg)}" stroke="${escapeXml(palette.borderColor)}" stroke-width="${Math.round(1.5 * scale)}" />`
  );

  // 4 Viewfinder Accent Corners
  const x1 = qrBoxX - brOff;
  const y1 = qrBoxY - brOff;
  const x2 = qrBoxX + qrBoxSize + brOff;
  const y2 = qrBoxY + qrBoxSize + brOff;
  parts.push(
    `<path d="M ${x1} ${y1 + brLen} L ${x1} ${y1} L ${x1 + brLen} ${y1} M ${x2 - brLen} ${y1} L ${x2} ${y1} L ${x2} ${y1 + brLen} M ${x1} ${y2 - brLen} L ${x1} ${y2} L ${x1 + brLen} ${y2} M ${x2 - brLen} ${y2} L ${x2} ${y2} L ${x2} ${y2 - brLen}" fill="none" stroke="${escapeXml(palette.accentColor)}" stroke-width="${brStroke}" stroke-linecap="round" stroke-linejoin="round" />`
  );

  if (ctx.qrDataUrl) {
    const qrDrawSize = qrBoxSize - qrInnerPad * 2;
    const qrDrawX = qrBoxX + qrInnerPad;
    const qrDrawY = qrBoxY + qrInnerPad;
    parts.push(
      `<image href="${escapeXml(ctx.qrDataUrl)}" x="${qrDrawX}" y="${qrDrawY}" width="${qrDrawSize}" height="${qrDrawSize}" />`
    );

    // Centered Menzy Logo Emblem inside QR (safe <= 18% width with Error Correction Level H)
    const centerBadgeSize = Math.round(qrDrawSize * 0.19);
    const centerLogoSize = Math.round(centerBadgeSize * 0.78);
    const badgeX = Math.round(W / 2 - centerBadgeSize / 2);
    const badgeY = Math.round(qrDrawY + qrDrawSize / 2 - centerBadgeSize / 2);
    const logoImgX = Math.round(W / 2 - centerLogoSize / 2);
    const logoImgY = Math.round(qrDrawY + qrDrawSize / 2 - centerLogoSize / 2);

    parts.push(
      `<rect x="${badgeX}" y="${badgeY}" width="${centerBadgeSize}" height="${centerBadgeSize}" rx="${Math.round(centerBadgeSize * 0.24)}" fill="#FFFFFF" stroke="${escapeXml(palette.borderColor)}" stroke-width="${Math.round(1 * scale)}" />`
    );
    if (ctx.menzyLogoDataUrl) {
      parts.push(
        `<image href="${escapeXml(ctx.menzyLogoDataUrl)}" x="${logoImgX}" y="${logoImgY}" width="${centerLogoSize}" height="${centerLogoSize}" preserveAspectRatio="xMidYMid meet" />`
      );
    } else {
      parts.push(
        `<text x="${W / 2}" y="${badgeY + Math.round(centerBadgeSize * 0.68)}" text-anchor="middle" fill="#B86D52" font-family="${escapeXml(headingFont)}" font-size="${Math.round(centerBadgeSize * 0.56)}" font-weight="700">M</text>`
      );
    }
  }

  parts.push(...stepParts, ...nfcParts, ...wifiParts, ...footerLockupParts);
  parts.push(`</g></svg>`);
  return parts.join('');
}

/**
 * Fetch an image URL and convert it to an inline data URL so SVG downloads and PNG canvas
 * exports remain 100% self-contained without CORS/tainted-canvas issues.
 */
export async function fetchImageAsDataUrl(url?: string | null): Promise<string | null> {
  if (!url) return null;
  if (url.startsWith('data:')) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function findFontUrlInStyleSheets(
  primaryFamily: string,
  canonicalName: string
): string | null {
  if (typeof document === 'undefined' || !document.styleSheets) return null;
  const targets = new Set(
    [primaryFamily, canonicalName]
      .map((s) => s.replace(/^['"]|['"]$/g, '').trim().toLowerCase())
      .filter(Boolean)
  );

  for (let i = 0; i < document.styleSheets.length; i++) {
    const sheet = document.styleSheets[i];
    let rules: CSSRuleList | undefined;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    if (!rules) continue;
    for (let j = 0; j < rules.length; j++) {
      const rule = rules[j];
      if (rule.type === CSSRule.FONT_FACE_RULE) {
        const ffRule = rule as CSSFontFaceRule;
        const family = ffRule.style
          .getPropertyValue('font-family')
          .replace(/^['"]|['"]$/g, '')
          .trim()
          .toLowerCase();
        if (targets.has(family)) {
          const src = ffRule.style.getPropertyValue('src');
          const match = src.match(/url\(\s*['"]?([^'")]+)['"]?\s*\)/i);
          if (match?.[1]) {
            try {
              return new URL(match[1], sheet.href || window.location.href).href;
            } catch {
              return match[1];
            }
          }
        }
      }
    }
  }
  return null;
}

/**
 * Resolve self-hosted Next.js localFont woff2 files into base64 @font-face CSS rules
 * so standalone SVG downloads, PNG rasterization, and print windows render custom fonts faithfully.
 */
export async function buildEmbeddedFontCssForTent(fontNames: string[]): Promise<string> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return '';

  const uniqueNames = Array.from(
    new Set(
      fontNames
        .map((name) => normalizeThemeFont(name, ''))
        .filter((name): name is string => Boolean(name))
    )
  );

  const rules = await Promise.all(
    uniqueNames.map(async (canonicalName) => {
      const cached = embeddedFontFaceCache.get(canonicalName);
      if (cached !== undefined) return cached;

      const cssVarProp = FONT_VAR_PROP_MAP[canonicalName];
      const computedVar = cssVarProp
        ? getComputedStyle(document.documentElement).getPropertyValue(cssVarProp).trim()
        : '';
      const primaryFamily = computedVar
        ? computedVar.split(',')[0].trim().replace(/^['"]|['"]$/g, '')
        : '';

      const fontUrl = findFontUrlInStyleSheets(primaryFamily, canonicalName);
      if (!fontUrl) return '';

      const dataUri = await fetchImageAsDataUrl(fontUrl);
      if (!dataUri) return '';

      const safeName = canonicalName.replace(/'/g, "\\'");
      const cssRule = `@font-face{font-family:'${safeName}';src:url('${dataUri}') format('woff2');font-weight:400 700;font-style:normal;font-display:swap;}`;
      embeddedFontFaceCache.set(canonicalName, cssRule);
      return cssRule;
    })
  );

  return rules.filter(Boolean).join('');
}

export function triggerSvgDownload(svgMarkup: string, filename: string) {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.svg') ? filename : `${filename}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function triggerPngDownload(
  svgMarkup: string,
  format: TableTentFormat,
  filename: string
): Promise<void> {
  const dim = getTentDimensions(format);
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not rasterize table tent preview.'));
      el.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = dim.pngWidth;
    canvas.height = dim.pngHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported in this browser.');
    ctx.drawImage(img, 0, 0, dim.pngWidth, dim.pngHeight);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png', 1.0)
    );
    if (!pngBlob) throw new Error('Could not generate PNG image.');

    const pngUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(pngUrl), 1000);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

/**
 * Open a clean, properly paginated print window:
 * - A4_POSTER: 1 full-page A4 poster per table
 * - TABLE_STAND: 4 crisp A6 (105x148mm) table stands per A4 sheet (2x2 grid) ready to cut & insert
 */
export function openPrintSheetForTents(
  svgs: string[],
  format: TableTentFormat,
  documentTitle: string
) {
  const printWin = window.open('', '_blank', 'width=960,height=780');
  if (!printWin) {
    window.print();
    return;
  }

  const isA4 = format === 'A4_POSTER';
  const pagesHtml = isA4
    ? svgs
        .map(
          (svg) =>
            `<div class="a4-page">${svg}</div>`
        )
        .join('')
    : (() => {
        const sheets: string[] = [];
        for (let i = 0; i < svgs.length; i += 4) {
          const chunk = svgs.slice(i, i + 4);
          sheets.push(
            `<div class="stand-sheet">${chunk
              .map((svg) => `<div class="stand-cell">${svg}</div>`)
              .join('')}</div>`
          );
        }
        return sheets.join('');
      })();

  printWin.document.open();
  printWin.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeXml(documentTitle)}</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { margin: 0; padding: 0; background: #f3f1ed; font-family: system-ui, sans-serif; }
    .a4-page {
      width: 210mm;
      height: 297mm;
      margin: 0 auto 12px;
      background: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      page-break-after: always;
      break-after: page;
    }
    .a4-page svg { width: 210mm; height: 297mm; display: block; }
    .stand-sheet {
      width: 210mm;
      height: 297mm;
      margin: 0 auto 12px;
      padding: 0;
      background: #fff;
      display: grid;
      grid-template-columns: 105mm 105mm;
      grid-template-rows: 148mm 148mm;
      align-content: center;
      justify-content: center;
      page-break-after: always;
      break-after: page;
    }
    .stand-cell {
      width: 105mm;
      height: 148mm;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 0.25mm dashed rgba(0, 0, 0, 0.18);
      padding: 0;
    }
    .stand-cell svg { width: 105mm; height: 148mm; display: block; }
    @media print {
      html, body { background: #fff; }
      .a4-page, .stand-sheet { margin: 0; }
      .a4-page:last-child, .stand-sheet:last-child { page-break-after: auto; break-after: auto; }
    }
  </style>
</head>
<body>
  ${pagesHtml}
  <script>
    window.onload = function() {
      var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      ready.then(function() {
        setTimeout(function() { window.print(); }, 250);
      });
    };
  </script>
</body>
</html>`);
  printWin.document.close();
}
