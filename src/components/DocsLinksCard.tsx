import { useState } from 'react';
import { BookOpen, Map as MapIcon } from 'lucide-react';
import manualMd from '../../MANUAL_USUARIO.md?raw';
import mapaMd from '../../MAPA_TECNICO.md?raw';
import { DocsModal } from './DocsModal';

type DocKey = 'manual' | 'mapa';

const DOC_META: Record<DocKey, { title: string; content: string }> = {
  manual: { title: 'Manual do Usuário', content: manualMd },
  mapa: { title: 'Mapa Técnico', content: mapaMd },
};

/** Card em Configurações com links para abrir o Manual do Usuário e o Mapa Técnico no próprio app. */
export function DocsLinksCard() {
  const [openDoc, setOpenDoc] = useState<DocKey | null>(null);
  const current = openDoc ? DOC_META[openDoc] : null;

  return (
    <section className="w-full max-w-full min-w-0 rounded-2xl border border-[#E6E2DC] bg-white p-3.5 sm:p-5">
      <h2 className="text-base font-bold text-[#1E1916]">Documentação</h2>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setOpenDoc('manual')}
          className="flex min-h-[48px] items-center gap-3 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-4 py-2.5 text-left text-sm font-semibold text-[#1E1916] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE]"
        >
          <BookOpen className="h-4 w-4 shrink-0 text-[#B73116]" />
          <span>Manual do Usuário</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenDoc('mapa')}
          className="flex min-h-[48px] items-center gap-3 rounded-xl border border-[#E6E2DC] bg-[#FAF9F6] px-4 py-2.5 text-left text-sm font-semibold text-[#1E1916] transition-colors hover:border-[#B73116] hover:bg-[#FDF2EE]"
        >
          <MapIcon className="h-4 w-4 shrink-0 text-[#B73116]" />
          <span>Mapa Técnico</span>
        </button>
      </div>

      <DocsModal
        open={Boolean(current)}
        title={current?.title ?? ''}
        markdown={current?.content ?? ''}
        onClose={() => setOpenDoc(null)}
      />
    </section>
  );
}
