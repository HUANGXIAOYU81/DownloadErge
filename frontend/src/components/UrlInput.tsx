import React, { useState } from 'react';
import axios from 'axios';

interface UrlInputProps {
  onAnalysisComplete: (data: any) => void;
  onLoading: (loading: boolean) => void;
}

const UrlInput: React.FC<UrlInputProps> = ({ onAnalysisComplete, onLoading }) => {
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setError('Please enter a URL');
      return;
    }

    // Basic URL validation
    try {
      new URL(url);
    } catch {
      setError('Invalid URL format');
      return;
    }

    setError(null);
    onLoading(true);

    try {
      const response = await axios.post('http://localhost:5002/api/analyze', { url });
      onAnalysisComplete(response.data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to analyze URL');
      onAnalysisComplete(null);
    } finally {
      onLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-4">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="url" className="block text-sm font-medium text-gray-700 mb-2">
            Enter webpage URL to analyze for downloadable resources:
          </label>
          <input
            type="text"
            id="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="w-full px-4 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
        {error && (
          <div className="text-red-600 text-sm">{error}</div>
        )}
        <button
          type="submit"
          className="px-6 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        >
          Analyze
        </button>
      </form>
    </div>
  );
};

export default UrlInput;