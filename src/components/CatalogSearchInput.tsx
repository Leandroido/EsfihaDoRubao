import { Search, X } from 'lucide-react';

interface CatalogSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  className?: string;
}

/** Campo de busca controlado com ícone de lupa e botão rápido para limpar o termo digitado. */
export function CatalogSearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = 'mt-3',
}: CatalogSearchInputProps) {
  return (
    <div className={`relative w-full min-w-0 ${className}`}>
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#78716C]" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="min-h-[42px] w-full rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] pr-9 pl-9 text-sm text-[#1E1916] placeholder:text-[#78716C] focus:border-[#B73116] focus:bg-white focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Limpar busca"
          title="Limpar busca"
          className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#78716C] transition-colors hover:bg-[#EAE8E1] hover:text-[#1E1916]"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
