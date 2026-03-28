import React, { useState } from 'react';

interface Resource {
  url: string;
  displayName: string;
  type: string;
}

interface ResourceImporterProps {
  onImportComplete: (resources: Resource[]) => void;
}

const ResourceImporter: React.FC<ResourceImporterProps> = ({ onImportComplete }) => {
  const [inputText, setInputText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  /**
   * Extract filename from URL (fallback when no filename provided)
   */
  const extractFilenameFromUrl = (url: string): string => {
    try {
      const pathname = new URL(url).pathname;
      const filename = pathname.split('/').pop() || 'unknown';
      return filename.split('?')[0].split('#')[0];
    } catch {
      const path = url.split('/').pop() || 'unknown';
      return path.split('?')[0].split('#')[0];
    }
  };

  /**
   * Determine file type from URL extension
   */
  const getFileType = (url: string): string => {
    const ext = url.split('.').pop()?.toLowerCase();
    if (!ext) return 'file';

    const audioExts = ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac'];
    const videoExts = ['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv'];
    const imageExts = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'];

    if (audioExts.includes(ext)) return 'audio';
    if (videoExts.includes(ext)) return 'video';
    if (imageExts.includes(ext)) return 'image';
    return 'file';
  };

  /**
   * Parse input text and extract resources
   */
  const parseResources = (): Resource[] => {
    if (!inputText.trim()) {
      return [];
    }

    const resources: Resource[] = [];
    const lines = inputText.trim().split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      // Find URL in the line (URL starts with http:// or https://)
      const urlMatch = line.match(/https?:\/\/[^\s]+/);
      if (!urlMatch) {
        console.warn(`Line ${i + 1}: No URL found - ${line}`);
        continue;
      }

      const url = urlMatch[0];
      const urlStartIndex = line.indexOf(url);
      const afterUrl = line.substring(urlStartIndex + url.length).trim();

      // Use provided filename or extract from URL
      const displayName = afterUrl || extractFilenameFromUrl(url);

      resources.push({
        url: url,
        displayName: displayName,
        type: getFileType(url)
      });
    }

    return resources;
  };

  const handleImport = () => {
    setError(null);
    setSuccessMessage(null);

    const resources = parseResources();

    if (resources.length === 0) {
      setError('No valid URLs found in the input. Please check the format.');
      return;
    }

    // Validate URLs
    const invalidUrls = resources.filter(r => {
      try {
        new URL(r.url);
        return false;
      } catch {
        return true;
      }
    });

    if (invalidUrls.length > 0) {
      setError(`Found ${invalidUrls.length} invalid URL(s). Please check the format.`);
      return;
    }

    // Pass resources to parent
    onImportComplete(resources);
    setSuccessMessage(`Successfully imported ${resources.length} resource(s)`);
    setInputText(''); // Clear input after successful import
  };

  const handleClear = () => {
    setInputText('');
    setError(null);
    setSuccessMessage(null);
  };

  return (
    <div className="max-w-2xl mx-auto p-4 bg-white rounded-lg shadow">
      <div className="mb-4">
        <h2 className="text-lg font-medium text-gray-900 mb-2">Import Resources from Text</h2>
        <p className="text-sm text-gray-600 mb-4">
          Paste URL list from 猫抓 (Catcher) in the format: <code className="bg-gray-100 px-1 rounded">https://example.com/file.mp3 Filename.mp3</code>
          <br />
          One resource per line. URLs should start with http:// or https://
        </p>

        <div className="mb-4">
          <label htmlFor="resourceInput" className="block text-sm font-medium text-gray-700 mb-2">
            URL List (one per line):
          </label>
          <textarea
            id="resourceInput"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="https://example.com/audio1.mp3 Audio File 1.mp3&#10;https://example.com/audio2.mp3 Audio File 2.mp3&#10;https://example.com/video1.mp4 Video File.mp4"
            rows={8}
            className="w-full px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
          />
        </div>

        <div className="flex space-x-4">
          <button
            onClick={handleImport}
            disabled={!inputText.trim()}
            className={`px-6 py-2 rounded-md font-medium ${
              !inputText.trim()
                ? 'bg-gray-300 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700'
            } text-white`}
          >
            Import Resources
          </button>
          <button
            onClick={handleClear}
            className="px-6 py-2 bg-gray-200 text-gray-800 font-medium rounded-md hover:bg-gray-300"
          >
            Clear
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 bg-red-100 text-red-700 rounded text-sm">
            {error}
          </div>
        )}

        {successMessage && (
          <div className="mt-4 p-3 bg-green-100 text-green-700 rounded text-sm">
            {successMessage}
          </div>
        )}

        <div className="mt-6 border-t pt-4">
          <h3 className="text-sm font-medium text-gray-700 mb-2">Format Examples:</h3>
          <div className="text-xs text-gray-600 space-y-1">
            <p><strong>Simple:</strong> <code className="bg-gray-100 px-1 rounded">https://example.com/song.mp3 My Song.mp3</code></p>
            <p><strong>With spaces in filename:</strong> <code className="bg-gray-100 px-1 rounded">https://example.com/song.mp3 My Favorite Song.mp3</code></p>
            <p><strong>No filename (extracted from URL):</strong> <code className="bg-gray-100 px-1 rounded">https://example.com/song.mp3</code></p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResourceImporter;