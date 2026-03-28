import express from 'express';
import { ResourceExtractor } from '../services/ResourceExtractor';
import { PuppeteerExtractor } from '../services/PuppeteerExtractor';
import { LittleBeanExtractor } from '../services/LittleBeanExtractor';

const router = express.Router();

router.post('/analyze', async (req, res) => {
  console.log('ANALYZE ROUTE CALLED!');
  try {
    const { url, usePuppeteer } = req.body;
    console.log(`Analyze request received: url=${url}, usePuppeteer=${usePuppeteer}`);

    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    // Basic URL validation
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      return res.status(400).json({ error: 'Invalid URL format' });
    }

    // For security, restrict to HTTP/HTTPS
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      return res.status(400).json({ error: 'Only HTTP and HTTPS URLs are allowed' });
    }

    // Optional: block localhost/private IPs (SSRF protection) - disabled for testing

    console.log(`Analyzing URL: ${url}, usePuppeteer: ${usePuppeteer || false}`);

    // Check if this is a littlebean.baobaobooks.com URL
    const urlLower = url.toLowerCase();
    const isLittleBean = urlLower.includes('littlebean');
    console.log(`URL detection: isLittleBean=${isLittleBean}, url=${url}, urlLower=${urlLower}, includes littlebean=${urlLower.includes('littlebean')}`);

    let resources;
    if (isLittleBean) {
      console.log('Detected littlebean.baobaobooks.com URL, using LittleBeanExtractor...');
      console.log('LittleBeanExtractor class available:', typeof LittleBeanExtractor);
      try {
        resources = await LittleBeanExtractor.extract(url);
        console.log(`LittleBeanExtractor returned ${resources.length} resources`);
      } catch (error) {
        console.error('LittleBeanExtractor failed:', error);
        throw error;
      }
    } else if (usePuppeteer) {
      resources = await PuppeteerExtractor.extract(url);
    } else {
      resources = await ResourceExtractor.extract(url);

      // If no resources found with regular extractor, try puppeteer as fallback
      if (resources.length === 0) {
        console.log('No resources found with regular extractor, trying Puppeteer...');
        try {
          const puppeteerResources = await PuppeteerExtractor.extract(url);
          resources = puppeteerResources;
        } catch (puppeteerError) {
          console.error('Puppeteer fallback failed:', puppeteerError);
          // Keep the empty resources from regular extractor
        }
      }
    }

    res.json({
      url,
      resources,
      count: resources.length,
      method: isLittleBean ? 'littlebean' : (usePuppeteer ? 'puppeteer' : (resources.length > 0 ? 'regular' : 'none'))
    });
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({
      error: 'Failed to analyze the webpage',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

export default router;