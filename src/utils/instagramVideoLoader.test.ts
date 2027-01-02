import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  detectInstagramBlockReason,
  detectMediaPlatform,
  extractInstagramVideoUrls,
  extractVideoVersions,
  instagramEmbedUrls,
  instagramShortcode,
  isAllowedBinaryMediaContentType,
  isBlockedNonMediaContentType,
  isLikelyTextOrMarkupBytes,
  normalizeInstagramUrl,
  safeFilename,
} from './videoLoaderParser';
import { VideoLoaderController } from '../background/videoLoaderController';
import { writeMediaStreamToDirectory } from './folderPicker';
import { getDictionary, SUPPORTED_LANGUAGES } from '../i18n';

function createFakeMp4Bytes(size: number = 64): Uint8Array<ArrayBuffer> {
  const buf = new Uint8Array(new ArrayBuffer(Math.max(32, size)));
  // ISO BMFF header: size + "ftyp" + "isom"
  buf[3] = 0x18;
  buf[4] = 0x66; // f
  buf[5] = 0x74; // t
  buf[6] = 0x79; // y
  buf[7] = 0x70; // p
  buf[8] = 0x69; // i
  buf[9] = 0x73; // s
  buf[10] = 0x6f; // o
  buf[11] = 0x6d; // m
  // "mdat" atom
  buf[24] = 0x6d; // m
  buf[25] = 0x64; // d
  buf[26] = 0x61; // a
  buf[27] = 0x74; // t
  return buf;
}

test('normalizeInstagramUrl supports /reel/, /reels/, /p/, /tv/, user-scoped paths, mobile/short hosts, and strips tracking query params', () => {
  const cases: Array<[string, string, string, 'reel' | 'p' | 'tv']> = [
    [
      'https://www.instagram.com/reel/Cxyz_12345/?igsh=MzRlODBiNWFlZA==',
      'https://www.instagram.com/reel/Cxyz_12345/',
      'Cxyz_12345',
      'reel',
    ],
    [
      'https://instagram.com/reels/Dabc-98765?utm_source=ig_web_copy_link',
      'https://www.instagram.com/reel/Dabc-98765/',
      'Dabc-98765',
      'reel',
    ],
    [
      'https://m.instagram.com/p/CpPost_42/?img_index=1#top',
      'https://www.instagram.com/p/CpPost_42/',
      'CpPost_42',
      'p',
    ],
    [
      'https://www.instagram.com/natgeo/reel/CuserReel99/?igsh=12345',
      'https://www.instagram.com/reel/CuserReel99/',
      'CuserReel99',
      'reel',
    ],
    [
      'https://www.instagram.com/tv/CtvClip_77',
      'https://www.instagram.com/tv/CtvClip_77/',
      'CtvClip_77',
      'tv',
    ],
    [
      'https://instagr.am/p/Cshort_555/',
      'https://www.instagram.com/p/Cshort_555/',
      'Cshort_555',
      'p',
    ],
  ];

  for (const [input, expectedCanonical, expectedCode, expectedKind] of cases) {
    const parsed = normalizeInstagramUrl(input);
    assert.ok(parsed, `Expected valid Instagram URL for ${input}`);
    assert.equal(parsed.canonicalUrl, expectedCanonical);
    assert.equal(parsed.shortcode, expectedCode);
    assert.equal(parsed.mediaKind, expectedKind);
    assert.equal(instagramShortcode(input), expectedCode);
    assert.equal(detectMediaPlatform(input), 'instagram');
  }

  // Non-post/audio/login routes must not be misparsed as media shortcodes
  assert.equal(normalizeInstagramUrl('https://www.instagram.com/reels/audio/123456789/'), null);
  assert.equal(normalizeInstagramUrl('https://www.instagram.com/accounts/login/'), null);
  assert.equal(normalizeInstagramUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), null);

  assert.deepEqual(
    instagramEmbedUrls('https://www.instagram.com/reel/Cxyz_12345/?igsh=foo'),
    [
      'https://www.instagram.com/p/Cxyz_12345/embed/captioned/',
      'https://www.instagram.com/reel/Cxyz_12345/embed/',
    ]
  );
});

