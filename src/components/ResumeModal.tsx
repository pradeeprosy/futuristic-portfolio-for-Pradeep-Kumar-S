import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  FileText,
  ExternalLink,
  CheckCircle2,
  Image as ImageIcon,
  Mail,
} from 'lucide-react';
import { profileData } from '../data/profile';
import { certificatesData } from '../data/certificates';
import { soundFx } from '../utils/soundEffects';

interface ResumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

export const ResumeModal: React.FC<ResumeModalProps> = ({
  isOpen,
  onClose,
  onShowToast,
}) => {
  const [viewMode, setViewMode] = useState<'preview' | 'pdf'>('preview');

  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resumeFileName = profileData.contact.resumeFileName || 'Pradeep_Kumar_S_Resume.pdf';
  const resumeFileUrl = profileData.contact.resumeFileUrl || '/documents/Pradeep_Kumar_S_Resume.pdf';
  const previewImageUrl = '/documents/Pradeep_Kumar_S_Resume_preview.jpg';

  const handleDownloadClick = () => {
    soundFx.playGoldSuccess();
    const link = document.createElement('a');
    link.href = resumeFileUrl;
    link.download = resumeFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onShowToast('Resume PDF download started!');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-resume-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto glass-panel rounded-3xl border border-amber-500/35 p-5 sm:p-7 shadow-[0_0_60px_rgba(255,184,0,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 sm:top-5 sm:right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          aria-label="Close resume dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-start gap-3.5 pr-10 mb-4">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-amber-950/60 border border-amber-500/35 flex items-center justify-center text-amber-400 shadow-[0_0_15px_rgba(255,184,0,0.2)] shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h3 id="modal-resume-title" className="text-xl font-bold text-slate-100">
              Curriculum Vitae / Resume
            </h3>
            <p className="text-xs font-mono text-amber-400 mt-0.5">
              {profileData.fullName} ({profileData.preferredName} 👑)
            </p>
            <div className="inline-flex items-center gap-1.5 mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-950/70 text-emerald-300 border border-emerald-500/30">
              <CheckCircle2 className="w-3 h-3" />
              <span>Updated Dec 2026 • Includes {certificatesData.length} Verified Certificates</span>
            </div>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-2 mb-3">
          <button
            onClick={() => {
              soundFx.playHoverChime();
              setViewMode('preview');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-all ${
              viewMode === 'preview'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 font-semibold'
                : 'text-slate-400 hover:text-slate-200 border border-slate-800 hover:bg-white/5'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Preview</span>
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

        {/* Resume Preview Frame */}
        <div className="w-full rounded-2xl overflow-hidden border border-amber-500/25 bg-[#0a0804] mb-5 shadow-inner">
          {viewMode === 'pdf' ? (
            <iframe
              src={resumeFileUrl}
              title={`${profileData.fullName} Resume PDF`}
              className="w-full h-[55vh] sm:h-[60vh] bg-white"
            />
          ) : (
            <div className="flex items-center justify-center p-2 sm:p-4 bg-[radial-gradient(circle_at_center,rgba(255,184,0,0.08),transparent_70%)]">
              <img
                src={previewImageUrl}
                alt={`${profileData.fullName} Resume preview`}
                className="w-full max-w-[540px] max-h-[58vh] object-contain rounded-lg shadow-2xl border border-slate-200/20"
              />
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            onClick={handleDownloadClick}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 shadow-[0_0_20px_rgba(255,184,0,0.3)] transition-all"
          >
            <Download className="w-4 h-4" />
            <span>Download Resume PDF</span>
          </button>

          <a
            href={resumeFileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-medium text-amber-300 border border-amber-500/40 hover:bg-amber-500/10 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open PDF</span>
          </a>

          <a
            href={`mailto:${profileData.contact.email}?subject=Opportunity%20for%20Pradeep%20Kumar%20S`}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-medium text-slate-300 border border-slate-700 hover:border-amber-500/40 hover:text-amber-300 transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email Pradeep</span>
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
};
