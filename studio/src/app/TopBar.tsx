import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import type { MasterySummary } from '../packages/mastery';
import {
  MAX_BACKUP_BYTES,
  type BackupErrorCode,
  type BackupImportMode,
  type WorkbenchBackupImportResult,
} from '../packages/storage';
import type { ThemeMode } from '../packages/theme';
import { copyText } from './copy';
import { useDialogA11y } from './useDialogA11y';

const IMPORT_ERROR_MESSAGES: Record<BackupErrorCode, string> = {
  'payload-too-large': '文件过大（超过 1 MB），请确认选择了正确的进度备份文件。',
  'invalid-json': 'JSON 格式无效，请检查内容是否完整。',
  'bad-shape': '备份数据结构不正确，应为 JSON 对象。',
  'bad-version': '不支持的备份版本（支持 v2 全量备份与旧版 v1 掌握度备份）。',
  'bad-page-id': '备份文件 pageId 不匹配（非 design-system-workbench 备份）。',
  'bad-records': '备份中缺少有效的 records / mastery 字段。',
  'bad-level': '备份中包含无效的掌握度等级值。',
  'bad-critique': '备份中的 critiqueSolvedIds 字段格式无效。',
  'bad-checklist': '备份中的 checklist 字段格式或状态值无效。',
};

export type WorkspaceView =
  | 'explore'
  | 'picker'
  | 'tree'
  | 'critique'
  | 'checklist';

const WORKSPACE_TABS: readonly { id: WorkspaceView; label: string }[] = [
  { id: 'explore', label: '术语检索' },
  { id: 'picker', label: '发令卡拼装台' },
  { id: 'tree', label: '技能树路径' },
  { id: 'critique', label: '挑刺实验室' },
  { id: 'checklist', label: '项目验收单' },
];

export interface TopBarProps {
  totalTerms: number;
  demoCount: number;
  summary: MasterySummary;
  theme: ThemeMode;
  activeView: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  onToggleTheme: () => void;
  onExportJson: () => string;
  onImportJson: (
    rawJson: string,
    mode: BackupImportMode
  ) => WorkbenchBackupImportResult;
}

type ImportModeState = 'merge' | 'replace' | 'replace-armed';

type FeedbackState =
  | { kind: 'idle' }
  | { kind: 'ok'; message: string }
  | { kind: 'err'; message: string };

