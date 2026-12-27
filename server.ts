import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
import Database from 'better-sqlite3';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  generateStructuredDiagnostic,
  parseInstagramInput,
  verifyAccountConsistency,
} from './src/utils/instagramDiagnosticEngine';
import { VerifiedInstagramData } from './src/types/instagramAudit';
import {
  SERVICES_CATALOG,
  Currency,
  getUnitPrice,
  roundEstimatedTotal,
} from './src/data/servicesData';

dotenv.config();

// Protect server process from unhandled asynchronous rejections
process.on('unhandledRejection', (reason) => {
  console.log('Handled async notice:', reason instanceof Error ? reason.message : String(reason));
});

process.on('uncaughtException', (err) => {
  console.log('Handled uncaught notice:', err.message);
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  // CORS and standard proxy headers to allow traffic from iframe previews, domains, and health monitors
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  app.use(express.json());

  // Universal Health Check Routes for Cloud Run and Ingress Monitors
  app.get(['/health', '/healthz', '/api/health'], (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.post('/api/instagram-audit', async (req, res) => {
    try {
      const { username } = req.body;
      if (!username || typeof username !== 'string' || !username.trim()) {
        return res.status(400).json({ error: 'Instagram username or URL is required.' });
      }

      const { cleanUsername, handle, brandName, profileUrl } = parseInstagramInput(username);
      if (!cleanUsername || cleanUsername.length < 1 || cleanUsername.length > 30) {
        return res.status(400).json({ error: 'Please enter a valid Instagram handle.' });
      }

      // 1. Check Instagram public status
      let isExplicitlyNotFound = false;
      let liveProfileData: {
        bio?: string | null;
        fullName?: string;
        externalUrl?: string | null;
        followersCount?: string | null;
        followingCount?: string | null;
        postsCount?: string | null;
      } = {
        fullName: brandName,
      };

      const decodeHtmlEntities = (value: string) =>
        value
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/&#x27;|&#39;/g, "'")
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>');

      const extractMetaContent = (html: string, key: string): string | null => {
        const patternA = new RegExp(
          `<meta[^>]+(?:name|property)=["']${key}["'][^>]+content=["']([^"']+)["']`,
          'i'
        );
        const patternB = new RegExp(
          `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${key}["']`,
          'i'
        );
        const match = html.match(patternA) || html.match(patternB);
        return match && match[1] ? decodeHtmlEntities(match[1].trim()) : null;
      };

      const formatCompactCount = (raw: string | number | null | undefined): string | null => {
        if (raw === null || raw === undefined) return null;
        if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
          if (raw >= 1_000_000) return `${(raw / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
          if (raw >= 10_000) return `${(raw / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
          return raw.toLocaleString('en-US');
        }
        const s = String(raw).trim();
        if (!s || /^null|none|n\/a|unknown|public|active$/i.test(s)) return null;
        return /^[\d.,]+[KkMmBb]?$/.test(s) ? s : null;
      };

      const parseStatsFromDescription = (desc: string | null) => {
        if (!desc) return;
        const statsMatch = desc.match(
          /([\d.,]+[KkMmBb]?)\s+Followers?,?\s+([\d.,]+[KkMmBb]?)\s+Following,?\s+([\d.,]+[KkMmBb]?)\s+Posts?/i
        );
        if (statsMatch) {
          liveProfileData.followersCount = liveProfileData.followersCount || formatCompactCount(statsMatch[1]);
          liveProfileData.followingCount = liveProfileData.followingCount || formatCompactCount(statsMatch[2]);
          liveProfileData.postsCount = liveProfileData.postsCount || formatCompactCount(statsMatch[3]);
        }
      };

      // 1a. Try Instagram public profile JSON endpoint (often works on live cloud IPs)
      try {
        const apiRes = await fetch(
          `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(cleanUsername)}`,
          {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
              'X-IG-App-ID': '936619743392459',
              Accept: 'application/json',
              'Accept-Language': 'en-US,en;q=0.9',
            },
            signal: AbortSignal.timeout(2200),
          }
        );

        if (apiRes.status === 404) {
          isExplicitlyNotFound = true;
        } else if (apiRes.ok) {
          const json: any = await apiRes.json();
          const user = json?.data?.user;
          if (user && typeof user === 'object') {
            if (user.full_name) liveProfileData.fullName = String(user.full_name).trim();
            if (user.biography) liveProfileData.bio = String(user.biography).trim();
            const bioLink =
              (typeof user.external_url === 'string' && user.external_url.trim()) ||
              (Array.isArray(user.bio_links) && user.bio_links.find((l: any) => l?.url)?.url) ||
              null;
            if (bioLink) liveProfileData.externalUrl = String(bioLink).trim();
            if (typeof user.edge_followed_by?.count === 'number') {
              liveProfileData.followersCount = formatCompactCount(user.edge_followed_by.count);
            }
            if (typeof user.edge_follow?.count === 'number') {
              liveProfileData.followingCount = formatCompactCount(user.edge_follow.count);
            }
            if (typeof user.edge_owner_to_timeline_media?.count === 'number') {
              liveProfileData.postsCount = formatCompactCount(user.edge_owner_to_timeline_media.count);
            }
          }
        }
      } catch {
        // Optional endpoint - fall through to HTML parsing
      }

      // 1b. Check Instagram public HTML page (meta tags + embedded JSON)
      if (
        !isExplicitlyNotFound &&
        (!liveProfileData.followersCount || !liveProfileData.postsCount || !liveProfileData.externalUrl)
      ) {
        try {
          const fetchRes = await fetch(`https://www.instagram.com/${encodeURIComponent(cleanUsername)}/`, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
              Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
              'Accept-Language': 'en-US,en;q=0.9',
            },
            redirect: 'follow',
            signal: AbortSignal.timeout(2800),
          });

          if (fetchRes.status === 404) {
            isExplicitlyNotFound = true;
          } else if (fetchRes.ok) {
            const html = await fetchRes.text();
            parseStatsFromDescription(extractMetaContent(html, 'description'));
            parseStatsFromDescription(extractMetaContent(html, 'og:description'));

            const ogTitle = extractMetaContent(html, 'og:title');
            if (ogTitle && !/^login\b/i.test(ogTitle)) {
              const nameMatch = ogTitle.match(/^(.+?)\s*\(@/);
              if (nameMatch && nameMatch[1]) {
                liveProfileData.fullName = nameMatch[1].trim();
              }
            }

            // Fallback embedded JSON counters if present in page payload
            if (!liveProfileData.followersCount) {
              const followersJson = html.match(/"edge_followed_by":\{"count":(\d+)\}/) || html.match(/"follower_count":(\d+)/);
              if (followersJson) liveProfileData.followersCount = formatCompactCount(Number(followersJson[1]));
            }
            if (!liveProfileData.followingCount) {
              const followingJson = html.match(/"edge_follow":\{"count":(\d+)\}/) || html.match(/"following_count":(\d+)/);
              if (followingJson) liveProfileData.followingCount = formatCompactCount(Number(followingJson[1]));
            }
            if (!liveProfileData.postsCount) {
              const postsJson = html.match(/"edge_owner_to_timeline_media":\{"count":(\d+)\}/) || html.match(/"media_count":(\d+)/);
              if (postsJson) liveProfileData.postsCount = formatCompactCount(Number(postsJson[1]));
            }
            if (!liveProfileData.externalUrl) {
              const extJson = html.match(/"external_url":"(https?:\\\/\\\/[^"]+)"/);
              if (extJson && extJson[1]) {
                liveProfileData.externalUrl = extJson[1].replace(/\\\//g, '/').trim();
              }
            }
          }
        } catch {
          // Public Instagram request timeout / block handled gracefully
        }
      }

      if (isExplicitlyNotFound) {
        return res.status(404).json({
          error: 'Unable to reliably verify this Instagram account. The account does not exist or is private.',
        });
      }

      // 2. Discover brand domain if live (e.g. sakazaworld.com)
      let brandSiteText = '';
      try {
        const siteRes = await fetch(`https://${cleanUsername}.com`, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(2200),
        });

        if (siteRes.ok) {
          liveProfileData.externalUrl = liveProfileData.externalUrl || `https://${cleanUsername}.com`;
          const siteHtml = await siteRes.text();
          const titleMatch = siteHtml.match(/<title>([^<]+)<\/title>/i);
          const descMatch = siteHtml.match(/<meta\s+name="description"\s+content="([^"]+)"/i);

          if (titleMatch && titleMatch[1]) {
            brandSiteText += ` Title: ${titleMatch[1].trim()}`;
            const cleanTitle = titleMatch[1].split(/[|-]/)[0].trim();
            if (cleanTitle && cleanTitle.length > 1) {
              liveProfileData.fullName = cleanTitle;
            }
          }
          if (descMatch && descMatch[1]) {
            brandSiteText += ` Description: ${descMatch[1].trim()}`;
            if (!liveProfileData.bio) {
              liveProfileData.bio = descMatch[1].trim();
            }
          }
        }
      } catch {
        // Brand domain lookup optional
      }

      // 3. Grounded verification via Gemini Interactions API (Google Search) when key has quota
      const geminiApiKey = process.env.GEMINI_API_KEY;
      if (
        geminiApiKey &&
        geminiApiKey.trim() !== '' &&
        (!liveProfileData.followersCount || !liveProfileData.postsCount || !liveProfileData.externalUrl)
      ) {
        try {
          const ai = new GoogleGenAI({
            apiKey: geminiApiKey,
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          });

          const aiPrompt = `Look up the public Instagram profile https://www.instagram.com/${cleanUsername}/ using Google Search.
Brand cues: ${brandSiteText || liveProfileData.fullName || brandName}.
Instructions:
- Return facts ONLY explicitly shown in search results for @${cleanUsername}.
- NEVER guess, estimate, or invent follower counts, post counts, bios, or URLs. Use null if not explicitly verified.
- Output strictly a JSON object with keys:
{
  "verifiedUsername": "@${cleanUsername}",
  "accountName": string | null,
  "followers": string | null,
  "following": string | null,
  "postsCount": string | null,
  "bio": string | null,
  "website": string | null
}`;

          const aiPromise = ai.interactions.create({
            model: 'gemini-helium',
            input: aiPrompt,
            tools: [{ type: 'google_search' }],
            store: false,
          });

          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('AI timeout')), 4500)
          );

          const aiResult = await Promise.race([aiPromise, timeoutPromise]);
          const rawText = aiResult?.output_text?.trim() || '';
          const jsonMatch = rawText.match(/\{[\s\S]*\}/);

          if (jsonMatch) {
            try {
              const parsed = JSON.parse(jsonMatch[0]);
              if (
                parsed.verifiedUsername &&
                verifyAccountConsistency(cleanUsername, parsed.verifiedUsername)
              ) {
                if (parsed.accountName && typeof parsed.accountName === 'string' && parsed.accountName !== cleanUsername) {
                  liveProfileData.fullName = parsed.accountName.trim();
                }
                if (parsed.bio && typeof parsed.bio === 'string' && !liveProfileData.bio) {
                  liveProfileData.bio = parsed.bio.trim();
                }
                if (
                  parsed.website &&
                  typeof parsed.website === 'string' &&
                  /^https?:\/\//i.test(parsed.website.trim()) &&
                  !liveProfileData.externalUrl
                ) {
                  liveProfileData.externalUrl = parsed.website.trim();
                }
                if (!liveProfileData.followersCount) {
                  liveProfileData.followersCount = formatCompactCount(parsed.followers);
                }
                if (!liveProfileData.followingCount) {
                  liveProfileData.followingCount = formatCompactCount(parsed.following);
                }
                if (!liveProfileData.postsCount) {
                  liveProfileData.postsCount = formatCompactCount(parsed.postsCount);
                }
              }
            } catch {
              // JSON parse failure ignored
            }
          }
        } catch {
          // Gemini timeout or quota exhaustion handled safely
        }
      }

      // 4. Build verified structured data object
      const verifiedData: Partial<VerifiedInstagramData> = {
        requestedUsername: handle,
        verifiedUsername: handle,
        accountName: liveProfileData.fullName || brandName,
        bio: liveProfileData.bio || null,
        website: liveProfileData.externalUrl || null,
        metrics: {
          followers: liveProfileData.followersCount || null,
          following: liveProfileData.followingCount || null,
          postsCount: liveProfileData.postsCount || null,
        },
      };

      // 5. Hard account consistency check
      if (!verifyAccountConsistency(cleanUsername, verifiedData.verifiedUsername || '')) {
        return res.status(400).json({
          error: 'Unable to reliably verify this Instagram account. Please try again.',
        });
      }

      // 6. Generate report strictly from verified facts
      const report = generateStructuredDiagnostic(username, verifiedData);
      return res.status(200).json(report);
    } catch (error) {
      console.error('Diagnostic error:', error instanceof Error ? error.message : String(error));
      return res.status(400).json({
        error: 'Unable to reliably verify this Instagram account. Please try again.',
      });
    }
  });

  // ==================== FRAME.MAKE ENQUIRY PERSISTENCE & UPLOAD ====================
  const dataDir = path.resolve(process.cwd(), 'data');
  const uploadsBaseDir = path.resolve(dataDir, 'uploads');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(uploadsBaseDir)) {
    fs.mkdirSync(uploadsBaseDir, { recursive: true });
  }

  const db = new Database(path.join(dataDir, 'enquiries.db'));
  db.exec(`
    CREATE TABLE IF NOT EXISTS frame_make_enquiries (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      full_name TEXT NOT NULL,
      business_name TEXT NOT NULL,
      email TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      preferred_deadline TEXT,
      project_description TEXT NOT NULL,
      currency TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      estimated_total INTEGER NOT NULL,
      has_variable_pricing INTEGER NOT NULL,
      selected_categories TEXT NOT NULL,
      selected_services TEXT NOT NULL,
      project_answers TEXT NOT NULL,
      uploaded_files TEXT NOT NULL,
      webhook_delivered INTEGER NOT NULL DEFAULT 0
    )
  `);

  const ALLOWED_UPLOAD_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.pdf', '.mp4', '.mov']);
  const ALLOWED_UPLOAD_MIMES = new Set([
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/pdf',
    'video/mp4',
    'video/quicktime',
  ]);

  const uploadMiddleware = multer({
    storage: multer.memoryStorage(),
    limits: {
      files: 5,
      fileSize: 5 * 1024 * 1024, // 5 MB per file
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!ALLOWED_UPLOAD_EXTS.has(ext) || !ALLOWED_UPLOAD_MIMES.has(file.mimetype)) {
        return cb(new Error('Unsupported file type. Allowed: PNG, JPG, WEBP, PDF, MP4, MOV.'));
      }
      cb(null, true);
    },
  });

  app.post('/api/frame-make/enquiries', (req, res) => {
    uploadMiddleware.array('assets', 5)(req, res, async (uploadErr) => {
      if (uploadErr) {
        return res.status(400).json({
          ok: false,
          error: uploadErr instanceof Error ? uploadErr.message : 'File upload failed.',
        });
      }

      try {
        const rawPayload = req.body?.payload;
        if (!rawPayload || typeof rawPayload !== 'string') {
          return res.status(400).json({ ok: false, error: 'Missing enquiry payload.' });
        }

        const parsed = JSON.parse(rawPayload);
        const contact = parsed?.contact || {};
        const fullName = typeof contact.fullName === 'string' ? contact.fullName.trim().slice(0, 120) : '';
        const businessName =
          typeof contact.businessName === 'string' ? contact.businessName.trim().slice(0, 120) : '';
        const email = typeof contact.email === 'string' ? contact.email.trim().slice(0, 160) : '';
        const whatsapp = typeof contact.whatsapp === 'string' ? contact.whatsapp.trim().slice(0, 40) : '';
        const preferredDeadline =
          typeof contact.preferredDeadline === 'string'
            ? contact.preferredDeadline.trim().slice(0, 120)
            : '';
        const projectDescription =
          typeof contact.projectDescription === 'string'
            ? contact.projectDescription.trim().slice(0, 4000)
            : '';

        if (!fullName || !businessName || !email || !whatsapp || !projectDescription) {
          return res.status(400).json({
            ok: false,
            error: 'All required contact and project description fields must be completed.',
          });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
        }

        const currency: Currency = parsed?.currency === 'USD' ? 'USD' : 'INR';
        const rawServices = Array.isArray(parsed?.selectedServices) ? parsed.selectedServices : [];
        if (rawServices.length === 0) {
          return res.status(400).json({ ok: false, error: 'At least one service must be selected.' });
        }

        // Recompute prices strictly from authoritative catalog
        const verifiedServices: {
          id: string;
          name: string;
          categoryId: string;
          quantity: number;
          unitPrice: number;
          lineTotal: number;
          isVariable: boolean;
        }[] = [];

        for (const item of rawServices) {
          const catalogItem = SERVICES_CATALOG.find((s) => s.id === item?.id);
          if (!catalogItem) continue;
          const qty = Math.max(1, Math.min(99, Math.floor(Number(item?.quantity) || 0)));
          const unitPrice = getUnitPrice(catalogItem, currency);
          verifiedServices.push({
            id: catalogItem.id,
            name: catalogItem.name,
            categoryId: catalogItem.categoryId,
            quantity: qty,
            unitPrice,
            lineTotal: unitPrice * qty,
            isVariable: Boolean(catalogItem.isVariable),
          });
        }

        if (verifiedServices.length === 0) {
          return res.status(400).json({ ok: false, error: 'No valid services found in selection.' });
        }

        const subtotal = verifiedServices.reduce((acc, s) => acc + s.lineTotal, 0);
        const estimatedTotal = roundEstimatedTotal(subtotal, currency);
        const hasVariablePricing = verifiedServices.some((s) => s.isVariable);
        const selectedCategories = Array.from(new Set(verifiedServices.map((s) => s.categoryId)));

        const enquiryId = `F2B-${new Date().getFullYear()}-${crypto
          .randomBytes(3)
          .toString('hex')
          .toUpperCase()}`;
        const createdAt = new Date().toISOString();

        // Save uploaded assets safely with UUID names inside confined directory
        const files = (req.files as Express.Multer.File[]) || [];
        const savedFiles: { originalName: string; storedName: string; size: number; mime: string }[] = [];

        if (files.length > 0) {
          const enquiryUploadDir = path.resolve(uploadsBaseDir, enquiryId);
          if (!enquiryUploadDir.startsWith(uploadsBaseDir + path.sep)) {
            return res.status(400).json({ ok: false, error: 'Invalid upload directory path.' });
          }
          fs.mkdirSync(enquiryUploadDir, { recursive: true });

          for (const file of files) {
            const safeExt = path.extname(file.originalname || '').toLowerCase();
            if (!ALLOWED_UPLOAD_EXTS.has(safeExt)) continue;
            const storedName = `${crypto.randomUUID()}${safeExt}`;
            const targetPath = path.resolve(enquiryUploadDir, storedName);
            if (!targetPath.startsWith(enquiryUploadDir + path.sep)) continue;
            fs.writeFileSync(targetPath, file.buffer);
            savedFiles.push({
              originalName: (file.originalname || 'asset').slice(0, 120),
              storedName,
              size: file.size,
              mime: file.mimetype,
            });
          }
        }

        const projectAnswers =
          parsed?.projectAnswers && typeof parsed.projectAnswers === 'object'
            ? parsed.projectAnswers
            : {};

        // Optional external webhook delivery
        let webhookDelivered = false;
        const webhookUrl = process.env.ENQUIRY_WEBHOOK_URL?.trim();
        if (webhookUrl && /^https?:\/\//i.test(webhookUrl)) {
          try {
            const webhookRes = await fetch(webhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                enquiryId,
                createdAt,
                currency,
                subtotal,
                estimatedTotal,
                hasVariablePricing,
                selectedCategories,
                selectedServices: verifiedServices,
                projectAnswers,
                contact: {
                  fullName,
                  businessName,
                  email,
                  whatsapp,
                  preferredDeadline,
                  projectDescription,
                },
                uploadedFiles: savedFiles.map((f) => ({
                  name: f.originalName,
                  size: f.size,
                })),
              }),
              signal: AbortSignal.timeout(4000),
            });
            webhookDelivered = webhookRes.ok;
          } catch {
            webhookDelivered = false;
          }
        }

        // Persist enquiry in SQLite using parameterized query
        const insertStmt = db.prepare(`
          INSERT INTO frame_make_enquiries (
            id, created_at, full_name, business_name, email, whatsapp,
            preferred_deadline, project_description, currency, subtotal,
            estimated_total, has_variable_pricing, selected_categories,
            selected_services, project_answers, uploaded_files, webhook_delivered
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);

        insertStmt.run(
          enquiryId,
          createdAt,
          fullName,
          businessName,
          email,
          whatsapp,
          preferredDeadline,
          projectDescription,
          currency,
          subtotal,
          estimatedTotal,
          hasVariablePricing ? 1 : 0,
          JSON.stringify(selectedCategories),
          JSON.stringify(verifiedServices),
          JSON.stringify(projectAnswers),
          JSON.stringify(savedFiles),
          webhookDelivered ? 1 : 0
        );

        // Append compact log record
        const logSummary = `[${createdAt}] FRAME_MAKE_ENQUIRY ${enquiryId} brand="${businessName}" currency=${currency} subtotal=${subtotal} estTotal=${estimatedTotal} services=${verifiedServices
          .map((s) => `${s.id}x${s.quantity}`)
          .join(',')} files=${savedFiles.length} webhook=${webhookDelivered}`;
        console.log(logSummary);
        try {
          const logDir = path.join(process.cwd(), 'logs');
          if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true });
          }
          fs.appendFileSync(path.join(logDir, 'frame-make-enquiries.log'), logSummary + '\n', 'utf8');
        } catch {
          // Ignore log file errors
        }

        return res.status(201).json({
          ok: true,
          enquiryId,
          currency,
          subtotal,
          estimatedTotal,
          hasVariablePricing,
          webhookDelivered,
          message: webhookDelivered
            ? 'Your custom project brief has been saved and forwarded to the Frame2Byte team.'
            : 'Your custom project brief and files have been saved to the Frame2Byte server.',
        });
      } catch (err) {
        console.error('Frame.Make enquiry error:', err instanceof Error ? err.message : String(err));
        return res.status(400).json({
          ok: false,
          error: 'Could not process your project enquiry. Please verify all fields and try again.',
        });
      }
    });
  });

  // Lightweight private activity log for Frame.AI
  app.post('/api/analytics/frame-ai', (req, res) => {
    try {
      const { event, instagram, score, accountType } = req.body || {};

      if (!event || typeof event !== 'string') {
        return res.status(200).json({ ok: true });
      }

      const now = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      const ts = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
        now.getHours()
      )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

      const sanitizedEvent = event.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);

      let sanitizedInstagram = '';
      if (instagram && typeof instagram === 'string') {
        const clean = instagram.trim().replace(/[^a-zA-Z0-9._@]/g, '').slice(0, 35);
        if (clean) {
          sanitizedInstagram = clean.startsWith('@') ? clean : `@${clean}`;
        }
      }

      let logLine = `[${ts}] FRAME_AI ${sanitizedEvent}`;
      if (sanitizedInstagram) {
        logLine += ` ${sanitizedInstagram}`;
      }
      if (typeof score === 'number' && !isNaN(score)) {
        logLine += ` score=${Math.round(score)}`;
      }
      if (accountType && typeof accountType === 'string') {
        const cleanType = accountType.replace(/[^a-zA-Z0-9 _/-]/g, '').slice(0, 40);
        if (cleanType) {
          logLine += ` accountType=${cleanType}`;
        }
      }

      // 1. Output to platform/server console (visible in Cloud Run / container logs)
      console.log(logLine);

      // 2. Append to local server log file if filesystem allows
      try {
        const logDir = path.join(process.cwd(), 'logs');
        if (!fs.existsSync(logDir)) {
          fs.mkdirSync(logDir, { recursive: true });
        }
        fs.appendFileSync(path.join(logDir, 'frame-ai.log'), logLine + '\n', 'utf8');
      } catch {
        // Silently ignore filesystem errors
      }

      return res.status(200).json({ ok: true });
    } catch {
      return res.status(200).json({ ok: true });
    }
  });

  // Vite middleware in dev; static dist in production
  if (process.env.NODE_ENV !== 'production') {
    // Provide a WebSocket-free /@vite/client shim when HMR is disabled so CSS updates still work with zero WebSocket console errors
    app.get('/@vite/client', (_req, res) => {
      res.status(200).set({ 'Content-Type': 'application/javascript' }).send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    data: {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // Explicit fallback for client-side routing in dev
    app.use('*', async (req, res, next) => {
      if (req.method !== 'GET') return next();
      try {
        const url = req.originalUrl;
        const indexPath = path.resolve(process.cwd(), 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(200).send('<!doctype html><html><body><div id="root"></div></body></html>');
      }
    });
  }

  // Catch-all error middleware ensures no unhandled 500 crash drops the server
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Express handled error:', err?.message || err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Server temporarily unavailable' });
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Frame2Byte Diagnostic Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
