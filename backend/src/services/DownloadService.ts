import axios from 'axios';
import fs from 'fs';
import path from 'path';
import https from 'https';
import { FilenameService } from './FilenameService';

export interface DownloadItem {
  url: string;
  filename: string; // desired filename (already sanitized)
}

export interface DownloadResult {
  url: string;
  filename: string;
  success: boolean;
  error?: string;
  size?: number;
  path?: string;
}

export class DownloadService {
  /**
   * Download multiple files to a target directory.
   */
  static async downloadFiles(
    items: DownloadItem[],
    targetDir: string,
    concurrency = 3
  ): Promise<DownloadResult[]> {
    // Ensure target directory exists
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const results: DownloadResult[] = [];
    const queue = [...items];

    // Process queue with concurrency limit
    const workers = Array(concurrency).fill(null).map(async () => {
      while (queue.length > 0) {
        const item = queue.shift();
        if (!item) break;

        const result = await this.downloadSingleFile(item, targetDir);
        results.push(result);
      }
    });

    await Promise.all(workers);
    return results;
  }

  private static async downloadSingleFile(
    item: DownloadItem,
    targetDir: string
  ): Promise<DownloadResult> {
    const { url, filename } = item;
    const filepath = path.join(targetDir, filename);

    try {
      const config: any = {
        method: 'GET',
        url,
        responseType: 'stream',
        timeout: 30000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      };
      // Disable SSL verification for development (avoid self-signed cert errors)
      if (url.startsWith('https://')) {
        config.httpsAgent = new https.Agent({ rejectUnauthorized: false });
      }
      const response = await axios(config);

      // Write stream to file
      const writer = fs.createWriteStream(filepath);
      response.data.pipe(writer);

      await new Promise((resolve, reject) => {
        writer.on('finish', resolve);
        writer.on('error', reject);
        response.data.on('error', reject);
      });

      const stats = fs.statSync(filepath);
      return {
        url,
        filename,
        success: true,
        size: stats.size,
        path: filepath
      };
    } catch (error: any) {
      // Clean up potentially incomplete file
      if (fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }

      return {
        url,
        filename,
        success: false,
        error: error.message || 'Unknown error'
      };
    }
  }

  /**
   * Create a ZIP archive of downloaded files.
   */
  static createZipArchive(files: string[], zipPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const archiver = require('archiver');
      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => resolve());
      output.on('error', reject);

      archive.pipe(output);

      files.forEach(file => {
        const name = path.basename(file);
        archive.file(file, { name });
      });

      archive.finalize();
    });
  }
}