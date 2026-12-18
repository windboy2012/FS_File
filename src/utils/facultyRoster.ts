import type { FacultyMember } from '../types/drive';
import { validateBscuEmail } from '../services/driveApi';

const STORAGE_KEY_PREFIX = 'bscu_faculty_roster_v1_';

export function loadFacultyRoster(ownerEmail: string): FacultyMember[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${ownerEmail.toLowerCase()}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FacultyMember =>
        typeof item?.email === 'string' &&
        item.email.toLowerCase().endsWith('@bscu.ac.kr')
    );
  } catch {
    return [];
  }
}

export function saveFacultyRoster(ownerEmail: string, members: FacultyMember[]): void {
  try {
    localStorage.setItem(
      `${STORAGE_KEY_PREFIX}${ownerEmail.toLowerCase()}`,
      JSON.stringify(members)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function addFacultyMemberToRoster(
  ownerEmail: string,
  member: Omit<FacultyMember, 'addedAt'>
): FacultyMember[] {
  const validEmail = validateBscuEmail(member.email);
  const current = loadFacultyRoster(ownerEmail);
  const existingIdx = current.findIndex((m) => m.email.toLowerCase() === validEmail);
  const nextItem: FacultyMember = {
    email: validEmail,
    name: member.name.trim() || validEmail.split('@')[0],
    department: member.department.trim(),
    defaultRole: member.defaultRole,
    addedAt: new Date().toISOString(),
  };

  const next =
    existingIdx >= 0
      ? current.map((m, idx) => (idx === existingIdx ? nextItem : m))
      : [nextItem, ...current];

  saveFacultyRoster(ownerEmail, next);
  return next;
}

export function removeFacultyMemberFromRoster(
  ownerEmail: string,
  targetEmail: string
): FacultyMember[] {
  const current = loadFacultyRoster(ownerEmail);
  const next = current.filter(
    (m) => m.email.toLowerCase() !== targetEmail.toLowerCase()
  );
  saveFacultyRoster(ownerEmail, next);
  return next;
}

export function formatBytes(bytesStr?: string): string {
  if (!bytesStr) return '—';
  const bytes = Number(bytesStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}.${m}.${day} ${hh}:${mm}`;
}
