import { ALLOWED_DOMAIN } from './auth';
import type {
  DriveComment,
  DriveFileItem,
  DrivePermission,
  DriveRevision,
  FileFormatCategory,
  ShareRole,
} from '../types/drive';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const ROOT_FOLDER_NAME = 'BSCU_교수공유자료실';

export const FILE_FIELDS =
  'id,name,mimeType,size,modifiedTime,createdTime,webViewLink,webContentLink,parents,shared,ownedByMe,capabilities(canEdit,canShare,canDelete,canTrash,canComment),owners(displayName,emailAddress,photoLink),lastModifyingUser(displayName,emailAddress,photoLink),description,appProperties';

export class DriveAuthError extends Error {
  constructor(message = 'Google Drive 인증이 만료되었습니다. 다시 로그인해 주세요.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export class DriveApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
  }
}

async function driveFetch(
  url: string,
  token: string,
  init: RequestInit = {}
): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new DriveAuthError();
  }

  if (!res.ok) {
    let errMsg = `Drive 요청 실패 (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error?.message) {
        errMsg = data.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new DriveApiError(errMsg, res.status);
  }

  return res;
}

export const SUPPORTED_EXTENSIONS = [
  '.hwp',
  '.hwpx',
  '.pdf',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
] as const;

export function isSupportedUploadFile(filename: string): boolean {
  const lower = filename.toLowerCase();
  return SUPPORTED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function getFileFormatCategory(
  file: Pick<DriveFileItem, 'name' | 'mimeType'>
): Exclude<FileFormatCategory, 'all'> | 'folder' | 'other' {
  if (file.mimeType === 'application/vnd.google-apps.folder') return 'folder';

  const name = file.name.toLowerCase();
  const mime = file.mimeType.toLowerCase();

  if (name.endsWith('.hwp') || name.endsWith('.hwpx') || mime.includes('hwp') || mime.includes('haansoft')) {
    return 'hwp';
  }
  if (name.endsWith('.pdf') || mime === 'application/pdf') {
    return 'pdf';
  }
  if (
    mime === 'application/vnd.google-apps.spreadsheet' ||
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    name.endsWith('.xlsx') ||
    name.endsWith('.xls')
  ) {
    return 'excel';
  }
  if (
    mime === 'application/vnd.google-apps.presentation' ||
    mime.includes('presentation') ||
    mime.includes('powerpoint') ||
    name.endsWith('.pptx') ||
    name.endsWith('.ppt')
  ) {
    return 'ppt';
  }
  return 'other';
}

export function isGoogleNativeCollaborativeFile(mimeType: string): boolean {
  return (
    mimeType === 'application/vnd.google-apps.spreadsheet' ||
    mimeType === 'application/vnd.google-apps.presentation' ||
    mimeType === 'application/vnd.google-apps.document'
  );
}

export function getFormatLabel(file: Pick<DriveFileItem, 'name' | 'mimeType'>): string {
  const cat = getFileFormatCategory(file);
  if (cat === 'folder') return '폴더';
  if (cat === 'hwp') return file.name.toLowerCase().endsWith('.hwpx') ? 'HWPX' : 'HWP';
  if (cat === 'pdf') return 'PDF';
  if (cat === 'excel') {
    return file.mimeType === 'application/vnd.google-apps.spreadsheet'
      ? 'Google Sheets (실시간)'
      : 'Excel';
  }
  if (cat === 'ppt') {
    return file.mimeType === 'application/vnd.google-apps.presentation'
      ? 'Google Slides (실시간)'
      : 'PowerPoint';
  }
  return '문서';
}

export function validateBscuEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  const emailPattern = /^[^\s@]+@bscu\.ac\.kr$/;
  if (!emailPattern.test(normalized)) {
    throw new Error(`학교 이메일(${ALLOWED_DOMAIN}) 형식만 지정할 수 있습니다: ${email}`);
  }
  return normalized;
}

const PUBLIC_URL_STORAGE_KEY = 'bscu_public_app_url_v1';

export function isPrivateDevOrigin(): boolean {
  return window.location.hostname.startsWith('ais-dev-');
}

export function getSavedPublicAppUrl(): string {
  try {
    return localStorage.getItem(PUBLIC_URL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function savePublicAppUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, '');
  try {
    if (trimmed) {
      localStorage.setItem(PUBLIC_URL_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(PUBLIC_URL_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
  return trimmed;
}

export function getShareBaseUrl(): string {
  if (isPrivateDevOrigin()) {
    const saved = getSavedPublicAppUrl();
    if (saved) return saved;
  }
  return window.location.origin + window.location.pathname;
}

export function buildAppDeepLink(type: 'file' | 'folder', id: string): string {
  const base = getShareBaseUrl();
  const url = new URL(base);
  url.searchParams.set(type === 'folder' ? 'folderId' : 'fileId', id);
  return url.toString();
}

export function buildGmailComposeUrl(
  toEmails: string[],
  subject: string,
  body: string
): string {
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: toEmails.join(','),
    su: subject,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export async function getFileById(
  token: string,
  fileId: string
): Promise<DriveFileItem> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${encodeURIComponent(fileId)}?supportsAllDrives=true&fields=${FILE_FIELDS}`,
    token
  );
  return res.json();
}