test('extractInstagramVideoUrls and extractVideoVersions extract direct MP4 streams and reject HTML pages, images, and playlists', () => {
  // 1. Embed HTML with double-escaped JS string JSON (\"video_url\":\"...\")
  const embedHtml = `
    <script>
      window.__additionalDataLoaded('extra', "{\\"shortcode_media\\":{\\"video_url\\":\\"https:\\\\\\/\\\\\\/scontent.cdninstagram.com\\\\\\/v\\\\\\/t50.2886-16\\\\\\/reel_hd.mp4?_nc_cat=101\\\\u0026oe=6789ABCD\\",\\"display_url\\":\\"https:\\\\\\/\\\\\\/scontent.cdninstagram.com\\\\\\/thumb.jpg\\"}}");
    </script>
    <meta property="og:video" content="https://www.instagram.com/reel/Cxyz_12345/" />
  `;
  const embedUrls = extractInstagramVideoUrls(
    embedHtml,
    'https://www.instagram.com/p/Cxyz_12345/embed/captioned/'
  );
  assert.deepEqual(embedUrls, [
    'https://scontent.cdninstagram.com/v/t50.2886-16/reel_hd.mp4?_nc_cat=101&oe=6789ABCD',
  ]);

  // 2. Inline Polaris JSON script with video_versions sorted by highest resolution
  const polarisHtml = `
    <script type="application/json">
      {"data":{"xdt_shortcode_media":{"video_versions":[
        {"width":480,"height":854,"url":"https://scontent.cdninstagram.com/low.mp4"},
        {"width":1080,"height":1920,"url":"https://scontent.cdninstagram.com/high.mp4"}
      ]}}}
    </script>
  `;
  const polarisUrls = extractInstagramVideoUrls(
    polarisHtml,
    'https://www.instagram.com/reel/Cxyz_12345/'
  );
  assert.equal(polarisUrls[0], 'https://scontent.cdninstagram.com/high.mp4');
  assert.equal(polarisUrls[1], 'https://scontent.cdninstagram.com/low.mp4');

  // 3. Cobalt-style JSON wrapper (tunnel / picker)
  const cobaltTunnel = extractVideoVersions({
    status: 'tunnel',
    url: 'https://scontent.cdninstagram.com/v/t50/cobalt_clip.mp4',
  });
  assert.deepEqual(cobaltTunnel, ['https://scontent.cdninstagram.com/v/t50/cobalt_clip.mp4']);

  const cobaltPicker = extractVideoVersions({
    status: 'picker',
    picker: [
      { type: 'photo', url: 'https://scontent.cdninstagram.com/pic.jpg' },
      { type: 'video', url: 'https://scontent.cdninstagram.com/v/t50/picker_vid.mp4' },
    ],
  });
  assert.deepEqual(cobaltPicker, ['https://scontent.cdninstagram.com/v/t50/picker_vid.mp4']);

  // 4. Rejects HLS/DASH playlists and images
  const filtered = extractVideoVersions({
    video_versions: [
      { url: 'https://scontent.cdninstagram.com/master.m3u8' },
      { url: 'https://scontent.cdninstagram.com/cover.webp' },
      { url: 'https://www.instagram.com/reel/Cxyz_12345/' },
    ],
  });
  assert.deepEqual(filtered, []);
});

