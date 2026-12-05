import React from 'react';

interface CitationRefProps {
  id: number;
  onSelectCitation: (id: number) => void;
  label?: string;
}

export const CitationRef: React.FC<CitationRefProps> = ({
  id,
  onSelectCitation,
  label,
}) => {
  return (
    <button
      type="button"
      onClick={() => onSelectCitation(id)}
      title={`View regulatory source [${id}]`}
      aria-label={`View regulatory source citation ${id}`}
      className="inline-flex items-center font-mono text-[11px] font-medium text-teal-700 hover:text-teal-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors cursor-pointer align-baseline ml-0.5"
    >
      [{label ?? id}]
    </button>
  );
};