export async function ensureRootFolder(token: string): Promise<DriveFileItem> {
  const q = encodeURIComponent(
    `name = '${ROOT_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const res = await driveFetch(
    `${DRIVE_API}/files?q=${q}&fields=files(${FILE_FIELDS})&orderBy=createdTime asc`,
    token
  );
  const data = await res.json();
  if (data.files && data.files.length > 0) {
    return data.files[0];
  }

  const createRes = await driveFetch(`${DRIVE_API}/files?fields=${FILE_FIELDS}`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: ROOT_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
      description: 'BSCU 지정 교수진 전용 HWP·PDF·Excel·PPT 공동 작업 자료실',
    }),
  });
  return createRes.json();
}

export async function createSubFolder(
  token: string,
  name: string,
  parentId: string
): Promise<DriveFileItem> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('폴더 이름을 입력해 주세요.');
  const res = await driveFetch(`${DRIVE_API}/files?fields=${FILE_FIELDS}`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: trimmed,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    }),
  });
  return res.json();
}

export async function listFolderContents(
  token: string,
  folderId: string
): Promise<{ folders: DriveFileItem[]; files: DriveFileItem[] }> {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const res = await driveFetch(
    `${DRIVE_API}/files?q=${q}&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(${FILE_FIELDS})&orderBy=folder,modifiedTime desc&pageSize=100`,
    token
  );
  const data = await res.json();
  const items: DriveFileItem[] = data.files || [];
  const folders = items.filter(
    (item) => item.mimeType === 'application/vnd.google-apps.folder'
  );
  const files = items.filter((item) => {
    if (item.mimeType === 'application/vnd.google-apps.folder') return false;
    const cat = getFileFormatCategory(item);
    return cat !== 'other';
  });
  return { folders, files };
}

export async function listSharedFacultyItems(
  token: string
): Promise<{ folders: DriveFileItem[]; files: DriveFileItem[] }> {
  const q = encodeURIComponent(`sharedWithMe = true and trashed = false`);
  const res = await driveFetch(
    `${DRIVE_API}/files?q=${q}&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(${FILE_FIELDS})&orderBy=modifiedTime desc&pageSize=100`,
    token
  );
  const data = await res.json();
  const items: DriveFileItem[] = data.files || [];
  const folders = items.filter(
    (item) => item.mimeType === 'application/vnd.google-apps.folder'
  );
  const files = items.filter((item) => {
    if (item.mimeType === 'application/vnd.google-apps.folder') return false;
    return getFileFormatCategory(item) !== 'other';
  });
  return { folders, files };
}

export async function listRecentFacultyFiles(token: string): Promise<DriveFileItem[]> {
  const q = encodeURIComponent(
    `trashed = false and mimeType != 'application/vnd.google-apps.folder'`
  );
  const res = await driveFetch(
    `${DRIVE_API}/files?q=${q}&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(${FILE_FIELDS})&orderBy=modifiedTime desc&pageSize=80`,
    token
  );
  const data = await res.json();
  const items: DriveFileItem[] = data.files || [];
  return items.filter((item) => getFileFormatCategory(item) !== 'other');
}

export interface UploadFileOptions {
  parentId: string;
  convertForLiveCoEdit: boolean;
  courseName?: string;
  description?: string;
  designatedProfessors: Array<{ email: string; role: ShareRole }>;
  sendNotification?: boolean;
}

export async function uploadFacultyFile(
  token: string,
  file: File,
  options: UploadFileOptions
): Promise<{ uploaded: DriveFileItem; permissionErrors: string[] }> {
  if (!isSupportedUploadFile(file.name)) {
    throw new Error('지원되는 파일 형식(HWP, HWPX, PDF, XLS/XLSX, PPT/PPTX)만 업로드할 수 있습니다.');
  }

  const lower = file.name.toLowerCase();
  let targetMimeType: string | undefined;
  let targetName = file.name;

  if (options.convertForLiveCoEdit) {
    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      targetMimeType = 'application/vnd.google-apps.spreadsheet';
      targetName = file.name.replace(/\.(xlsx|xls)$/i, '');
    } else if (lower.endsWith('.pptx') || lower.endsWith('.ppt')) {
      targetMimeType = 'application/vnd.google-apps.presentation';
      targetName = file.name.replace(/\.(pptx|ppt)$/i, '');
    }
  }

  const metadata: Record<string, unknown> = {
    name: targetName,
    parents: [options.parentId],
  };

  if (targetMimeType) {
    metadata.mimeType = targetMimeType;
  }
  if (options.description?.trim()) {
    metadata.description = options.description.trim();
  }
  if (options.courseName?.trim()) {
    metadata.appProperties = {
      courseName: options.courseName.trim(),
    };
  }

  const boundary = `bscu_drive_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadataPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n`;

  const contentType = file.type || 'application/octet-stream';
  const fileHeaderPart =
    `--${boundary}\r\n` +
    `Content-Type: ${contentType}\r\n\r\n`;
  const closingPart = `\r\n--${boundary}--`;

  const fileBuffer = await file.arrayBuffer();
  const multipartBlob = new Blob(
    [metadataPart, fileHeaderPart, fileBuffer, closingPart],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const res = await driveFetch(
    `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=${FILE_FIELDS}`,
    token,
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBlob,
    }
  );

  const uploaded: DriveFileItem = await res.json();
  const permissionErrors: string[] = [];
  const appLink = buildAppDeepLink('file', uploaded.id);

  for (const prof of options.designatedProfessors) {
    try {
      const validEmail = validateBscuEmail(prof.email);
      const roleLabel = prof.role === 'writer' ? '공동 수정 가능' : '열람 전용';
      await addPermission(
        token,
        uploaded.id,
        validEmail,
        prof.role,
        options.sendNotification ?? false,
        `[BSCU 교수 자료 허브] '${uploaded.name}'${
          options.courseName ? ` (${options.courseName})` : ''
        } 자료에 ${roleLabel} 권한이 부여되었습니다.\n\n▶ 자료 허브에서 바로 열기: ${appLink}`
      );
    } catch (err) {
      permissionErrors.push(
        `${prof.email}: ${err instanceof Error ? err.message : '권한 부여 실패'}`
      );
    }
  }

  return { uploaded, permissionErrors };
}

export async function uploadNewFileVersion(
  token: string,
  fileId: string,
  file: File,
  clearLock = true
): Promise<DriveFileItem> {
  const buffer = await file.arrayBuffer();
  const res = await driveFetch(
    `${DRIVE_UPLOAD_API}/files/${fileId}?uploadType=media&fields=${FILE_FIELDS}`,
    token,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': file.type || 'application/octet-stream',
      },
      body: buffer,
    }
  );

  let updated: DriveFileItem = await res.json();

  if (clearLock) {
    updated = await setFileEditLock(token, fileId, null);
  }
  return updated;
}

export async function setFileEditLock(
  token: string,
  fileId: string,
  lock: { email: string; name: string } | null
): Promise<DriveFileItem> {
  const appProperties = lock
    ? {
        lockedByEmail: lock.email,
        lockedByName: lock.name,
        lockedAt: new Date().toISOString(),
      }
    : {
        lockedByEmail: null,
        lockedByName: null,
        lockedAt: null,
      };

  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}?fields=${FILE_FIELDS}`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appProperties }),
    }
  );
  return res.json();
}

