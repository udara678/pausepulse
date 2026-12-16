import React, { useEffect, useState } from 'react';
import {
  X,
  Scales,
  ShieldCheck,
  ArrowCounterClockwise,
  Heart,
  FileText,
} from '@phosphor-icons/react';
import type { IconProps } from '@phosphor-icons/react';
import { LEGAL_DOCUMENTS, LEGAL_INFO, LegalDocId } from '../config/legal';
import { IconBadge, IconTone } from './ui/IconBadge';

interface LegalModalProps {
  isOpen: boolean;
  initialDoc?: LegalDocId;
  onClose: () => void;
}

const DOC_META: Record<LegalDocId, { icon: React.ComponentType<IconProps>; tone: IconTone }> = {
  terms: { icon: Scales, tone: 'indigo' },
  privacy: { icon: ShieldCheck, tone: 'emerald' },
  refund: { icon: ArrowCounterClockwise, tone: 'amber' },
  disclaimer: { icon: Heart, tone: 'rose' },
};

const DOC_ORDER: LegalDocId[] = ['terms', 'privacy', 'refund', 'disclaimer'];

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  initialDoc = 'terms',
  onClose,
}) => {
  const [activeDoc, setActiveDoc] = useState<LegalDocId>(initialDoc);

  useEffect(() => {
    if (isOpen) {
      setActiveDoc(initialDoc);
    }
  }, [isOpen, initialDoc]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const doc = LEGAL_DOCUMENTS[activeDoc];
  const meta = DOC_META[activeDoc];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-3xl border border-[var(--border)] glass-modal text-[var(--text)] shadow-2xl overflow-hidden animate-in zoom-in-95">
        {/* Top Header */}
        <div className="p-5 pb-3 border-b border-[var(--border)] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <IconBadge icon={meta.icon} tone={meta.tone} size="md" />
            <div className="min-w-0">
              <h2 id="legal-modal-title" className="text-base font-black tracking-tight text-[var(--text)] truncate">
                {doc.title}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                {doc.summary} · Updated {LEGAL_INFO.lastUpdated}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal viewer"
            className="p-1.5 rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer shrink-0"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        {/* Document Switcher Tabs */}
        <div className="px-5 py-2.5 border-b border-[var(--border)]/60 flex items-center gap-1.5 flex-wrap shrink-0 bg-[var(--surface-2)]/40">
          {DOC_ORDER.map((id) => {
            const item = LEGAL_DOCUMENTS[id];
            const TabIcon = DOC_META[id].icon;
            const isSelected = activeDoc === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveDoc(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-[var(--accent)] text-[var(--accent-contrast)] border-[var(--accent)] shadow-xs'
                    : 'border-[var(--border)] glass-pill text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'
                }`}
              >
                <TabIcon size={14} weight={isSelected ? 'fill' : 'duotone'} />
                <span>{item.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs leading-relaxed">
          {doc.sections.map((section) => (
            <section key={section.heading} className="space-y-1.5">
              <h3 className="text-xs font-extrabold text-[var(--text)] tracking-tight">
                {section.heading}
              </h3>
              {section.body.map((paragraph, idx) => (
                <p key={idx} className="text-[var(--text-muted)]">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2 shrink-0 bg-[var(--surface-2)]/40">
          <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
            <FileText size={14} weight="duotone" className="text-[var(--accent)]" />
            <span>
              © {LEGAL_INFO.copyrightYear} {LEGAL_INFO.companyName} · Billing via {LEGAL_INFO.paymentProvider}
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[var(--accent)] hover:opacity-90 text-[var(--accent-contrast)] text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
