import type { CertificateItem } from '../types';
import rawCertificates from './certificates.json';

/**
 * Editable Certificates & Credentials Data
 * ----------------------------------------
 * Edit `src/data/certificates.json` directly OR use the visual form at `/#/admin`
 * to upload certificate files and publish straight to GitHub & Vercel.
 */
export const certificatesData: CertificateItem[] = rawCertificates as CertificateItem[];
