import axios from 'axios';
import { Resource } from './ResourceExtractor';
import puppeteer, { Browser, Page } from 'puppeteer';

export class LittleBeanExtractor {
  private static DEBUG = true;
  private static browser: Browser | null = null;

  /**
   * Initialize Puppeteer browser (singleton)
   */
  private static async getBrowser(): Promise<Browser> {
    if (!this.browser) {
      if (this.DEBUG) {
        console.log('Launching Puppeteer browser for LittleBean extraction...');
      }
      this.browser = await puppeteer.launch({
        headless: true,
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
   * Extract resources from littlebean.baobaobooks.com using API
   */
  static async extract(url: string): Promise<Resource[]> {
    let page: Page | null = null;
    try {
      const browser = await this.getBrowser();
      page = await browser.newPage();

      // Capture console logs from browser
      page.on('console', msg => {
        if (this.DEBUG) {
          console.log(`LittleBean (browser console): ${msg.text()}`);
        }
      });

      // Set user agent to mimic real browser
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

      // Extract query parameter from URL
      const urlObj = new URL(url);
      const qParam = urlObj.searchParams.get('q');

      if (!qParam) {
        throw new Error('No "q" parameter found in URL');
      }

      if (this.DEBUG) {
        console.log(`LittleBean: Extracting with q=${qParam}`);
      }

      // Set up response interception to capture API calls
      const apiResponses: any[] = [];

      await page.setRequestInterception(true);
      page.on('request', request => {
        request.continue();
      });

      page.on('response', async response => {
        const requestUrl = response.url();

        // Check if this is the resources API
        if (requestUrl.includes('/resources?q=')) {
          if (this.DEBUG) {
            console.log(`LittleBean: Detected API call: ${requestUrl}, status: ${response.status()}`);
          }

          try {
            const responseText = await response.text();
            if (this.DEBUG) {
              console.log(`LittleBean: API response length: ${responseText.length}, first 200 chars: ${responseText.substring(0, 200)}`);
            }

            if (response.status() >= 200 && response.status() < 300) {
              try {
                const jsonData = JSON.parse(responseText);
                apiResponses.push(jsonData);
                if (this.DEBUG) {
                  console.log('LittleBean: Successfully parsed JSON response');
                }
              } catch (jsonError) {
                if (this.DEBUG) {
                  console.log('LittleBean: Response is not JSON, might be HTML');
                }
              }
            }
          } catch (error) {
            console.error('LittleBean: Error reading API response:', error);
          }
        }
      });

      // Navigate to the page and wait for API calls
      if (this.DEBUG) {
        console.log(`LittleBean: Navigating to ${url}...`);
      }

      await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: 30000
      });

      // Wait for page to fully load and potential API calls
      if (this.DEBUG) {
        console.log('LittleBean: Waiting for page load and API calls...');
      }
      await new Promise(resolve => setTimeout(resolve, 10000));

      if (apiResponses.length === 0) {
        if (this.DEBUG) {
          console.log('LittleBean: No API responses captured, the page might not call the API automatically.');
          console.log('LittleBean: You may need to manually extract resources from the page HTML or JavaScript.');
        }

        // Fallback: Try to extract resources from page content
        const pageContent = await page.content();
        const fallbackResources = this.extractResourcesFromPageContent(pageContent, qParam);
        if (fallbackResources.length > 0) {
          if (this.DEBUG) {
            console.log(`LittleBean: Extracted ${fallbackResources.length} resources from page content as fallback`);
          }
          return fallbackResources;
        }
      }

      if (apiResponses.length === 0) {
        throw new Error('No API responses captured from the page');
      }

      // Use the first API response
      const apiResponse = apiResponses[0];

      if (this.DEBUG) {
        console.log('LittleBean: API response:', JSON.stringify(apiResponse, null, 2).substring(0, 1000));
      }

      // Parse the API response and extract resources
      const resources = this.parseApiResponse(apiResponse, qParam);

      if (this.DEBUG) {
        console.log(`LittleBean: Extracted ${resources.length} resources`);
        resources.forEach((r, i) => {
          console.log(`  ${i + 1}. ${r.displayName} - ${r.url}`);
        });
      }

      return resources;
    } catch (error) {
      console.error('LittleBean extraction error:', error);
      throw new Error(`LittleBean extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      if (page) {
        await page.close();
      }
    }
  }

  /**
   * Parse API response and convert to Resource array
   */
  private static parseApiResponse(apiResponse: any, qParam: string): Resource[] {
    const resources: Resource[] = [];

    // Try different possible response structures
    if (Array.isArray(apiResponse)) {
      // If response is an array directly
      apiResponse.forEach((item, index) => {
        const resource = this.extractResourceFromItem(item, index, qParam);
        if (resource) {
          resources.push(resource);
        }
      });
    } else if (apiResponse.data && Array.isArray(apiResponse.data)) {
      // If response has data array
      apiResponse.data.forEach((item: any, index: number) => {
        const resource = this.extractResourceFromItem(item, index, qParam);
        if (resource) {
          resources.push(resource);
        }
      });
    } else if (apiResponse.list && Array.isArray(apiResponse.list)) {
      // If response has list array
      apiResponse.list.forEach((item: any, index: number) => {
        const resource = this.extractResourceFromItem(item, index, qParam);
        if (resource) {
          resources.push(resource);
        }
      });
    } else if (apiResponse.resources && Array.isArray(apiResponse.resources)) {
      // If response has resources array
      apiResponse.resources.forEach((item: any, index: number) => {
        const resource = this.extractResourceFromItem(item, index, qParam);
        if (resource) {
          resources.push(resource);
        }
      });
    } else {
      // Try to find any array in the response
      for (const key in apiResponse) {
        if (Array.isArray(apiResponse[key])) {
          apiResponse[key].forEach((item: any, index: number) => {
            const resource = this.extractResourceFromItem(item, index, qParam);
            if (resource) {
              resources.push(resource);
            }
          });
          break;
        }
      }
    }

    // If no resources found with array structure, try to extract URLs from the entire response
    if (resources.length === 0) {
      const jsonString = JSON.stringify(apiResponse);
      this.extractUrlsFromJson(jsonString, resources, qParam);
    }

    return resources;
  }

  /**
   * Extract a single resource from API item
   */
  private static extractResourceFromItem(item: any, index: number, qParam: string): Resource | null {
    try {
      // Try different possible field names for URL
      let url = item.resource_url || item.url || item.mp3_url || item.audio_url || item.src || item.link;

      // If URL is relative, make it absolute
      if (url && !url.startsWith('http')) {
        url = `https://littlebean.baobaobooks.com${url.startsWith('/') ? '' : '/'}${url}`;
      }

      if (!url) {
        // Try to find URL in nested objects
        for (const key in item) {
          const value = item[key];
          if (typeof value === 'string' && (value.includes('.mp3') || value.includes('.m4a') || value.includes('.wav'))) {
            url = value;
            break;
          }
        }
      }

      if (!url) {
        return null;
      }

      // Try different possible field names for display name
      let displayName = item.resource_name || item.name || item.title || item.filename || `资源${index + 1}`;

      // Clean up display name
      displayName = displayName.trim();

      // Remove dot between number and Chinese name to avoid file type confusion
      // Example: "001.小手拍拍" -> "001小手拍拍"
      // Pattern: starts with digits, then a dot, then any characters
      const dotPattern = /^(\d+)\.(.+)$/;
      const match = displayName.match(dotPattern);
      if (match) {
        const numberPart = match[1];
        const namePart = match[2];
        displayName = numberPart + namePart;
      }

      // Determine file type
      const type = this.getFileType(url);

      // Add file extension to displayName if missing
      const urlLower = url.toLowerCase();
      const audioExtensions = ['.mp3', '.m4a', '.wav', '.ogg', '.aac', '.flac'];
      const videoExtensions = ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm', '.mkv'];
      const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];

      let extension = '';
      for (const ext of audioExtensions) {
        if (urlLower.includes(ext)) {
          extension = ext;
          break;
        }
      }
      if (!extension) {
        for (const ext of videoExtensions) {
          if (urlLower.includes(ext)) {
            extension = ext;
            break;
          }
        }
      }
      if (!extension) {
        for (const ext of imageExtensions) {
          if (urlLower.includes(ext)) {
            extension = ext;
            break;
          }
        }
      }

      // If we found an extension and displayName doesn't already have it, add it
      if (extension && !displayName.toLowerCase().endsWith(extension)) {
        displayName += extension;
      }

      return {
        url,
        displayName,
        type,
        size: item.size || item.file_size || 0
      };
    } catch (error) {
      console.error('Error extracting resource from item:', error);
      return null;
    }
  }

  /**
   * Extract resources from page content when API is not available
   */
  private static extractResourcesFromPageContent(htmlContent: string, qParam: string): Resource[] {
    const resources: Resource[] = [];

    // Look for JSON data in script tags
    const scriptPattern = /<script[^>]*>([\s\S]*?)<\/script>/gi;
    let match;
    while ((match = scriptPattern.exec(htmlContent)) !== null) {
      const scriptContent = match[1];

      // Look for JSON-like structures
      const jsonPatterns = [
        /resources\s*:\s*(\[.*?\])/i,
        /resourceList\s*:\s*(\[.*?\])/i,
        /data\s*:\s*(\[.*?\])/i,
        /list\s*:\s*(\[.*?\])/i,
        /=\s*(\[.*?\])\s*;/i
      ];

      for (const pattern of jsonPatterns) {
        const jsonMatch = pattern.exec(scriptContent);
        if (jsonMatch) {
          try {
            const jsonStr = jsonMatch[1];
            const jsonData = JSON.parse(jsonStr);
            const extracted = this.parseApiResponse(jsonData, qParam);
            resources.push(...extracted);
          } catch (error) {
            // Not valid JSON, continue
          }
        }
      }

      // Look for URLs directly in script content
      const urlPatterns = [
        /(https?:\/\/[^\s"'<>]+?\.mp3[^\s"'<>]*)/gi,
        /(https?:\/\/[^\s"'<>]+?\.m4a[^\s"'<>]*)/gi,
        /"([^"]+?\.mp3[^"]*?)"/gi,
        /'([^']+?\.mp3[^']*?)'/gi,
      ];

      for (const pattern of urlPatterns) {
        let urlMatch;
        while ((urlMatch = pattern.exec(scriptContent)) !== null) {
          let url = urlMatch[1] || urlMatch[0];
          url = url.replace(/^['"(]+|['")]+$/g, '');

          if (url && !resources.some(r => r.url === url)) {
            const displayName = this.extractFilenameFromUrl(url);
            const type = this.getFileType(url);

            resources.push({
              url,
              displayName: `${resources.length + 1} ${displayName}`,
              type,
              size: 0
            });
          }
        }
      }
    }

    return resources;
  }

  /**
   * Extract URLs from JSON string (fallback method)
   */
  private static extractUrlsFromJson(jsonString: string, resources: Resource[], qParam: string): void {
    // Look for MP3 URLs in the JSON
    const mp3Patterns = [
      /"([^"]+?\.mp3[^"]*?)"/gi,
      /'([^']+?\.mp3[^']*?)'/gi,
      /(https?:\/\/[^\s"'<>]+?\.mp3[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.m4a[^\s"'<>]*)/gi,
      /(https?:\/\/[^\s"'<>]+?\.wav[^\s"'<>]*)/gi,
    ];

    const seenUrls = new Set<string>();

    for (const pattern of mp3Patterns) {
      let match;
      while ((match = pattern.exec(jsonString)) !== null) {
        let url = match[1] || match[0];
        url = url.replace(/^['"(]+|['")]+$/g, '');

        if (url && !seenUrls.has(url)) {
          seenUrls.add(url);

          // Make URL absolute if relative
          if (!url.startsWith('http')) {
            url = `https://littlebean.baobaobooks.com${url.startsWith('/') ? '' : '/'}${url}`;
          }

          const displayName = this.extractFilenameFromUrl(url);
          const type = this.getFileType(url);

          resources.push({
            url,
            displayName: `${resources.length + 1} ${displayName}`,
            type,
            size: 0
          });
        }
      }
    }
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
   * Get file type from URL
   */
  private static getFileType(url: string): string {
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