export async function updateFileDetails(
  token: string,
  fileId: string,
  payload: { name?: string; description?: string; courseName?: string }
): Promise<DriveFileItem> {
  const body: Record<string, unknown> = {};
  if (payload.name !== undefined) body.name = payload.name.trim();
  if (payload.description !== undefined) body.description = payload.description.trim();
  if (payload.courseName !== undefined) {
    body.appProperties = {
      courseName: payload.courseName.trim() || null,
    };
  }

  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}?fields=${FILE_FIELDS}`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
  return res.json();
}

export async function trashDriveFile(token: string, fileId: string): Promise<void> {
  await driveFetch(`${DRIVE_API}/files/${fileId}`, token, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trashed: true }),
  });
}

export async function downloadDriveFile(token: string, file: DriveFileItem): Promise<void> {
  let url = `${DRIVE_API}/files/${file.id}?alt=media`;
  let downloadName = file.name;

  if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
    const exportMime =
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    url = `${DRIVE_API}/files/${file.id}/export?mimeType=${encodeURIComponent(exportMime)}`;
    if (!downloadName.toLowerCase().endsWith('.xlsx')) downloadName += '.xlsx';
  } else if (file.mimeType === 'application/vnd.google-apps.presentation') {
    const exportMime =
      'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    url = `${DRIVE_API}/files/${file.id}/export?mimeType=${encodeURIComponent(exportMime)}`;
    if (!downloadName.toLowerCase().endsWith('.pptx')) downloadName += '.pptx';
  } else if (file.mimeType === 'application/vnd.google-apps.document') {
    const exportMime =
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    url = `${DRIVE_API}/files/${file.id}/export?mimeType=${encodeURIComponent(exportMime)}`;
    if (!downloadName.toLowerCase().endsWith('.docx')) downloadName += '.docx';
  }

  const res = await driveFetch(url, token);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = downloadName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function listPermissions(
  token: string,
  fileId: string
): Promise<DrivePermission[]> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}/permissions?supportsAllDrives=true&fields=permissions(id,type,emailAddress,displayName,role,photoLink)`,
    token
  );
  const data = await res.json();
  return data.permissions || [];
}

