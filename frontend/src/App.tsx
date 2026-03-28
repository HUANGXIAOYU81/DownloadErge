import React, { useState } from 'react';
import axios from 'axios';
import UrlInput from './components/UrlInput';
import ResourceImporter from './components/ResourceImporter';
import ResourceList from './components/ResourceList';
import './App.css';

interface Resource {
  url: string;
  displayName: string;
  type: string;
  size?: number;
}

function App() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'analyze' | 'import'>('analyze');

  const handleAnalysisComplete = (data: any) => {
    if (data && data.resources) {
      setResources(data.resources);
      setMessage(`Found ${data.resources.length} resources`);
    } else {
      setResources([]);
      setMessage('No resources found');
    }
  };

  const handleImportComplete = (importedResources: Resource[]) => {
    if (importedResources.length > 0) {
      setResources(importedResources);
      setMessage(`Imported ${importedResources.length} resource(s)`);
    } else {
      setResources([]);
      setMessage('No valid resources found in import');
    }
  };

  const handleDownload = async () => {
    if (selectedUrls.length === 0) {
      setMessage('Please select at least one resource to download');
      return;
    }

    const selectedResources = resources.filter(r => selectedUrls.includes(r.url));
    const payload = selectedResources.map(r => ({
      url: r.url,
      filename: r.displayName
    }));

    setDownloading(true);
    setMessage(null);

    try {
      const response = await axios.post('http://localhost:5002/api/download', {
        resources: payload
      }, {
        responseType: 'blob'
      });

      // Create download link for the blob
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'downloads.zip');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setMessage(`Successfully downloaded ${selectedUrls.length} file(s)`);
    } catch (err: any) {
      console.error('Download error:', err);
      setMessage(err.response?.data?.error || 'Download failed');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto py-6 px-4">
          <h1 className="text-3xl font-bold text-gray-900">
            Web Resource Sniffer & Downloader
          </h1>
          <p className="mt-2 text-gray-600">
            Discover downloadable resources from webpages or import resources from 猫抓 (Catcher) for batch download
          </p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-6 px-4">
        {/* Tab navigation */}
        <div className="mb-8">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              <button
                onClick={() => setActiveTab('analyze')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'analyze'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Analyze Webpage
              </button>
              <button
                onClick={() => setActiveTab('import')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'import'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Import from 猫抓
              </button>
            </nav>
          </div>
        </div>

        {/* Tab content */}
        {activeTab === 'analyze' && (
          <>
            <UrlInput
              onAnalysisComplete={handleAnalysisComplete}
              onLoading={setLoading}
            />
            {loading && (
              <div className="text-center py-8">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <p className="mt-2 text-gray-600">Analyzing webpage...</p>
              </div>
            )}
          </>
        )}

        {activeTab === 'import' && (
          <ResourceImporter
            onImportComplete={handleImportComplete}
          />
        )}

        {!loading && resources.length > 0 && (
          <div className="mt-8 bg-white rounded-lg shadow p-6">
            <ResourceList
              resources={resources}
              onSelectionChange={setSelectedUrls}
            />
            <div className="mt-6 flex justify-end">
              <button
                onClick={handleDownload}
                disabled={selectedUrls.length === 0 || downloading}
                className={`px-6 py-3 rounded-md font-medium ${selectedUrls.length === 0 || downloading
                    ? 'bg-gray-300 cursor-not-allowed'
                    : 'bg-green-600 hover:bg-green-700'
                  } text-white`}
              >
                {downloading ? 'Downloading...' : `Download Selected (${selectedUrls.length})`}
              </button>
            </div>
          </div>
        )}

        {message && (
          <div className={`mt-4 p-4 rounded ${message.includes('failed') || message.includes('error') ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
            {message}
          </div>
        )}
      </main>

      <footer className="mt-12 border-t pt-6 text-center text-gray-500 text-sm">
        <p>This tool extracts downloadable resources from webpages and downloads them with proper filenames.</p>
        <p className="mt-2">Please respect website terms of service and robots.txt.</p>
      </footer>
    </div>
  );
}

export default App;
