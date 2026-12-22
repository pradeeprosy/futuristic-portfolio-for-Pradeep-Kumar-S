import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  ExternalLink,
  Award,
  Building2,
  Calendar,
  Copy,
  Check,
  FileText,
  Image as ImageIcon,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type { CertificateItem } from '../types';
import { soundFx } from '../utils/soundEffects';

interface CertificateModalProps {
  certificate: CertificateItem | null;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  certificate,
  onClose,
  onShowToast,
}) => {
  const [copiedId, setCopiedId] = useState(false);
  const [viewMode, setViewMode] = useState<'image' | 'pdf'>(
    certificate?.fileType === 'pdf' && !certificate?.previewUrl ? 'pdf' : 'image'
  );

  useEffect(() => {
    if (!certificate) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [certificate, onClose]);

  if (!certificate) return null;

  const handleCopyId = () => {
    if (!certificate.credentialId || !navigator.clipboard) return;
    navigator.clipboard.writeText(certificate.credentialId);
    setCopiedId(true);
    soundFx.playGoldSuccess();
    onShowToast(`Credential ID copied: ${certificate.credentialId}`);
    setTimeout(() => setCopiedId(false), 2500);
  };

  const downloadFilename = `${certificate.id}.${certificate.fileUrl.split('.').pop() || 'pdf'}`;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-certificate-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto glass-panel rounded-3xl border border-amber-500/35 p-5 sm:p-8 shadow-[0_0_60px_rgba(255,184,0,0.2)] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 z-10"
          aria-label="Close certificate preview"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-start gap-3.5 sm:gap-4 pr-10 mb-5">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0 text-amber-400 shadow-[0_0_15px_rgba(255,184,0,0.2)]">
            <Award className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-950/75 text-amber-300 border border-amber-500/30">
                {certificate.category}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-medium bg-orange-950/70 text-orange-300 border border-orange-500/30">
                {certificate.credentialType}
              </span>
              {certificate.featured && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-yellow-500/20 text-yellow-300 border border-yellow-400/40">
                  <ShieldCheck className="w-3 h-3" />
                  Featured
                </span>
              )}
            </div>
            <h3
              id="modal-certificate-title"
              className="text-xl sm:text-2xl font-extrabold text-slate-100 leading-tight"
            >
              {certificate.title}
            </h3>
            <p className="text-xs sm:text-sm font-mono text-amber-400 mt-0.5">
              {certificate.subtitle}
            </p>
          </div>
        </div>

        {/* Toggle between Image Preview and Embedded PDF (for PDF certificates with preview image) */}
        {certificate.fileType === 'pdf' && certificate.previewUrl && (
          <div className="flex items-center gap-2 mb-3">
            <button
              onClick={() => {
                soundFx.playHoverChime();
                setViewMode('image');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
                viewMode === 'image'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 border border-slate-800 hover:bg-white/5'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Preview Image</span>
            </button>
            <button
              onClick={() => {
                soundFx.playHoverChime();
                setViewMode('pdf');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
                viewMode === 'pdf'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 font-semibold'
                  : 'text-slate-400 hover:text-slate-200 border border-slate-800 hover:bg-white/5'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Original PDF</span>
            </button>
          </div>
        )}

        {/* Certificate Viewer Frame */}
        <div className="relative w-full rounded-2xl overflow-hidden border border-amber-500/25 bg-[#0a0804] mb-6 shadow-inner">
          {viewMode === 'pdf' && certificate.fileType === 'pdf' ? (
            <iframe
              src={certificate.fileUrl}
              title={certificate.title}
              className="w-full h-[55vh] sm:h-[62vh] bg-white"
            />
          ) : (
            <div className="flex items-center justify-center p-2 sm:p-4 bg-[radial-gradient(circle_at_center,rgba(255,184,0,0.08),transparent_70%)]">
              <img
                src={certificate.previewUrl}
                alt={`${certificate.title} certificate issued by ${certificate.issuer}`}
                className="w-full max-h-[60vh] object-contain rounded-xl shadow-2xl"
              />
            </div>
          )}
        </div>

        {/* Verified Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 flex items-center gap-1 mb-1">
              <Building2 className="w-3 h-3" /> Issuing Organization
            </span>
            <p className="text-xs text-slate-200 font-medium leading-snug">{certificate.issuer}</p>
            {certificate.partner && (
              <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{certificate.partner}</p>
            )}
          </div>

          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800">
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 flex items-center gap-1 mb-1">
              <Calendar className="w-3 h-3" /> Date / Period
            </span>
            <p className="text-xs text-slate-200 font-medium">{certificate.eventPeriod}</p>
            {certificate.issuedOn && (
              <p className="text-[11px] text-slate-400 mt-0.5">Issued: {certificate.issuedOn}</p>
            )}
          </div>

          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 sm:col-span-2 lg:col-span-1">
            <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 flex items-center gap-1 mb-1">
              <UserCheck className="w-3 h-3" /> Recipient &amp; Credential ID
            </span>
            <p className="text-xs text-slate-200 font-medium">{certificate.recipientName}</p>
            {certificate.credentialId ? (
              <button
                onClick={handleCopyId}
                className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono text-amber-300 hover:text-yellow-200 transition-colors"
                title="Click to copy Credential ID"
              >
                <span className="truncate max-w-[180px]">{certificate.credentialId}</span>
                {copiedId ? (
                  <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                ) : (
                  <Copy className="w-3 h-3 shrink-0" />
                )}
              </button>
            ) : (
              <p className="text-[11px] text-slate-400 mt-0.5 font-mono">Verified digital copy</p>
            )}
          </div>
        </div>

        {/* Description & Tags */}
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-4">
          {certificate.description}
        </p>

        <div className="flex flex-wrap gap-1.5 mb-6">
          {certificate.tags.map((tag) => (
            <span
              key={tag}
              className="px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-900 border border-slate-800 text-amber-300/90"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            Authentic document provided directly by {certificate.recipientName}
          </span>

          <div className="flex items-center gap-2.5">
            <a
              href={certificate.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium border border-amber-500/40 text-amber-300 hover:bg-amber-500/10 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Original</span>
            </a>

            <a
              href={certificate.fileUrl}
              download={downloadFilename}
              onClick={() => soundFx.playGoldSuccess()}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 shadow-[0_0_18px_rgba(255,184,0,0.3)] transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
