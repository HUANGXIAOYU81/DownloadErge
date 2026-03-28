const puppeteer = require('puppeteer');

async function testPuppeteer() {
  let browser;
  try {
    console.log('Launching browser...');
    browser = await puppeteer.launch({
      headless: true,
      executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();

    // Capture all network requests
    const allRequests = [];
    page.on('request', (request) => {
      const url = request.url();
      allRequests.push(url);
    });

    // Capture all responses
    const allResponses = [];
    page.on('response', (response) => {
      const url = response.url();
      const status = response.status();
      const contentType = response.headers()['content-type'] || '';
      allResponses.push({ url, status, contentType });
    });

    const url = 'https://littlebean.baobaobooks.com/h5/cloud?q=WyJMY2dBIiwiUmx4TCJd';
    console.log(`Navigating to ${url}...`);

    await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: 30000
    });

    console.log('Waiting for additional content...');
    await new Promise(resolve => setTimeout(resolve, 10000));

    // Get page content
    const content = await page.content();
    console.log(`Page content length: ${content.length}`);

    // Look for MP3 URLs in content
    const mp3Patterns = [
      /(https?:\/\/[^\s"'<>]+?\.mp3[^\s"'<>]*)/gi,
      /"([^"]+?\.mp3[^"]*?)"/gi,
      /'([^']+?\.mp3[^']*?)'/gi,
    ];

    const foundUrls = new Set();
    for (const pattern of mp3Patterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        let url = match[1] || match[0];
        url = url.replace(/^['"(]+|['")]+$/g, '');
        foundUrls.add(url);
      }
    }

    console.log('\n=== Found URLs in page content ===');
    foundUrls.forEach(url => console.log(url));

    console.log('\n=== All network requests (first 50) ===');
    allRequests.slice(0, 50).forEach(url => console.log(url));

    console.log('\n=== All responses with audio/video content types ===');
    const mediaResponses = allResponses.filter(r =>
      r.contentType.includes('audio/') ||
      r.contentType.includes('video/') ||
      r.url.includes('.mp3') ||
      r.url.includes('.m4a') ||
      r.url.includes('.mp4')
    );
    mediaResponses.forEach(r => console.log(`${r.status} ${r.contentType} - ${r.url}`));

    console.log(`\nTotal requests: ${allRequests.length}`);
    console.log(`Total responses: ${allResponses.length}`);
    console.log(`Media responses: ${mediaResponses.length}`);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    if (browser) {
      await browser.close();
      console.log('Browser closed.');
    }
  }
}

testPuppeteer();