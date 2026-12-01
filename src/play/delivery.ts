/**
 * Delivery (GLOSSARY: Delivery): the one serve step of the play route. KaijuFlow serves the video itself, through its
 * buffer: inline (Ultimate Fallback off) or by a 302 to the `/v` video route (Ultimate Fallback on). There is no other
 * way (#334: pipe and direct are deleted).
 */

import type { Request, Response as ExpressResponse } from 'express';
import { formatBytes } from '../parsers/metadataParsers.js';
import { resolveBaseUrl } from '../utils/urlHelpers.js';
import { getDeliveryLog, isUltimateFallbackActive } from './utils.js';

/** The play route's inline proxy (`proxyVideoStream` in routes/play.ts): serves videoPath on this response. */
export type InlineProxy = (req: Request, res: ExpressResponse, videoPath: string) => Promise<void>;

/**
 * Serve a prepared video on this request. The log line goes out once per video, so the player's range probes and
 * seeks do not repeat it.
 */
export async function serveVideo(
  req: Request,
  res: ExpressResponse,
  video: { videoPath: string; videoSize?: number },
  inlineProxy?: InlineProxy,
): Promise<void> {
  const lastDeliveryLog = getDeliveryLog();
  const log = !lastDeliveryLog.has(video.videoPath);
  if (log) lastDeliveryLog.set(video.videoPath, { at: Date.now() });
  const size = video.videoSize ? ` (${formatBytes(video.videoSize)})` : '';

  const inline = !isUltimateFallbackActive() && inlineProxy;
  if (log) console.log(`  📡 Dual-Stage Proxy${inline ? '' : ' 302'} streaming: ${video.videoPath}${size}`);
  if (inline) {
    // Inline: no redirect, the broadest player compatibility.
    await inlineProxy(req, res, video.videoPath);
    return;
  }
  // The /v route adds auth, buffering and transparent reconnect; `_fb` brings a broken video back to this request.
  const proxyUrl = new URL(`${resolveBaseUrl(req)}${req.baseUrl}/v`);
  proxyUrl.searchParams.set('path', video.videoPath);
  proxyUrl.searchParams.set('_fb', req.originalUrl);
  if (req.query._norange === '1') proxyUrl.searchParams.set('_norange', '1');
  res.redirect(302, proxyUrl.href);
}
