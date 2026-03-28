import React, { useState, useEffect } from 'react';

interface Resource {
  url: string;
  displayName: string;
  type: string;
  size?: number;
}

interface ResourceListProps {
  resources: Resource[];
  onSelectionChange: (selectedUrls: string[]) => void;
}

const ResourceList: React.FC<ResourceListProps> = ({ resources, onSelectionChange }) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Reset selection when resources change
  useEffect(() => {
    setSelected(new Set());
  }, [resources]);

  // Notify parent of selection changes
  useEffect(() => {
    onSelectionChange(Array.from(selected));
  }, [selected, onSelectionChange]);

  const handleSelectAll = () => {
    if (selected.size === resources.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(resources.map(r => r.url)));
    }
  };

  const handleSelectOne = (url: string) => {
    const newSelected = new Set(selected);
    if (newSelected.has(url)) {
      newSelected.delete(url);
    } else {
      newSelected.add(url);
    }
    setSelected(newSelected);
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'Unknown';
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'audio': return '🎵';
      case 'video': return '🎬';
      case 'image': return '🖼️';
      case 'document': return '📄';
      default: return '📎';
    }
  };

  if (resources.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        No downloadable resources found on this page.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">
          Found {resources.length} resource{resources.length !== 1 ? 's' : ''}
        </h2>
        <button
          onClick={handleSelectAll}
          className="px-4 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded border"
        >
          {selected.size === resources.length ? 'Deselect All' : 'Select All'}
        </button>
      </div>
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              <input
                type="checkbox"
                checked={selected.size === resources.length && resources.length > 0}
                onChange={handleSelectAll}
                className="rounded"
              />
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Name
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Type
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              Size
            </th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              URL
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {resources.map((resource) => (
            <tr key={resource.url} className="hover:bg-gray-50">
              <td className="px-4 py-3 whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={selected.has(resource.url)}
                  onChange={() => handleSelectOne(resource.url)}
                  className="rounded"
                />
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center">
                  <span className="mr-2">{getTypeIcon(resource.type)}</span>
                  <span className="font-medium truncate max-w-xs" title={resource.displayName}>
                    {resource.displayName}
                  </span>
                </div>
              </td>
              <td className="px-4 py-3">
                <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">
                  {resource.type}
                </span>
              </td>
              <td className="px-4 py-3 text-sm text-gray-500">
                {formatFileSize(resource.size)}
              </td>
              <td className="px-4 py-3">
                <a
                  href={resource.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline truncate max-w-xs block"
                  title={resource.url}
                >
                  {resource.url}
                </a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 text-sm text-gray-600">
        {selected.size} resource{selected.size !== 1 ? 's' : ''} selected
      </div>
    </div>
  );
};

export default ResourceList;