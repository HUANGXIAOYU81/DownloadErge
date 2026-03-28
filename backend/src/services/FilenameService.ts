import path from 'path';

export class FilenameService {
  /**
   * Sanitize a filename: remove invalid characters, limit length, ensure safe extension.
   */
  static sanitize(filename: string, maxLength = 255): string {
    if (!filename || filename.trim().length === 0) {
      return 'unknown';
    }

    // Remove control characters, special path characters
    let sanitized = filename.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_');

    // Replace multiple underscores with a single one
    sanitized = sanitized.replace(/_+/g, '_');

    // Trim leading/trailing dots and spaces
    sanitized = sanitized.trim().replace(/^\.+|\.+$/g, '');

    // Limit length
    if (sanitized.length > maxLength) {
      const ext = path.extname(sanitized);
      const nameWithoutExt = sanitized.slice(0, maxLength - ext.length);
      sanitized = nameWithoutExt + ext;
    }

    // Ensure we have at least one character
    if (sanitized.length === 0) {
      sanitized = 'unknown';
    }

    return sanitized;
  }

  /**
   * Generate a unique filename within a directory (avoid overwrites).
   */
  static generateUniqueFilename(directory: string, desiredFilename: string): string {
    const sanitized = this.sanitize(desiredFilename);
    const ext = path.extname(sanitized);
    const base = path.basename(sanitized, ext);

    let counter = 1;
    let candidate = sanitized;

    while (this.fileExists(path.join(directory, candidate))) {
      candidate = `${base}_${counter}${ext}`;
      counter++;
    }

    return candidate;
  }

  /**
   * Check if a file already exists (synchronous, for simplicity).
   */
  private static fileExists(filepath: string): boolean {
    try {
      const fs = require('fs');
      return fs.existsSync(filepath);
    } catch {
      return false;
    }
  }

  /**
   * Extract filename from URL and sanitize it.
   */
  static filenameFromUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname;
      const filename = path.basename(pathname) || 'unknown';
      return this.sanitize(filename);
    } catch {
      return 'unknown';
    }
  }
}