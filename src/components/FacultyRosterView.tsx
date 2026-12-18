import { useState } from 'react';
import { Plus, Trash2, UserCheck } from 'lucide-react';
import type { FacultyMember, ShareRole } from '../types/drive';
import { formatDateTime } from '../utils/facultyRoster';

interface FacultyRosterViewProps {
  roster: FacultyMember[];
  onAddMember: (member: Omit<FacultyMember, 'addedAt'>) => void;
  onRemoveMember: (email: string) => void;
}

export function FacultyRosterView({
  roster,
  onAddMember,
  onRemoveMember,
}: FacultyRosterViewProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [defaultRole, setDefaultRole] = useState<ShareRole>('writer');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      onAddMember({ name, email, department, defaultRole });
      setName('');
      setEmail('');
      setDepartment('');
      setDefaultRole('writer');
    } catch (err) {
      setError(err instanceof Error ? err.message : '등록 중 오류가 발생했습니다.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-lg font-bold text-slate-900">
          지정 교수 명단 관리 (@bscu.ac.kr)
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          자주 자료를 공유하고 공동 수정하는 @bscu.ac.kr 교수님을 등록해 두면 자료 업로드나
          권한 설정 시 한 번의 클릭으로 바로 지정할 수 있습니다.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label className="block text-xs font-medium text-slate-700">교수 성함</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="예: 홍길동 교수"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-medium text-slate-700">
              학교 메일 (@bscu.ac.kr)
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="professor@bscu.ac.kr"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">소속 학과</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="예: 컴퓨터공학"
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3 flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700">기본 권한</label>
              <select
                value={defaultRole}
                onChange={(e) => setDefaultRole(e.target.value as ShareRole)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700"
              >
                <option value="writer">공동 수정</option>
                <option value="reader">열람 전용</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-1 rounded-lg bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              등록
            </button>
          </div>
        </form>

        {error && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <span className="text-sm font-semibold text-slate-900">등록된 지정 교수</span>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            총 {roster.length}명
          </span>
        </div>

        {roster.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <UserCheck className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-medium text-slate-700">
              아직 등록된 지정 교수님이 없습니다
            </p>
            <p className="mt-1 text-xs text-slate-500">
              위 입력란에서 @bscu.ac.kr 동료 교수님의 이메일을 추가하면 파일 공유 시 빠르게 선택할 수
              있습니다.
            </p>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-6 py-3">성함</th>
                <th className="px-6 py-3">학교 메일</th>
                <th className="px-6 py-3">학과</th>
                <th className="px-6 py-3">기본 권한</th>
                <th className="px-6 py-3 text-right">등록일</th>
                <th className="px-6 py-3 text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roster.map((member) => (
                <tr key={member.email} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 font-medium text-slate-900">{member.name}</td>
                  <td className="px-6 py-3 font-mono text-xs text-slate-700">{member.email}</td>
                  <td className="px-6 py-3 text-xs text-slate-600">
                    {member.department || '—'}
                  </td>
                  <td className="px-6 py-3 text-xs font-medium text-slate-700">
                    {member.defaultRole === 'writer' ? '공동 수정 가능' : '열람 전용'}
                  </td>
                  <td className="px-6 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                    {formatDateTime(member.addedAt)}
                  </td>
                  <td className="px-6 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onRemoveMember(member.email)}
                      className="inline-flex items-center gap-1 rounded-md p-1.5 text-xs text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`${member.name} 삭제`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
