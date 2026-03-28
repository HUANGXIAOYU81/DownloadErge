import axios from 'axios';
import * as cheerio from 'cheerio';
import { URL } from 'url';

export interface Resource {
  url: string;
  displayName: string;
  type: string;
  size?: number;
}

export class ResourceExtractor {
  private static DEBUG = true;

  /**
   * Fetch a webpage and extract downloadable resources.
   */
  static async extract(url: string): Promise<Resource[]> {
    try {
      const response = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
          'Cache-Control': 'max-age=0'
        },
        timeout: 15000,
        maxRedirects: 5
      });

      if (this.DEBUG) {
        console.log(`Fetched ${url}, status: ${response.status}, content length: ${response.data.length}`);
        console.log('First 1000 chars of HTML:', response.data.substring(0, 1000).replace(/\n/g, ' '));
      }

      const $ = cheerio.load(response.data);
      const baseUrl = new URL(url).origin;
      const resources: Resource[] = [];

      // Extract audio elements
      $('audio source').each((i, el) => {
        const src = $(el).attr('src');
        if (src) {
          const absoluteUrl = new URL(src, baseUrl).href;
          const displayName = $(el).attr('title') || $(el).attr('alt') || this.extractFilename(src);
          resources.push({
            url: absoluteUrl,
            displayName: displayName || this.extractFilename(src),
            type: 'audio'
          });
        }
      });

      // Extract video elements
      $('video source').each((i, el) => {
        const src = $(el).attr('src');
        if (src) {
          const absoluteUrl = new URL(src, baseUrl).href;
          const displayName = $(el).attr('title') || $(el).attr('alt') || this.extractFilename(src);
          resources.push({
            url: absoluteUrl,
            displayName: displayName || this.extractFilename(src),
            type: 'video'
          });
        }
      });

      // Extract anchor tags with common file extensions
      $('a[href]').each((i, el) => {
        const href = $(el).attr('href');
        if (href && this.isDownloadable(href)) {
          const absoluteUrl = new URL(href, baseUrl).href;
          const displayName = $(el).text().trim() || $(el).attr('title') || this.extractFilename(href);
          resources.push({
            url: absoluteUrl,
            displayName: displayName || this.extractFilename(href),
            type: this.getFileType(href)
          });
        }
      });

      // Extract images
      $('img[src]').each((i, el) => {
        const src = $(el).attr('src');
        if (src) {
          const absoluteUrl = new URL(src, baseUrl).href;
          const displayName = $(el).attr('alt') || $(el).attr('title') || this.extractFilename(src);
          resources.push({
            url: absoluteUrl,
            displayName: displayName || this.extractFilename(src),
            type: 'image'
          });
        }
      });

      // Extract from data attributes (common for JavaScript-loaded content)
      $('[data-src], [data-url], [data-audio], [data-mp3], [data-srcset]').each((i, el) => {
        const element = $(el);
        const dataSrc = element.attr('data-src') || element.attr('data-url') || element.attr('data-audio') || element.attr('data-mp3');
        if (dataSrc && this.isDownloadable(dataSrc)) {
          const absoluteUrl = new URL(dataSrc, baseUrl).href;
          const displayName = element.attr('alt') || element.attr('title') || element.text().trim() || this.extractFilename(dataSrc);
          resources.push({
            url: absoluteUrl,
            displayName: displayName || this.extractFilename(dataSrc),
            type: this.getFileType(dataSrc)
          });
        }
      });

      // Extract from script tags and inline JavaScript (look for MP3 URLs)
      const htmlContent = response.data;
      this.extractUrlsFromText(htmlContent, baseUrl, resources);

      if (this.DEBUG) {
        console.log(`Found ${resources.length} resources before deduplication`);
        if (resources.length > 0) {
          console.log('Sample resources:');
          resources.slice(0, 5).forEach((r, i) => {
            console.log(`  ${i + 1}. ${r.type}: ${r.displayName} - ${r.url}`);
          });
        }
      }

      // Deduplicate by URL
      const uniqueResources = this.deduplicate(resources);

      if (this.DEBUG) {
        console.log(`Found ${uniqueResources.length} unique resources after deduplication`);
      }

      // Try to get file sizes (optional, may require HEAD requests)
      // For MVP, skip size detection

      return uniqueResources;
    } catch (error) {
      console.error('Error extracting resources:', error);
      throw new Error(`Failed to extract resources: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private static isDownloadable(url: string): boolean {
    const extensions = ['.mp3', '.mp4', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.webm', '.mov', '.avi', '.pdf', '.zip', '.rar', '.7z', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];
    return extensions.some(ext => url.toLowerCase().includes(ext));
  }

  private static getFileType(url: string): string {
    const ext = url.split('.').pop()?.toLowerCase();
    if (!ext) return 'unknown';

    const audioExts = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'webm'];
    const videoExts = ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv'];
    const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'];
    const docExts = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx'];

    if (audioExts.includes(ext)) return 'audio';
    if (videoExts.includes(ext)) return 'video';
    if (imageExts.includes(ext)) return 'image';
    if (docExts.includes(ext)) return 'document';
    return 'file';
  }

  private static extractFilename(url: string): string {
    const path = new URL(url, 'http://example.com').pathname;
    const filename = path.split('/').pop() || 'unknown';
    // Remove query parameters and hash
    return filename.split('?')[0].split('#')[0];
  }

  private static deduplicate(resources: Resource[]): Resource[] {
    const seen = new Set<string>();
    return resources.filter(res => {
      if (seen.has(res.url)) return false;
      seen.add(res.url);
      return true;
    });
  }

  /**
   * Extract URLs from plain text (HTML, JavaScript, etc.)
   */
  private static extractUrlsFromText(text: string, baseUrl: string, resources: Resource[]): void {
    // Common URL patterns for media files
    const urlPatterns = [
      // Match URLs with .mp3 extension (including query parameters)
      /(https?:\/\/[^\s"'<>]+?\.mp3[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.mp4[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.wav[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.m4a[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.aac[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.flac[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.ogg[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.webm[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.mov[^\s"'<>]*)/gi,
      // Match URLs in quotes
      /"([^"]+?\.mp3[^"]*?)"/gi,
      /'([^']+?\.mp3[^']*?)'/gi,
      /"([^"]+?\.mp4[^"]*?)"/gi,
      /'([^']+?\.mp4[^']*?)'/gi,
      /"([^"]+?\.m4a[^"]*?)"/gi,
      /'([^']+?\.m4a[^']*?)'/gi,
      /"([^"]+?\.wav[^"]*?)"/gi,
      /'([^']+?\.wav[^']*?)'/gi,
      // Match URLs in JavaScript/JSON
      /(?:url|src|source)\s*[:=]\s*['"]([^'"]+?\.mp3[^'"]*?)['"]/gi,
      /(?:url|src|source)\s*[:=]\s*['"]([^'"]+?\.mp4[^'"]*?)['"]/gi,
      /(?:url|src|source)\s*[:=]\s*['"]([^'"]+?\.m4a[^'"]*?)['"]/gi,
      /(?:url|src|source)\s*[:=]\s*['"]([^'"]+?\.wav[^'"]*?)['"]/gi,
      /(?:url|src|source)\s*[:=]\s*['"]([^'"]+?\.aac[^'"]*?)['"]/gi,
      /(?:url|src|source)\s*[:=]\s*['"]([^'"]+?\.flac[^'"]*?)['"]/gi,
      // Match in URL functions
      /url\(['"]?([^'"()]+?\.mp3[^'"()]*?)['"]?\)/gi,
      /url\(['"]?([^'"()]+?\.mp4[^\'"()]*?)['"]?\)/gi,
      /url\(['"]?([^'"()]+?\.m4a[^'"()]*?)['"]?\)/gi,
      // Match generic URLs that might be media (look for common media domains or paths)
      /(https?:\/\/[^\s"'<>]*?\/media\/[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]*?\/audio\/[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]*?\/mp3\/[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]*?\/sound\/[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]*?\/uploads\/[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]*?\/music\/[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]*?\/songs\/[^\s"'<>]*)/gi,
      // Match JSON-like structures with URLs
      /(?:mp3|audio|url|src|source)[\"']?\s*:\s*[\"']([^\"']+?\.mp3[^\"']*?)[\"']/gi,
      /(?:mp4|video)[\"']?\s*:\s*[\"']([^\"']+?\.mp4[^\"']*?)[\"']/gi,
      // Match base64 data URLs (though we can't download them directly)
      /(data:audio\/[^;]+;base64,[^\s"'<>]+)/gi,
      // Match URLs without protocol (relative URLs with media extensions)
      /(\/[^\s"'<>]+?\.mp3[^\s"'<>]*)/gi,
      /(\/[^\s"'<>]+?\.mp4[^\s"'<>]*)/gi,
      /(\/[^\s"'<>]+?\.m4a[^\s"'<>]*)/gi,
    ];

    let totalFound = 0;
    let validUrls = 0;

    for (const pattern of urlPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        totalFound++;
        let url = match[1] || match[0];

        // Clean up the URL
        url = url.replace(/^['"(]+|['")]+$/g, '');

        if (this.isDownloadable(url)) {
          try {
            const absoluteUrl = new URL(url, baseUrl).href;
            const displayName = this.extractFilename(url);

            // Check if this URL already exists in resources
            const exists = resources.some(r => r.url === absoluteUrl);
            if (!exists) {
              validUrls++;
              if (this.DEBUG) {
                console.log(`Found media URL: ${absoluteUrl}`);
              }
              resources.push({
                url: absoluteUrl,
                displayName: displayName,
                type: this.getFileType(url)
              });
            }
          } catch (error) {
            // Invalid URL, skip it
            if (this.DEBUG) {
              console.debug('Invalid URL found:', url, error instanceof Error ? error.message : String(error));
            }
          }
        }
      }
    }

    if (this.DEBUG) {
      console.log(`extractUrlsFromText: Found ${totalFound} potential URLs, ${validUrls} valid unique URLs`);
    }
  }
}