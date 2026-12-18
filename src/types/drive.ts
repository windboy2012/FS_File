export type FileFormatCategory = 'all' | 'hwp' | 'pdf' | 'excel' | 'ppt';

export type WorkspaceView = 'workspace' | 'shared' | 'recent' | 'faculty';

export type ShareRole = 'writer' | 'reader';

export interface FacultyMember {
  email: string;
  name: string;
  department: string;
  defaultRole: ShareRole;
  addedAt: string;
}

export interface DriveUserRef {
  displayName?: string;
  emailAddress?: string;
  photoLink?: string;
  me?: boolean;
}

export interface DrivePermission {
  id: string;
  type: 'user' | 'group' | 'domain' | 'anyone';
  emailAddress?: string;
  displayName?: string;
  role: 'owner' | 'organizer' | 'fileOrganizer' | 'writer' | 'commenter' | 'reader';
  photoLink?: string;
}

export interface DriveRevision {
  id: string;
  modifiedTime: string;
  lastModifyingUser?: DriveUserRef;
  size?: string;
  originalFilename?: string;
  keepForever?: boolean;
}

export interface DriveComment {
  id: string;
  content: string;
  createdTime: string;
  modifiedTime?: string;
  author?: DriveUserRef;
  resolved?: boolean;
}

export interface DriveAppProperties {
  lockedByEmail?: string;
  lockedByName?: string;
  lockedAt?: string;
  courseName?: string;
  semester?: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime: string;
  createdTime?: string;
  webViewLink?: string;
  webContentLink?: string;
  parents?: string[];
  shared?: boolean;
  ownedByMe?: boolean;
  capabilities?: {
    canEdit?: boolean;
    canShare?: boolean;
    canDelete?: boolean;
    canTrash?: boolean;
    canComment?: boolean;
  };
  owners?: DriveUserRef[];
  lastModifyingUser?: DriveUserRef;
  description?: string;
  appProperties?: DriveAppProperties;
}

export interface ConfirmDialogConfig {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary' | 'warning';
  details?: string[];
  onConfirm: () => Promise<void>;
}