test('Content-Type, text-payload detection, and safeFilename prevent .txt/.html junk downloads', () => {
  assert.equal(isBlockedNonMediaContentType('text/plain; charset=utf-8'), true);
  assert.equal(isBlockedNonMediaContentType('text/html; charset=UTF-8'), true);
  assert.equal(isBlockedNonMediaContentType('application/json'), true);
  assert.equal(isBlockedNonMediaContentType('application/vnd.apple.mpegurl'), true);
  assert.equal(isBlockedNonMediaContentType('image/jpeg'), true);
  assert.equal(isBlockedNonMediaContentType('video/mp4'), false);
  assert.equal(isBlockedNonMediaContentType('application/octet-stream'), false);

  assert.equal(isAllowedBinaryMediaContentType('video/mp4'), true);
  assert.equal(isAllowedBinaryMediaContentType('application/octet-stream'), true);
  assert.equal(isAllowedBinaryMediaContentType('text/plain'), false);

  assert.equal(
    isLikelyTextOrMarkupBytes(new TextEncoder().encode('URL signature expired')),
    true
  );
  assert.equal(
    isLikelyTextOrMarkupBytes(new TextEncoder().encode('<!DOCTYPE html><html>Login</html>')),
    true
  );
  assert.equal(
    isLikelyTextOrMarkupBytes(new TextEncoder().encode('{"message":"login_required"}')),
    true
  );
  assert.equal(isLikelyTextOrMarkupBytes(createFakeMp4Bytes()), false);

  // safeFilename must NEVER produce .txt/.html for video downloads and forces .mp4 for Instagram
  assert.equal(safeFilename('reel_error.txt', '.mp4'), 'reel_error.mp4');
  assert.equal(safeFilename('login.html', '.mp4'), 'login.mp4');
  assert.equal(safeFilename('creator.art on Instagram', '.mp4', true), 'creator.art on Instagram.mp4');
  assert.equal(safeFilename('clip vs. pro', '.mp4', true), 'clip vs. pro.mp4');
  assert.equal(safeFilename('already_good.mp4', '.mp4', true), 'already_good.mp4');

  // detectInstagramBlockReason classifies explicit restrictions without false positives
  assert.equal(detectInstagramBlockReason('', '', 403), 'HTTP 403');
  assert.equal(
    detectInstagramBlockReason('', 'https://www.instagram.com/accounts/login/?next=/reel/x/', 200),
    'login_required'
  );
  assert.equal(detectInstagramBlockReason('{"is_private":true}', '', 200), 'private_account');
  assert.equal(detectInstagramBlockReason('<html><title>Reel</title></html>', '', 200), null);
});

