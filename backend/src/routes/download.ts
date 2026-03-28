import express from 'express';
import fs from 'fs';
import path from 'path';
import { FilenameService } from '../services/FilenameService';
import { DownloadService, DownloadItem } from '../services/DownloadService';

const router = express.Router();

router.post('/download', async (req, res) => {
  try {
    const { resources } = req.body;

    if (!Array.isArray(resources) || resources.length === 0) {
      return res.status(400).json({ error: 'Resources array is required and must not be empty' });
    }

    // Validate each resource
    const downloadItems: DownloadItem[] = [];
    for (const resource of resources) {
      if (!resource.url || !resource.filename) {
        return res.status(400).json({ error: 'Each resource must have url and filename' });
      }

      // Sanitize filename
      const sanitizedFilename = FilenameService.sanitize(resource.filename);
      downloadItems.push({
        url: resource.url,
        filename: sanitizedFilename
      });
    }

    // Create a unique session directory
    const sessionId = Date.now().toString(36) + Math.random().toString(36).substring(2);
    const downloadDir = path.join(__dirname, '../../downloads', sessionId);

    // Download files
    console.log(`Downloading ${downloadItems.length} files to ${downloadDir}`);
    const results = await DownloadService.downloadFiles(downloadItems, downloadDir, 3);

    // Count successes
    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);

    if (successful.length === 0) {
      return res.status(500).json({
        error: 'All downloads failed',
        results
      });
    }

    // Create ZIP archive
    const zipPath = path.join(downloadDir, 'downloads.zip');
    const successfulFiles = successful.map(r => r.path!).filter(Boolean);
    await DownloadService.createZipArchive(successfulFiles, zipPath);

    // Send ZIP file
    res.download(zipPath, 'downloads.zip', (err) => {
      // Clean up temporary files after sending (optional)
      // For now, keep them for debugging
      if (err) {
        console.error('Error sending ZIP file:', err);
      }
    });

  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({
      error: 'Download failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;