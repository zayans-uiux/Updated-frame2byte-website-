import { WebsiteIntelligence } from '../../src/types/instagramAudit';
import { safePublicFetch } from './safeFetch';

const SERVICE_CONCEPT_MAP: Record<string, RegExp> = {
  branding: /\b(brand(ing| identity)?|visual identity|logo|rebrand)\b/i,
  marketing: /\b(marketing|growth marketing|digital marketing|paid ads|meta ads|google ads|performance marketing|seo)\b/i,
  'content creation': /\b(content creation|content production|social media content|ugc|shoot|photography|videography)\b/i,
  'video editing': /\b(video editing|reels? editing|post-?production|color grading|motion graphics)\b/i,
  'social media management': /\b(social media management|smm|account management|content calendar)\b/i,
  'web design': /\b(web design|website|web development|landing pages?|shopify|ecommerce store)\b/i,
  'graphic design': /\b(graphic design|posters?|carousels?|creatives?|packaging)\b/i,
  'real estate': /\b(real estate|property|properties|homes?|villas?|apartments?|realtor|broker)\b/i,
  ecommerce: /\b(shop|cart|add to cart|checkout|store|shipping|collection|product)\b/i,
  dining: /\b(menu|reservation|book a table|order online|dining|restaurant|cafe|bakery|delivery)\b/i,
  coaching: /\b(coaching|mentorship|course|program|bootcamp|curriculum|apply now|cohort)\b/i,
  saas: /\b(saas|software|platform|free trial|pricing|api|dashboard|sign up|demo)\b/i,
};

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTagContent(html: string, tag: string): string | null {
  const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = html.match(regex);
  if (!match?.[1]) return null;
  const cleaned = stripHtmlToText(match[1]);
  return cleaned.length > 0 ? cleaned.slice(0, 260) : null;
}

function extractMeta(html: string, name: string): string | null {
  const patternA = new RegExp(
    `<meta[^>]+(?:name|property)=["']${name}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const patternB = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${name}["']`,
    'i'
  );
  const match = html.match(patternA) || html.match(patternB);
  return match?.[1] ? stripHtmlToText(match[1]).slice(0, 320) : null;
}

function detectConcepts(text: string): string[] {
  const found: string[] = [];
  for (const [label, regex] of Object.entries(SERVICE_CONCEPT_MAP)) {
    if (regex.test(text)) found.push(label);
  }
  return found;
}

/**
 * Stage E: Safe public website intelligence.
 * Runs ONLY when a real website URL was retrieved from the Instagram bio.
 * Clearly distinguishes NO_WEBSITE_IN_BIO, RETRIEVED, COULD_NOT_RETRIEVE,
 * TEMPORARILY_INACCESSIBLE, and BLOCKED_UNSAFE_URL.
 */
