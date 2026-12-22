import React, { useState } from 'react';
import {
  Award,
  Sparkles,
  Calendar,
  Building2,
  ZoomIn,
  Download,
  ShieldCheck,
  Briefcase,
  Trophy,
  BookOpen,
  HeartHandshake,
  FileText,
} from 'lucide-react';
import { certificatesData } from '../data/certificates';
import type { CertificateCategory, CertificateItem } from '../types';
import { CertificateModal } from '../components/CertificateModal';
import { soundFx } from '../utils/soundEffects';

interface CertificatesSectionProps {
  onShowToast: (msg: string) => void;
}

export const CertificatesSection: React.FC<CertificatesSectionProps> = ({ onShowToast }) => {
  const [selectedCategory, setSelectedCategory] = useState<CertificateCategory>('All');
  const [activeCertificate, setActiveCertificate] = useState<CertificateItem | null>(null);

  const categories: CertificateCategory[] = [
    'All',
    'Internships',
    'Hackathons',
    'Technical & Courses',
    'Social Impact',
  ];

  const getCategoryCount = (cat: CertificateCategory) => {
    if (cat === 'All') return certificatesData.length;
    return certificatesData.filter((c) => c.category === cat).length;
  };

  const getCategoryBadgeStyle = (cat: CertificateItem['category']) => {
    switch (cat) {
      case 'Internships':
        return 'bg-amber-950/80 text-amber-300 border-amber-400/40';
      case 'Hackathons':
        return 'bg-orange-950/80 text-orange-300 border-orange-400/40';
      case 'Technical & Courses':
        return 'bg-yellow-950/80 text-yellow-300 border-yellow-400/40';
      case 'Social Impact':
        return 'bg-emerald-950/80 text-emerald-300 border-emerald-400/35';
    }
  };

  const getCategoryIcon = (cat: CertificateItem['category']) => {
    switch (cat) {
      case 'Internships':
        return <Briefcase className="w-3.5 h-3.5 text-amber-400" />;
      case 'Hackathons':
        return <Trophy className="w-3.5 h-3.5 text-orange-400" />;
      case 'Technical & Courses':
        return <BookOpen className="w-3.5 h-3.5 text-yellow-400" />;
      case 'Social Impact':
        return <HeartHandshake className="w-3.5 h-3.5 text-emerald-400" />;
    }
  };

  const filteredCertificates = certificatesData.filter(
    (cert) => selectedCategory === 'All' || cert.category === selectedCategory
  );

  const stats = [
    { label: 'Credentials', value: certificatesData.length, icon: Award },
    { label: 'Internship', value: getCategoryCount('Internships'), icon: Briefcase },
    { label: 'Hackathons', value: getCategoryCount('Hackathons'), icon: Trophy },
    { label: 'Courses', value: getCategoryCount('Technical & Courses'), icon: BookOpen },
  ];

  return (
    <section id="certificates" className="relative py-24 scroll-mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col items-center text-center space-y-3 mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono text-amber-500 dark:text-amber-400 border border-amber-500/20 bg-amber-950/20">
            <Sparkles className="w-3.5 h-3.5" />
            <span>05 // VERIFIED CREDENTIALS</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Certificates &amp;{' '}
            <span className="bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-500 bg-clip-text text-transparent">
              Achievements
            </span>
          </h2>
          <p className="text-slate-600 dark:text-slate-400 max-w-2xl text-sm sm:text-base">
            Authentic certificates across international virtual internships, national technical boot camps, hackathons, coursework, and civic initiatives.
          </p>
        </div>

        {/* Dynamic Verified Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-10">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="glass-card rounded-2xl p-4 border border-amber-500/15 flex items-center gap-3.5"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 leading-none">
                    {stat.value}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 truncate">
                    {stat.label}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex justify-center mb-10">
          <div
            className="flex flex-wrap justify-center items-center gap-1.5 p-1.5 rounded-2xl glass-panel border border-slate-800"
            role="tablist"
            aria-label="Filter certificates by category"
          >
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat;
              const count = getCategoryCount(cat);
              return (
                <button
                  key={cat}
                  onClick={() => {
                    soundFx.playHoverChime();
                    setSelectedCategory(cat);
                  }}
                  role="tab"
                  aria-selected={isSelected}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                    isSelected
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 shadow-[0_0_12px_rgba(255,184,0,0.2)] font-semibold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <span>{cat}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      isSelected
                        ? 'bg-amber-400/20 text-amber-200'
                        : 'bg-slate-800/80 text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Certificates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {filteredCertificates.map((cert) => (
            <article
              key={cert.id}
              className="glass-card rounded-3xl overflow-hidden border border-slate-800/90 hover:border-amber-500/45 flex flex-col justify-between group transition-all duration-300 hover:shadow-[0_0_30px_rgba(255,184,0,0.14)]"
            >
              {/* Preview Thumbnail */}
              <button
                type="button"
                onClick={() => {
                  soundFx.playModalOpen();
                  setActiveCertificate(cert);
                }}
                className="relative w-full aspect-[4/3] bg-[#0b0905] overflow-hidden border-b border-slate-800/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer"
                aria-label={`Inspect ${cert.title} certificate`}
              >
                <div className="w-full h-full flex items-center justify-center p-3 bg-[radial-gradient(circle_at_center,rgba(255,184,0,0.08),transparent_72%)]">
                  {cert.previewUrl ? (
                    <img
                      src={cert.previewUrl}
                      alt={`${cert.title} certificate`}
                      loading="lazy"
                      className="w-full h-full object-contain rounded-lg transition-transform duration-500 group-hover:scale-[1.03] shadow-lg"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center px-4 gap-2">
                      <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-400">
                        <FileText className="w-7 h-7" />
                      </div>
                      <span className="text-xs font-mono text-amber-300 font-semibold uppercase tracking-wider">
                        PDF Certificate
                      </span>
                      <span className="text-[11px] text-slate-400 line-clamp-2 max-w-[200px]">
                        {cert.title}
                      </span>
                    </div>
                  )}
                </div>

                {/* Featured Ribbon Badge */}
                {cert.featured && (
                  <div className="absolute top-3 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#0a0804]/90 text-amber-300 border border-amber-400/50 backdrop-blur-sm shadow-md">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Featured</span>
                  </div>
                )}

                {/* Hover Overlay */}
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                  <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold bg-amber-400 text-slate-950 shadow-[0_0_20px_rgba(255,184,0,0.5)] transform translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Inspect Certificate</span>
                  </span>
                </div>
              </button>

              {/* Card Details */}
              <div className="p-5 sm:p-6 flex flex-col flex-1 justify-between">
                <div>
                  {/* Category & Date */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono border ${getCategoryBadgeStyle(
                        cert.category
                      )}`}
                    >
                      {getCategoryIcon(cert.category)}
                      <span>{cert.category}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 shrink-0">
                      <Calendar className="w-3 h-3 text-amber-500/80" />
                      {cert.dateLabel}
                    </span>
                  </div>

                  {/* Title & Subtitle */}
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-amber-500 dark:group-hover:text-amber-300 transition-colors leading-snug">
                    {cert.title}
                  </h3>
                  <p className="text-xs font-mono text-amber-600 dark:text-amber-400/90 mt-1">
                    {cert.subtitle}
                  </p>

                  {/* Issuer */}
                  <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400 mt-3">
                    <Building2 className="w-3.5 h-3.5 text-orange-400 shrink-0 mt-0.5" />
                    <span className="line-clamp-2 leading-snug">
                      {cert.issuer}
                      {cert.partner ? ` • ${cert.partner}` : ''}
                    </span>
                  </div>
                </div>

                {/* Footer: Credential ID & Actions */}
                <div className="mt-5 pt-4 border-t border-slate-800/70">
                  {cert.credentialId && (
                    <div className="mb-3 flex items-center justify-between text-[10px] font-mono text-slate-400 bg-slate-900/60 border border-slate-800/80 px-2.5 py-1.5 rounded-lg">
                      <span className="text-slate-500 uppercase">ID</span>
                      <span className="text-amber-300/90 truncate ml-2">{cert.credentialId}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        soundFx.playModalOpen();
                        setActiveCertificate(cert);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:border-amber-400 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>View Certificate</span>
                    </button>

                    <a
                      href={cert.fileUrl}
                      download={`${cert.id}.${cert.fileUrl.split('.').pop() || 'pdf'}`}
                      onClick={() => soundFx.playGoldSuccess()}
                      className="p-2 rounded-xl text-slate-400 hover:text-amber-400 border border-slate-800 hover:border-amber-500/35 bg-slate-900/50 transition-colors"
                      title={`Download ${cert.title}`}
                      aria-label={`Download ${cert.title}`}
                    >
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Lightbox Modal */}
        <CertificateModal
          key={activeCertificate?.id ?? 'none'}
          certificate={activeCertificate}
          onClose={() => setActiveCertificate(null)}
          onShowToast={onShowToast}
        />
      </div>
    </section>
  );
};
