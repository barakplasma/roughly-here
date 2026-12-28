// Builds a share card (a 1200x630 PNG) from the result and a fixed view of the globe centred on it,
// then hands it to the system share sheet, or saves it and copies a caption if there is none.
import { SITE } from '../site';
import { MAX_SURFACE_KM } from '../geo';
import { inUnits, units } from '../units';
import { canvasFontStack, formatPlace, localizeCountry, t } from '../i18n';
import { formatLat, formatLon, roundKm } from '../ui/format';
import type { Estimate, GlobeSnapshotSource, ShareAction, ShareFeedback, ShareOptions, VpnVerdict } from '../types';

const W = 1200;
const H = 630;
const MONO = "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

/**
 * The distance in "within N of City". The likely area is a circle round the estimate, not
 * round the city, so the city's own distance from the estimate is added: the claim then holds
 * for the city that is named.
 */
export function reachKm(e: Estimate): number {
  return Math.min(MAX_SURFACE_KM, e.radiusKm + e.nearestCityKm);
}

/** A checked miss distance, rounded the way people say it. */
export function roundOff(distance: number): string {
  const km = inUnits(distance);
  return km < 10 ? km.toFixed(1) : (km < 100 ? Math.round(km) : Math.round(km / 10) * 10).toLocaleString('en-US');
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 4 && ctx.measureText(out + '…').width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out.trimEnd() + '…';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function isLocalhost(): boolean {
  return /^(localhost|127\.|\[::1\])/.test(location.hostname);
}

function shareOrigin(): string {
  // BASE_URL keeps the sub-path when hosted under one, e.g. GitHub Pages project sites
  if (!isLocalhost()) return (location.origin + import.meta.env.BASE_URL).replace(/\/+$/, '');
  return (import.meta.env.VITE_SITE_URL || '').replace(/\/+$/, '');
}

/** The domain stamp shown on the share card (never prints localhost:5173). */
function displayHost(): string {
  if (!isLocalhost()) return location.host + location.pathname.replace(/\/+$/, '');
  const configured = (import.meta.env.VITE_SITE_URL || 'roughlyhere.com')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  return configured || 'roughlyhere.com';
}

function pasteHint(): string {
  const s = t();
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  if (coarse) return s.shareMsgDraftTouch;
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const plat = nav.userAgentData?.platform || navigator.platform || navigator.userAgent;
  return /(Mac|iPhone|iPad|iPod)/i.test(plat) ? s.shareMsgDraftMac : s.shareMsgDraftWin;
}

export function shareCaption(e: Estimate, offKm?: number, opts?: ShareOptions): string {
  const s = t();
  const includeTruth = opts?.includeTruth !== false;
  if (includeTruth && offKm !== undefined) {
    return s.shareCaptionGps(roundOff(offKm), units());
  }
  const place = formatPlace(e.nearestCity.name, e.nearestCity.country);
  return s.shareCaptionPlace(roundKm(inUnits(reachKm(e))).toLocaleString('en-US'), units(), place);
}

/** The share image. The same call makes the preview and the image that is sent. */
export function drawCard(
  globe: GlobeSnapshotSource,
  e: Estimate,
  servers: number,
  offKm?: number,
  vpn?: VpnVerdict | null,
  opts?: ShareOptions,
): HTMLCanvasElement {
  const card = document.createElement('canvas');
  card.width = W;
  card.height = H;
  const ctx = card.getContext('2d');
  if (!ctx) return card;
  const font = canvasFontStack();
  ctx.fillStyle = '#111418';
  ctx.fillRect(0, 0, W, H);

  // always the same framing: straight above the estimate, pulled back when the likely area is large
  const includeTruth = opts?.includeTruth !== false;
  const dist = e.radiusKm > 1500 ? 3.3 : e.radiusKm > 600 ? 2.75 : 2.45;
  const view = globe.snapshot(e.center, dist, { includeTruth });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(view, 0, 0, H, H);

  // subtle coordinate stamp in the bottom-left corner of the globe square
  const coordText = `${formatLat(e.center.lat)}  ${formatLon(e.center.lon)}`;
  ctx.font = `500 13px ${MONO}`;
  const coordW = ctx.measureText(coordText).width + 20;
  drawRoundedRect(ctx, 18, H - 46, coordW, 28, 2);
  ctx.fillStyle = 'rgba(17, 20, 24, 0.8)';
  ctx.fill();
  ctx.strokeStyle = '#383e47';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#abb3bf';
  ctx.textBaseline = 'middle';
  ctx.fillText(coordText, 28, H - 32);

  // right text panel
  const x = H + 44;
  const maxW = W - x - 40;
  ctx.fillStyle = '#1c2127';
  ctx.fillRect(H, 0, W - H, H);
  ctx.fillStyle = '#404854';
  ctx.fillRect(H, 0, 1, H);
  ctx.textBaseline = 'alphabetic';

  // wordmark
  ctx.fillStyle = '#f6f7f9';
  ctx.font = `600 15px ${font}`;
  ctx.fillText('ROUGHLY HERE', x, 64);

  // kicker pill
  const s = t();
  const pillText = s.shareCardPill;
  ctx.font = `600 12px ${font}`;
  const pillW = ctx.measureText(pillText).width + 22;
  drawRoundedRect(ctx, x, 82, pillW, 28, 2);
  ctx.fillStyle = 'rgba(45, 114, 210, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(138, 187, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#8abbff';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, x + 11, 96);
  ctx.textBaseline = 'alphabetic';

  // hero estimate
  ctx.fillStyle = '#abb3bf';
  ctx.font = `400 22px ${font}`;
  ctx.fillText(fitText(ctx, s.shareCardLead, maxW), x, 186);

  ctx.fillStyle = '#f6f7f9';
  ctx.font = `600 88px ${font}`;
  const km = roundKm(inUnits(reachKm(e))).toLocaleString('en-US');
  ctx.fillText(km, x, 278);
  const kmWidth = ctx.measureText(km).width;
  ctx.fillStyle = '#abb3bf';
  ctx.font = `500 34px ${font}`;
  ctx.fillText(units(), x + kmWidth + 12, 278);

  ctx.fillStyle = '#f6f7f9';
  ctx.font = `600 36px ${font}`;
  ctx.fillText(fitText(ctx, s.shareCardOf(e.nearestCity.name), maxW), x, 330);
  const country = localizeCountry(e.nearestCity.country);
  if (country && country.trim().toLowerCase() !== e.nearestCity.name.trim().toLowerCase()) {
    ctx.fillStyle = '#abb3bf';
    ctx.font = `400 22px ${font}`;
    ctx.fillText(fitText(ctx, country, maxW), x, 364);
  }

  // highlight callout: verified GPS check or ruled-out VPN claim
  const showTruth = includeTruth && offKm !== undefined;
  const showVpn = !showTruth && Boolean(vpn?.ruledOut);
  const hasCallout = showTruth || showVpn;

  if (showTruth && offKm !== undefined) {
    drawRoundedRect(ctx, x, 392, maxW, 50, 2);
    ctx.fillStyle = 'rgba(114, 202, 155, 0.1)';
    ctx.fill();
    ctx.fillStyle = '#72ca9b';
    ctx.fillRect(x, 392, 3, 50);
    ctx.font = `600 18px ${font}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(fitText(ctx, s.shareCardGps(roundOff(offKm), units()), maxW - 26), x + 14, 417);
    ctx.textBaseline = 'alphabetic';
  } else if (showVpn && vpn) {
    drawRoundedRect(ctx, x, 392, maxW, 50, 2);
    ctx.fillStyle = 'rgba(250, 153, 156, 0.1)';
    ctx.fill();
    ctx.fillStyle = '#fa999c';
    ctx.fillRect(x, 392, 3, 50);
    ctx.font = `600 17px ${font}`;
    ctx.textBaseline = 'middle';
    const claimLine = s.shareCardVpn(
      vpn.claim.name,
      roundKm(inUnits(vpn.excessKm)).toLocaleString('en-US'),
      units(),
    );
    ctx.fillText(fitText(ctx, claimLine, maxW - 26), x + 14, 417);
    ctx.textBaseline = 'alphabetic';
  }

  // compact specs
  ctx.fillStyle = '#8f99a8';
  ctx.font = `400 17px ${font}`;
  const specs = [s.shareCardServers(servers)];
  if (e.overheadMs !== undefined) specs.push(s.shareCardOverhead(Math.round(e.overheadMs)));
  specs.forEach((line, i) => {
    ctx.fillText(fitText(ctx, line, maxW), x, (hasCallout ? 480 : 432) + i * 26);
  });

  // footer
  ctx.fillStyle = '#8abbff';
  ctx.font = `500 18px ${font}`;
  ctx.fillText(fitText(ctx, displayHost(), maxW), x, H - 62);
  ctx.fillStyle = '#8f99a8';
  ctx.font = `400 15px ${font}`;
  ctx.fillText(fitText(ctx, s.shareCardBuiltBy(SITE.author, SITE.x || undefined), maxW), x, H - 36);
  return card;
}

function save(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'roughly-here.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Returns a short status message (and whether it represents an error). */
export async function shareResult(
  globe: GlobeSnapshotSource,
  e: Estimate,
  servers: number,
  action: ShareAction,
  /** How far off the estimate was, if the visitor checked it against their device. */
  offKm?: number,
  vpn?: VpnVerdict | null,
  opts?: ShareOptions,
  previewCard?: HTMLCanvasElement | null,
): Promise<ShareFeedback> {
  const text = shareCaption(e, offKm, opts);
  const url = shareOrigin();
  const full = url ? `${text} ${url}` : text;

  const s = t();
  if (action === 'copy-text') {
    try {
      await navigator.clipboard.writeText(full);
      return { text: s.shareMsgCopiedCaption };
    } catch {
      return { text: s.shareMsgCopyCaptionErr, error: true };
    }
  }

  const card = previewCard ?? drawCard(globe, e, servers, offKm, vpn, opts);
  const pending = new Promise<Blob>((resolve, reject) =>
    card.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'),
  );
  pending.catch(() => {});

  if (action === 'save') {
    try {
      save(await pending);
      return { text: s.shareMsgSaved };
    } catch {
      return { text: s.shareMsgImgErr, error: true };
    }
  }

  if (action === 'native') {
    try {
      const file = new File([await pending], 'roughly-here.png', { type: 'image/png' });
      const withUrl = url ? { files: [file], text, url } : { files: [file], text };
      const payload = navigator.canShare?.(withUrl)
        ? withUrl
        : navigator.canShare?.({ files: [file], text })
          ? { files: [file], text }
          : { text, ...(url ? { url } : {}) };
      await navigator.share(payload);
      return { text: s.shareMsgShared };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return { text: s.shareMsgCancelled };
      return { text: s.shareMsgShareErr, error: true };
    }
  }

  // Copy, X and LinkedIn all put the image on the clipboard. A web page cannot attach an image
  // to a post on another site, so the draft opens with the caption and the image is pasted in.
  let copied = false;
  try {
    // handed the pending image so the write starts while the click still counts
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pending })]);
    copied = true;
  } catch {
    // clipboard images unsupported or blocked
  }
  if (action === 'copy') {
    return copied ? { text: s.shareMsgImgCopied } : { text: s.shareMsgImgCopyErr, error: true };
  }

  if (!copied) {
    try {
      save(await pending);
    } catch {
      return { text: s.shareMsgImgErr, error: true };
    }
  }
  const target =
    action === 'x'
      ? `https://x.com/intent/post?text=${encodeURIComponent(full)}${SITE.x ? `&via=${encodeURIComponent(SITE.x)}` : ''}`
      : `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(full)}`;
  const win = window.open(target, '_blank');
  if (win) {
    win.opener = null;
    return { text: copied ? pasteHint() : s.shareMsgDraftSaved };
  }
  return {
    text: copied ? s.shareMsgPopupCopied : s.shareMsgPopupSaved,
    error: true,
  };
}