export async function analyzeBioWebsite(params: {
  bioWebsiteUrl: string | null;
  profileMetadataAvailable: boolean;
  instagramBio: string | null;
}): Promise<WebsiteIntelligence> {
  const retrievedAt = new Date().toISOString();

  if (!params.bioWebsiteUrl) {
    return {
      status: params.profileMetadataAvailable ? 'NO_WEBSITE_IN_BIO' : 'COULD_NOT_RETRIEVE',
      url: null,
      reachable: false,
      httpStatus: null,
      title: null,
      metaDescription: null,
      headline: null,
      messagingThemes: [],
      detectedServices: [],
      hasCta: false,
      ctaSignals: [],
      contactAccessible: false,
      contactChannels: [],
      bioToWebsiteAlignment: 'UNAVAILABLE',
      alignmentNote: params.profileMetadataAvailable
        ? 'No external website link was detected in the Instagram bio.'
        : 'Instagram profile metadata was unavailable, so bio website presence could not be verified.',
      mismatchedTerms: [],
      retrievedAt,
    };
  }

  const res = await safePublicFetch(params.bioWebsiteUrl, {
    timeoutMs: 3800,
    maxBytes: 512 * 1024,
    maxRedirects: 3,
  });

  if (res.blocked) {
    return {
      status: 'BLOCKED_UNSAFE_URL',
      url: params.bioWebsiteUrl,
      reachable: false,
      httpStatus: null,
      title: null,
      metaDescription: null,
      headline: null,
      messagingThemes: [],
      detectedServices: [],
      hasCta: false,
      ctaSignals: [],
      contactAccessible: false,
      contactChannels: [],
      bioToWebsiteAlignment: 'UNAVAILABLE',
      alignmentNote: 'The bio URL could not be inspected because it did not pass public-host safety validation.',
      mismatchedTerms: [],
      retrievedAt,
    };
  }

  if (!res.ok) {
    const isTemp = res.status === 429 || (res.status !== null && res.status >= 500) || /timeout|abort/i.test(res.error || '');
    return {
      status: isTemp ? 'TEMPORARILY_INACCESSIBLE' : 'COULD_NOT_RETRIEVE',
      url: params.bioWebsiteUrl,
      reachable: false,
      httpStatus: res.status,
      title: null,
      metaDescription: null,
      headline: null,
      messagingThemes: [],
      detectedServices: [],
      hasCta: false,
      ctaSignals: [],
      contactAccessible: false,
      contactChannels: [],
      bioToWebsiteAlignment: 'UNAVAILABLE',
      alignmentNote: isTemp
        ? `The bio website (${params.bioWebsiteUrl}) appears temporarily inaccessible right now.`
        : `The bio website (${params.bioWebsiteUrl}) could not be retrieved (${res.error || 'unknown error'}).`,
      mismatchedTerms: [],
      retrievedAt,
    };
  }

  const html = res.bodyText || '';
  const title = extractTagContent(html, 'title');
  const metaDescription = extractMeta(html, 'description') || extractMeta(html, 'og:description');
  const headline = extractTagContent(html, 'h1');
  const visibleBody = stripHtmlToText(html).slice(0, 6000);
  const fullText = [title || '', metaDescription || '', headline || '', visibleBody].join(' ');

  const detectedServices = detectConcepts(fullText);
  const messagingThemes = [
    ...(title ? [title] : []),
    ...(headline && headline !== title ? [headline] : []),
  ].slice(0, 3);

  // Detect clear CTA signals
  const ctaCandidates: string[] = [];
  const ctaPatterns: [string, RegExp][] = [
    ['Book / Schedule', /\b(book( a| your| now)?|schedule( a)? call|consultation)\b/i],
    ['Shop / Buy', /\b(shop now|add to cart|buy now|order online|view collection)\b/i],
    ['Contact / Inquire', /\b(contact us|get in touch|request a quote|inquire|let'?s talk)\b/i],
    ['Start / Trial', /\b(get started|start free|free trial|sign up|try now)\b/i],
  ];
  for (const [label, pattern] of ctaPatterns) {
    if (pattern.test(fullText)) ctaCandidates.push(label);
  }

  // Detect accessible contact channels
  const contactChannels: string[] = [];
  if (/mailto:/i.test(html) || /[\w.+-]+@[\w-]+\.[\w.-]+/.test(visibleBody)) {
    contactChannels.push('Email');
  }
  if (/tel:/i.test(html)) contactChannels.push('Phone');
  if (/wa\.me|api\.whatsapp\.com|whatsapp/i.test(html)) contactChannels.push('WhatsApp');
  if (/<form\b/i.test(html)) contactChannels.push('Contact Form');
  if (/href=["'][^"']*\/contact/i.test(html)) contactChannels.push('Contact Page');

  // Cross-compare Instagram bio vs website messaging
  let alignment: WebsiteIntelligence['bioToWebsiteAlignment'] = 'UNAVAILABLE';
  let alignmentNote = 'Website retrieved successfully.';
  let mismatchedTerms: string[] = [];

  if (params.instagramBio && params.instagramBio.trim().length > 8) {
    const bioConcepts = detectConcepts(params.instagramBio);
    if (bioConcepts.length === 0 && detectedServices.length === 0) {
      alignment = 'PARTIAL';
      alignmentNote = 'Website is live, though no specific overlapping service keywords were detected between the bio and homepage.';
    } else if (bioConcepts.length > 0 && detectedServices.length > 0) {
      const overlap = bioConcepts.filter((c) => detectedServices.includes(c));
      const missingOnSite = bioConcepts.filter((c) => !detectedServices.includes(c));
      mismatchedTerms = missingOnSite;

      if (overlap.length === bioConcepts.length) {
        alignment = 'STRONG';
        alignmentNote = `Website messaging reinforces Instagram bio focus (${overlap.join(', ')}).`;
      } else if (overlap.length > 0) {
        alignment = 'PARTIAL';
        alignmentNote = `Website covers ${overlap.join(', ')}, while bio mentions ${missingOnSite.join(', ')} which are less prominent on the homepage.`;
      } else {
        alignment = 'MISMATCH';
        alignmentNote = `Instagram bio emphasises ${bioConcepts.join(', ')}, whereas the website foregrounds ${detectedServices.slice(0, 3).join(', ')}.`;
      }
    } else if (bioConcepts.length > 0 && detectedServices.length === 0) {
      alignment = 'MISMATCH';
      mismatchedTerms = bioConcepts;
      alignmentNote = `Instagram bio highlights ${bioConcepts.join(', ')}, which could not be confirmed clearly on the linked homepage.`;
    } else {
      alignment = 'PARTIAL';
      alignmentNote = `Website presents ${detectedServices.slice(0, 3).join(', ')}, while the Instagram bio does not explicitly list those offerings.`;
    }
  } else {
    alignmentNote = 'Website is live and accessible, but Instagram bio text was unavailable for cross-comparison.';
  }

  return {
    status: 'RETRIEVED',
    url: res.finalUrl || params.bioWebsiteUrl,
    reachable: true,
    httpStatus: res.status,
    title,
    metaDescription,
    headline,
    messagingThemes,
    detectedServices,
    hasCta: ctaCandidates.length > 0,
    ctaSignals: ctaCandidates,
    contactAccessible: contactChannels.length > 0,
    contactChannels,
    bioToWebsiteAlignment: alignment,
    alignmentNote,
    mismatchedTerms,
    retrievedAt,
  };
}