export async function addPermission(
  token: string,
  fileId: string,
  email: string,
  role: ShareRole,
  sendNotificationEmail = false,
  emailMessage?: string
): Promise<DrivePermission> {
  const validEmail = validateBscuEmail(email);
  const params = new URLSearchParams({
    supportsAllDrives: 'true',
    sendNotificationEmail: String(sendNotificationEmail),
    fields: 'id,type,emailAddress,displayName,role,photoLink',
  });
  if (sendNotificationEmail && emailMessage) {
    params.set('emailMessage', emailMessage);
  }

  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}/permissions?${params.toString()}`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'user',
        role,
        emailAddress: validEmail,
      }),
    }
  );
  return res.json();
}

export async function updatePermissionRole(
  token: string,
  fileId: string,
  permissionId: string,
  role: ShareRole
): Promise<DrivePermission> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}/permissions/${permissionId}?supportsAllDrives=true&fields=id,type,emailAddress,displayName,role,photoLink`,
    token,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    }
  );
  return res.json();
}

export async function removePermission(
  token: string,
  fileId: string,
  permissionId: string
): Promise<void> {
  await driveFetch(
    `${DRIVE_API}/files/${fileId}/permissions/${permissionId}?supportsAllDrives=true`,
    token,
    {
      method: 'DELETE',
    }
  );
}

export async function listRevisions(
  token: string,
  fileId: string
): Promise<DriveRevision[]> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}/revisions?fields=revisions(id,modifiedTime,lastModifyingUser(displayName,emailAddress,photoLink),size,originalFilename,keepForever)`,
    token
  );
  const data = await res.json();
  const revs: DriveRevision[] = data.revisions || [];
  return revs.reverse();
}

export async function downloadRevision(
  token: string,
  fileId: string,
  revisionId: string,
  filename: string
): Promise<void> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}/revisions/${revisionId}?alt=media`,
    token
  );
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `v${revisionId}_${filename}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function listComments(
  token: string,
  fileId: string
): Promise<DriveComment[]> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}/comments?fields=comments(id,content,createdTime,modifiedTime,resolved,author(displayName,emailAddress,photoLink,me))`,
    token
  );
  const data = await res.json();
  return data.comments || [];
}

export async function addComment(
  token: string,
  fileId: string,
  content: string
): Promise<DriveComment> {
  const trimmed = content.trim();
  if (!trimmed) throw new Error('댓글 내용을 입력해 주세요.');

  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}/comments?fields=id,content,createdTime,modifiedTime,resolved,author(displayName,emailAddress,photoLink,me)`,
    token,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: trimmed }),
    }
  );
  return res.json();
}