export const TopBar = memo(function TopBar({
  summary,
  theme,
  activeView,
  onViewChange,
  onToggleTheme,
  onExportJson,
  onImportJson,
}: TopBarProps) {
  const [backupOpen, setBackupOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importModeState, setImportModeState] =
    useState<ImportModeState>('merge');
  const [feedback, setFeedback] = useState<FeedbackState>({ kind: 'idle' });

  const modalRef = useRef<HTMLDivElement>(null);
  const fileReadSeqRef = useRef(0);
  const feedbackSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      fileReadSeqRef.current += 1;
      feedbackSeqRef.current += 1;
    };
  }, []);

  const disarmReplace = useCallback(() => {
    setImportModeState((prev) => (prev === 'replace-armed' ? 'replace' : prev));
  }, []);

  const exportPreview = useMemo(
    () => (backupOpen ? onExportJson() : ''),
    [backupOpen, onExportJson]
  );

  const resetBackupDialog = useCallback(() => {
    fileReadSeqRef.current += 1;
    feedbackSeqRef.current += 1;
    setImportText('');
    disarmReplace();
    setFeedback({ kind: 'idle' });
  }, [disarmReplace]);

  const closeBackup = useCallback(() => {
    resetBackupDialog();
    setBackupOpen(false);
  }, [resetBackupDialog]);

  useDialogA11y({
    open: backupOpen,
    onClose: closeBackup,
    containerRef: modalRef,
  });

  function openBackup() {
    resetBackupDialog();
    setBackupOpen(true);
  }

  async function handleCopyExport() {
    const seq = ++feedbackSeqRef.current;
    const json = onExportJson();
    const copied = await copyText(json);
    if (feedbackSeqRef.current !== seq) return;
    setFeedback(
      copied
        ? { kind: 'ok', message: '已复制 JSON 备份到剪贴板。' }
        : { kind: 'err', message: '自动复制失败，请从下方文本框手动复制。' }
    );
  }

  function handleDownloadExport() {
    feedbackSeqRef.current += 1;
    const json = onExportJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dsk-workbench-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setFeedback({ kind: 'ok', message: '已导出 .json 备份文件。' });
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    if (file.size > MAX_BACKUP_BYTES) {
      fileReadSeqRef.current += 1;
      feedbackSeqRef.current += 1;
      disarmReplace();
      setFeedback({
        kind: 'err',
        message: IMPORT_ERROR_MESSAGES['payload-too-large'],
      });
      e.target.value = '';
      return;
    }
    const seq = ++fileReadSeqRef.current;
    feedbackSeqRef.current += 1;
    const reader = new FileReader();
    reader.onload = () => {
      if (fileReadSeqRef.current !== seq) return;
      if (typeof reader.result === 'string') {
        feedbackSeqRef.current += 1;
        setImportText(reader.result);
        disarmReplace();
        setFeedback({
          kind: 'ok',
          message: `已读取文件「${file.name}」，确认模式后点击导入。`,
        });
      }
    };
    reader.onerror = () => {
      if (fileReadSeqRef.current !== seq) return;
      feedbackSeqRef.current += 1;
      setFeedback({ kind: 'err', message: '读取文件失败，请直接粘贴 JSON。' });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  }

  function handleApplyImport() {
    feedbackSeqRef.current += 1;
    if (!importText.trim()) {
      disarmReplace();
      setFeedback({ kind: 'err', message: '请先粘贴 JSON 内容或选择备份文件。' });
      return;
    }
    if (importModeState === 'replace') {
      setImportModeState('replace-armed');
      setFeedback({
        kind: 'err',
        message:
          '覆盖模式将替换本地进度（v2 覆盖全部 3 项，旧版 v1 仅覆盖掌握度），再次点击「确认覆盖导入」继续。',
      });
      return;
    }
    const result = onImportJson(
      importText,
      importModeState === 'merge' ? 'merge' : 'replace'
    );
    if (result.ok) {
      setImportText('');
      disarmReplace();
      const unknownNote =
        result.ignoredUnknownIds.length > 0
          ? `（已忽略 ${result.ignoredUnknownIds.length} 个未知 ID）`
          : '';
      const message =
        result.sourceVersion === 2
          ? `导入成功（v2 全量备份）：掌握度 ${result.masteryImportedCount} 条、挑刺 ${result.critiqueImportedCount} 题、验收项 ${result.checklistImportedCount} 项${unknownNote}。`
          : `已从旧版 v1 备份迁移掌握度 ${result.masteryImportedCount} 条（挑刺实验室与验收单进度保持不变）${unknownNote}。`;
      setFeedback({
        kind: 'ok',
        message,
      });
    } else {
      disarmReplace();
      setFeedback({
        kind: 'err',
        message: IMPORT_ERROR_MESSAGES[result.errorCode],
      });
    }
  }

  const nextThemeLabel =
    theme === 'editorial' ? 'Precision Dark' : 'Editorial Paper';

  return (
    <>
      <header className="topbar">
        <div className="container">
          <div className="topbar-inner">
            <div className="brand">
              <span className="brand-mark" aria-hidden="true" />
              <div className="brand-text">
                <h1 className="brand-title">设计系统交互工作台</h1>
              </div>
            </div>

            <nav className="workspace-nav" aria-label="工作台视图切换">
              {WORKSPACE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={
                    activeView === tab.id
                      ? 'workspace-nav-btn is-active'
                      : 'workspace-nav-btn'
                  }
                  aria-current={activeView === tab.id ? 'page' : undefined}
                  onClick={() => onViewChange(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="topbar-actions">
              <div
                className="mastery-summary"
                aria-label={`掌握度统计：已实战 ${summary.practiced}，已懂 ${summary.understood}，未了解 ${summary.unseen}`}
              >
                <span className="mastery-summary-item">
                  <span className="mastery-dot is-practiced" aria-hidden="true" />
                  已实战 {summary.practiced}
                </span>
                <span className="mastery-summary-sep" aria-hidden="true">
                  ·
                </span>
                <span className="mastery-summary-item">
                  <span className="mastery-dot is-understood" aria-hidden="true" />
                  已懂 {summary.understood}
                </span>
              </div>

              <button
                type="button"
                className="btn btn-subtle"
                onClick={openBackup}
              >
                进度备份
              </button>

              <button
                type="button"
                className="btn"
                onClick={onToggleTheme}
                aria-label={`切换到 ${nextThemeLabel} 主题`}
              >
                {theme === 'editorial' ? '暗色主题' : '纸白主题'}
              </button>
            </div>
          </div>
        </div>
      </header>

      {backupOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeBackup();
            }
          }}
        >
          <div
            ref={modalRef}
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="backup-modal-title"
            tabIndex={-1}
          >
            <div className="modal-header">
              <h2 id="backup-modal-title" className="modal-title">
                学习进度备份与迁移
              </h2>
              <button
                type="button"
                className="drawer-close"
                onClick={closeBackup}
                aria-label="关闭备份对话框"
              >
                ×
              </button>
            </div>

            <p
              style={{
                margin: 0,
                fontSize: 'var(--text-sm)',
                color: 'var(--ink-secondary)',
                maxWidth: 'var(--measure-prose)',
              }}
            >
              进度默认保存在浏览器本地。导出 v2 JSON 覆盖<strong>术语掌握度、挑刺实验室与项目验收单</strong>全部 3 项状态；导入同时兼容旧版 v1 掌握度备份，合并模式遵循“高进度胜出”。
            </p>

            <div className="modal-section">
              <h3 style={{ margin: '0 0 6px', fontSize: 'var(--text-body)' }}>
                导出当前进度
              </h3>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={() => void handleCopyExport()}
                >
                  复制 JSON
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleDownloadExport}
                >
                  下载 .json 文件
                </button>
              </div>
              <textarea
                className="modal-textarea"
                readOnly
                aria-label="当前导出的 JSON 预览"
                value={exportPreview}
              />
            </div>

            <div className="modal-section">
              <h3 style={{ margin: '0 0 6px', fontSize: 'var(--text-body)' }}>
                导入进度 JSON
              </h3>
              <div className="modal-actions">
                <label className="file-label">
                  选择 .json 文件
                  <input
                    type="file"
                    accept="application/json,.json"
                    className="sr-only"
                    onChange={handleFileChange}
                  />
                </label>
              </div>

              <textarea
                className="modal-textarea"
                aria-label="粘贴要导入的 JSON 内容"
                placeholder='{"schemaVersion":2,"pageId":"design-system-workbench","exportedAt":"...","mastery":{},"critiqueSolvedIds":[],"checklist":{...}}'
                value={importText}
                onChange={(e) => {
                  feedbackSeqRef.current += 1;
                  setImportText(e.target.value);
                  disarmReplace();
                  setFeedback({ kind: 'idle' });
                }}
              />

              <div className="mode-row" role="radiogroup" aria-label="导入模式">
                <label className="radio-option">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={importModeState === 'merge'}
                    onChange={() => {
                      feedbackSeqRef.current += 1;
                      setImportModeState('merge');
                      setFeedback({ kind: 'idle' });
                    }}
                  />
                  合并（高熟练度胜出）
                </label>
                <label className="radio-option">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={importModeState !== 'merge'}
                    onChange={() => {
                      feedbackSeqRef.current += 1;
                      setImportModeState('replace');
                      setFeedback({ kind: 'idle' });
                    }}
                  />
                  覆盖现有进度
                </label>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={handleApplyImport}
                >
                  {importModeState === 'replace-armed'
                    ? '确认覆盖导入'
                    : '执行导入'}
                </button>
              </div>

              {feedback.kind !== 'idle' ? (
                <div
                  className={
                    feedback.kind === 'ok'
                      ? 'feedback-banner feedback-ok'
                      : 'feedback-banner feedback-err'
                  }
                  role={feedback.kind === 'err' ? 'alert' : 'status'}
                >
                  {feedback.message}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
});
