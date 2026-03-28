import puppeteer, { Browser, Page } from 'puppeteer';
import { Resource } from './ResourceExtractor';

export class PuppeteerExtractor {
  private static DEBUG = true;
  private static browser: Browser | null = null;

  /**
   * Initialize Puppeteer browser (singleton)
   */
  private static async getBrowser(): Promise<Browser> {
    if (!this.browser) {
      if (this.DEBUG) {
        console.log('Launching Puppeteer browser...');
      }
      this.browser = await puppeteer.launch({
        headless: true, // Use headless mode
        executablePath: process.platform === 'win32'
          ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
          : process.platform === 'darwin'
          ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
          : undefined,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--disable-gpu',
          '--window-size=1920,1080'
        ]
      });
    }
    return this.browser;
  }

  /**
   * Close the browser (call when done)
   */
  static async closeBrowser(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Extract resources using Puppeteer to execute JavaScript
   */
  static async extract(url: string): Promise<Resource[]> {
    let page: Page | null = null;
    try {
      const browser = await this.getBrowser();
      page = await browser.newPage();

      // Set user agent to mimic real browser
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

      // Listen for network requests to capture media files
      const resources: Resource[] = [];

      // Intercept network requests to find media files
      await page.setRequestInterception(true);
      page.on('request', (request) => {
        // Continue all requests
        request.continue();
      });

      // Capture responses for media files
      page.on('response', async (response) => {
        const requestUrl = response.url();
        const contentType = response.headers()['content-type'];

        // Check if this is a media file
        if (this.isMediaUrl(requestUrl) || this.isMediaContentType(contentType)) {
          const status = response.status();
          if (status >= 200 && status < 300) {
            // Try to get filename from content-disposition header
            const contentDisposition = response.headers()['content-disposition'];
            let displayName = this.extractFilenameFromUrl(requestUrl);

            if (contentDisposition && contentDisposition.includes('filename=')) {
              const match = contentDisposition.match(/filename=(["']?)(.*?)\1/i);
              if (match && match[2]) {
                displayName = decodeURIComponent(match[2]);
              }
            }

            const resource: Resource = {
              url: requestUrl,
              displayName: displayName,
              type: this.getFileType(requestUrl, contentType),
              size: 0 // We don't know the size yet
            };

            // Check for duplicates
            if (!resources.some(r => r.url === requestUrl)) {
              resources.push(resource);
              if (this.DEBUG) {
                console.log(`Puppeteer captured media: ${resource.type} - ${resource.displayName} - ${requestUrl}`);
              }
            }
          }
        }
      });

      if (this.DEBUG) {
        console.log(`Puppeteer navigating to: ${url}`);
      }

      // Navigate to the page and wait for network to be idle
      await page.goto(url, {
        waitUntil: 'networkidle2', // Wait for network to be mostly idle
        timeout: 30000
      });

      // Wait a bit more for dynamic content to load
      await new Promise(resolve => setTimeout(resolve, 5000));

      // Also extract resources from the page DOM (in case they're in HTML but not loaded via network)
      const htmlContent = await page.content();
      await this.extractFromHtml(htmlContent, new URL(url).origin, resources);

      if (this.DEBUG) {
        console.log(`Puppeteer found ${resources.length} resources`);
      }

      return resources;
    } catch (error) {
      console.error('Puppeteer extraction error:', error);
      throw new Error(`Puppeteer extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      if (page) {
        await page.close();
      }
    }
  }

  /**
   * Extract resources from HTML content (similar to ResourceExtractor but simplified)
   */
  private static async extractFromHtml(html: string, baseUrl: string, resources: Resource[]): Promise<void> {
    // Simple regex-based extraction for media URLs in HTML
    const mediaPatterns = [
      /(https?:\/\/[^\s"'<>]+?\.mp3[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.mp4[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.m4a[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.wav[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.aac[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.flac[^\s"'<>]*)/gi,
      /"([^"]+?\.mp3[^"]*?)"/gi,
      /'([^']+?\.mp3[^']*?)'/gi,
      /(?:src|href)=['"]([^'"]+?\.mp3[^'"]*?)['"]/gi,
    ];

    for (const pattern of mediaPatterns) {
      let match;
      while ((match = pattern.exec(html)) !== null) {
        let url = match[1] || match[0];
        url = url.replace(/^['"(]+|['")]+$/g, '');

        if (this.isMediaUrl(url)) {
          try {
            const absoluteUrl = new URL(url, baseUrl).href;
            const displayName = this.extractFilenameFromUrl(url);

            if (!resources.some(r => r.url === absoluteUrl)) {
              resources.push({
                url: absoluteUrl,
                displayName: displayName,
                type: this.getFileType(url),
                size: 0
              });
            }
          } catch (error) {
            // Invalid URL, skip
          }
        }
      }
    }
  }

  /**
   * Check if URL is a media file
   */
  private static isMediaUrl(url: string): boolean {
    const extensions = ['.mp3', '.mp4', '.m4a', '.wav', '.aac', '.flac', '.ogg', '.webm', '.mov', '.avi'];
    return extensions.some(ext => url.toLowerCase().includes(ext));
  }

  /**
   * Check if content type is media
   */
  private static isMediaContentType(contentType: string | undefined): boolean {
    if (!contentType) return false;
    return contentType.includes('audio/') ||
           contentType.includes('video/') ||
           contentType.includes('application/octet-stream');
  }

  /**
   * Extract filename from URL
   */
  private static extractFilenameFromUrl(url: string): string {
    try {
      const pathname = new URL(url).pathname;
      const filename = pathname.split('/').pop() || 'unknown';
      return filename.split('?')[0].split('#')[0];
    } catch {
      const path = url.split('/').pop() || 'unknown';
      return path.split('?')[0].split('#')[0];
    }
  }

  /**
   * Get file type from URL or content type
   */
  private static getFileType(url: string, contentType?: string): string {
    // First try content type
    if (contentType) {
      if (contentType.includes('audio/')) return 'audio';
      if (contentType.includes('video/')) return 'video';
      if (contentType.includes('image/')) return 'image';
    }

    // Fall back to extension
    const ext = url.split('.').pop()?.toLowerCase();
    if (!ext) return 'file';

    const audioExts = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'];
    const videoExts = ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv'];
    const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'];

    if (audioExts.includes(ext)) return 'audio';
    if (videoExts.includes(ext)) return 'video';
    if (imageExts.includes(ext)) return 'image';
    return 'file';
  }
}