test('VideoLoaderController blocks Instagram text/plain, HTML login walls, and HTTP 403 without starting chrome.downloads.download', async () => {
  const startedDownloads: Array<{ url: string; filename?: string }> = [];

  const ctrl = new VideoLoaderController({
    downloads: {
      download: (opts, cb) => {
        startedDownloads.push({ url: opts.url, filename: opts.filename });
        cb?.(99);
      },
    },
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('http://127.0.0.1:8765')) {
        throw new Error('helper-offline');
      }
      // Main page contains a candidate URL that actually returns HTTP 403 text/plain ("URL signature expired")
      if (url === 'https://www.instagram.com/reel/Cblocked99/') {
        return new Response(
          '<html><title>Instagram</title><meta property="og:video" content="https://scontent.cdninstagram.com/v/expired.mp4" /></html>',
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      }
      if (url.includes('scontent.cdninstagram.com/v/expired.mp4')) {
        return new Response('URL signature expired', {
          status: 403,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
      // API returns login_required JSON
      if (url.includes('/api/v1/media/') || url.includes('/graphql') || url.includes('__a=1')) {
        return new Response('{"message":"login_required","status":"fail"}', {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      // Embed redirects to login wall
      if (url.includes('/embed/')) {
        const res = new Response('<!DOCTYPE html><html><body>Log in to Instagram</body></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        });
        Object.defineProperty(res, 'url', {
          value: 'https://www.instagram.com/accounts/login/?next=/reel/Cblocked99/',
        });
        return res;
      }
      return new Response('<html></html>', { status: 404, headers: { 'Content-Type': 'text/html' } });
    }) as typeof fetch,
  });

  const res = await ctrl.resolveAndDownload({
    url: 'https://instagram.com/reels/Cblocked99/?igsh=tracking123',
    folder: 'NexusTab',
    saveAs: false,
  });

  assert.equal(res.phase, 'error');
  assert.equal(res.errorCode, 'INSTAGRAM_ACCESS_DENIED');
  assert.equal(startedDownloads.length, 0, 'Must NEVER start chrome.downloads.download when server returns text/plain or 403');
});

test('VideoLoaderController rejects HTTP 200 text/plain response masquerading as .mp4 with INVALID_MEDIA_TYPE', async () => {
  let downloadCalled = false;
  const ctrl = new VideoLoaderController({
    downloads: {
      download: () => {
        downloadCalled = true;
      },
    },
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('http://127.0.0.1:8765')) throw new Error('offline');
      if (url === 'https://www.instagram.com/p/CtxtOnly88/') {
        return new Response(
          '<script>{"video_url":"https:\\/\\/scontent.cdninstagram.com\\/v\\/fake.mp4"}</script>',
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      }
      if (url === 'https://scontent.cdninstagram.com/v/fake.mp4') {
        return new Response('Invalid media token - plain text response', {
          status: 200,
          headers: { 'Content-Type': 'text/plain' },
        });
      }
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch,
  });

  const res = await ctrl.resolveAndDownload({
    url: 'https://www.instagram.com/p/CtxtOnly88/?utm_source=ig_web',
  });
  assert.equal(res.phase, 'error');
  assert.equal(res.errorCode, 'INVALID_MEDIA_TYPE');
  assert.equal(downloadCalled, false);
});

test('VideoLoaderController successfully resolves Instagram reel with ?igsh= param via embed/GraphQL, verifies MP4 bytes, and enforces .mp4 filename', async () => {
  const fetchedUrls: string[] = [];
  const startedDownloads: Array<{ url: string; filename?: string }> = [];
  const mp4Bytes = createFakeMp4Bytes(128);

  const ctrl = new VideoLoaderController({
    downloads: {
      download: (opts, cb) => {
        startedDownloads.push({ url: opts.url, filename: opts.filename });
        cb?.(77);
      },
    },
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      fetchedUrls.push(url);
      if (url.startsWith('http://127.0.0.1:8765')) throw new Error('offline');

      // Main page has no direct video and a misleading .txt suffix in title
      if (url === 'https://www.instagram.com/reel/CvalidReel77/') {
        return new Response(
          '<html><title>Summer Trip notes.txt</title><body></body></html>',
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      }
      // API endpoints fail gracefully; embed page contains double-escaped video_url
      if (url === 'https://www.instagram.com/p/CvalidReel77/embed/captioned/') {
        return new Response(
          `<script>window.__additionalDataLoaded('x', "{\\"video_url\\":\\"https:\\\\\\/\\\\\\/scontent.cdninstagram.com\\\\\\/v\\\\\\/t50\\\\\\/real_reel.mp4?efg=video\\\\u0026oe=9999\\"}");</script>`,
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      }
      if (url === 'https://scontent.cdninstagram.com/v/t50/real_reel.mp4?efg=video&oe=9999') {
        return new Response(mp4Bytes, {
          status: 206,
          headers: {
            'Content-Type': 'video/mp4',
            'Content-Range': 'bytes 0-127/2500000',
          },
        });
      }
      return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }) as typeof fetch,
  });

  const res = await ctrl.resolveAndDownload({
    url: 'https://m.instagram.com/creator_name/reel/CvalidReel77/?igsh=MzRlODBiNWFlZA==',
    folder: 'NexusTab',
    saveAs: false,
  });

  assert.equal(res.phase, 'downloading');
  assert.equal(res.downloadId, 77);
  assert.equal(startedDownloads.length, 1);
  assert.equal(
    startedDownloads[0].url,
    'https://scontent.cdninstagram.com/v/t50/real_reel.mp4?efg=video&oe=9999'
  );
  assert.equal(startedDownloads[0].filename, 'NexusTab/Summer Trip notes.mp4');
  assert.ok(
    fetchedUrls.includes('https://www.instagram.com/reel/CvalidReel77/'),
    'Must canonicalize m.instagram.com user-scoped ?igsh= URL to https://www.instagram.com/reel/{code}/'
  );
  assert.equal(
    fetchedUrls.some((u) => u.includes('igsh=')),
    false,
    'Must strip tracking ?igsh= parameter before fetching Instagram'
  );

  // Also verify resolveMediaOnly shares the exact same Instagram pipeline
  const mediaOnly = await ctrl.resolveMediaOnly(
    'https://instagram.com/reels/CvalidReel77/?igsh=abc'
  );
  assert.equal(mediaOnly.ok, true);
  if (mediaOnly.ok) {
    assert.equal(
      mediaOnly.mediaUrl,
      'https://scontent.cdninstagram.com/v/t50/real_reel.mp4?efg=video&oe=9999'
    );
    assert.equal(mediaOnly.filename, 'Summer Trip notes.mp4');
  }
});

test('writeMediaStreamToDirectory refuses to create files when response is text/plain, text/html, or ASCII text payload', async () => {
  let fileHandleCreated = 0;
  const fakeDir = {
    name: 'Videos',
    getFileHandle: async () => {
      fileHandleCreated += 1;
      return {
        name: 'clip.mp4',
        createWritable: async () => ({
          write: async () => undefined,
          close: async () => undefined,
        }),
      };
    },
  };

  await assert.rejects(
    () =>
      writeMediaStreamToDirectory({
        handle: fakeDir,
        mediaUrl: 'https://scontent.cdninstagram.com/v/bad.mp4',
        filename: 'reel.mp4',
        fetchImpl: (async () =>
          new Response('URL signature expired', {
            status: 200,
            headers: { 'Content-Type': 'text/plain' },
          })) as typeof fetch,
      }),
    /invalid-media-type:text\/plain/
  );

  await assert.rejects(
    () =>
      writeMediaStreamToDirectory({
        handle: fakeDir,
        mediaUrl: 'https://scontent.cdninstagram.com/v/login.mp4',
        filename: 'reel.mp4',
        fetchImpl: (async () =>
          new Response('<!DOCTYPE html><html>Login</html>', {
            status: 200,
            headers: { 'Content-Type': 'application/octet-stream' },
          })) as typeof fetch,
      }),
    /invalid-media-type:text-payload/
  );

  assert.equal(
    fileHandleCreated,
    0,
    'Zero files must be created on disk when server returns text/html or plain text'
  );
});

test('YouTube and TikTok flows remain untouched and all 7 locales + manifest.json remain clean', async () => {
  const started: Array<{ url: string; filename?: string }> = [];
  const mp4Bytes = createFakeMp4Bytes(64);
  const ctrl = new VideoLoaderController({
    downloads: {
      download: (opts, cb) => {
        started.push({ url: opts.url, filename: opts.filename });
        cb?.(started.length);
      },
    },
    fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
      assert.notEqual(init?.credentials, 'include');
      const url = String(input);
      if (url.startsWith('http://127.0.0.1:8765')) throw new Error('offline');
      if ((init?.method || 'GET').toUpperCase() === 'HEAD') {
        return new Response(null, { status: 200, headers: { 'Content-Type': 'text/html' } });
      }
      if (url.includes('youtube.com/watch')) {
        return new Response(
          '<html><title>YT Demo</title><script>var ytInitialPlayerResponse = {"streamingData":{"formats":[{"url":"https://rr1.googlevideo.com/videoplayback?id=1","mimeType":"video/mp4"}]}};</script></html>',
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      }
      if (url.includes('tiktok.com/@demo/video/123')) {
        return new Response(
          '<html><title>TT Demo</title><script>{"playAddr":"https:\\/\\/v16.tiktokcdn.com\\/clip.mp4"}</script></html>',
          { status: 200, headers: { 'Content-Type': 'text/html' } }
        );
      }
      if (url.includes('tiktokcdn.com/clip.mp4')) {
        return new Response(mp4Bytes, {
          status: 206,
          headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-63/400000' },
        });
      }
      return new Response('', { status: 404 });
    }) as typeof fetch,
  });

  const ytRes = await ctrl.resolveAndDownload({ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' });
  assert.equal(ytRes.phase, 'downloading');
  assert.equal(started[0].url, 'https://rr1.googlevideo.com/videoplayback?id=1');

  const ttRes = await ctrl.resolveAndDownload({ url: 'https://www.tiktok.com/@demo/video/123' });
  assert.equal(ttRes.phase, 'downloading');
  assert.equal(started[1].url, 'https://v16.tiktokcdn.com/clip.mp4');

  // Verify all 7 locales define the new user-friendly error messages
  for (const lang of SUPPORTED_LANGUAGES) {
    const dict = getDictionary(lang.code);
    assert.ok(dict.videoLoader.errInstagramBlocked.length > 10, `${lang.code} missing errInstagramBlocked`);
    assert.ok(dict.videoLoader.errInvalidMedia.length > 10, `${lang.code} missing errInvalidMedia`);
  }

  // Verify manifest.json has no new permissions or wildcard host permissions
  const manifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'manifest.json'), 'utf8')
  ) as { permissions: string[]; host_permissions: string[] };
  assert.equal(manifest.permissions.includes('downloads'), false);
  assert.equal(manifest.host_permissions.some((h) => h.includes('instagram')), false);
});
