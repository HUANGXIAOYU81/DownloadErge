import axios from 'axios';

async function testAnalysis() {
  try {
    const response = await axios.post('http://localhost:5000/api/analyze', {
      url: 'https://example.com'
    });
    console.log('Response:', response.data);
  } catch (error: any) {
    console.error('Error:', error.message);
    if (error.response) {
      console.error('Response data:', error.response.data);
      console.error('Status:', error.response.status);
    }
  }
}

// Start server and test
import { exec } from 'child_process';
import { promisify } from 'util';
const execAsync = promisify(exec);

async function main() {
  // Start server in background
  const serverProcess = exec('npm run dev', { cwd: __dirname + '/..' });

  // Wait for server to start
  await new Promise(resolve => setTimeout(resolve, 3000));

  // Run test
  await testAnalysis();

  // Kill server
  serverProcess.kill();
}

main().catch(console.error);