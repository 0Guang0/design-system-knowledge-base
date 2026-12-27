import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface ErrorBoundaryProps {
  children: ReactNode;
}

type ErrorBoundaryState =
  | { hasError: false }
  | { hasError: true; message: string };

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error && error.message.trim().length > 0
        ? error.message
        : '未知渲染错误';
    return { hasError: true, message };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary] Uncaught render error:', error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
  };

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '24px',
          background: 'var(--bg-page, #f7f5f0)',
          color: 'var(--ink-primary, #141413)',
          fontFamily: 'var(--font-sans, system-ui, sans-serif)',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '520px',
            background: 'var(--bg-surface, #ffffff)',
            border: '1px solid var(--border-strong, rgba(20, 20, 19, 0.2))',
            borderRadius: '10px',
            padding: '28px',
            boxShadow: 'var(--shadow-card, 0 2px 10px rgba(20, 20, 19, 0.06))',
          }}
        >
          <p
            style={{
              margin: '0 0 8px',
              fontSize: 'var(--text-sm, 0.8125rem)',
              fontWeight: 600,
              color: 'var(--status-bad, #a62b2b)',
              letterSpacing: '0.02em',
            }}
          >
            运行时保护
          </p>
          <h1
            style={{
              margin: '0 0 12px',
              fontSize: '1.25rem',
              lineHeight: 1.35,
              color: 'var(--ink-primary, #141413)',
            }}
          >
            工作台渲染遇到异常
          </h1>
          <p
            style={{
              margin: '0 0 16px',
              fontSize: 'var(--text-body, 0.9375rem)',
              lineHeight: 1.6,
              color: 'var(--ink-secondary, #4a4640)',
            }}
          >
            你的本地学习进度仍保存在浏览器中。可以先尝试恢复视图，或刷新页面重新加载数据。
          </p>
          <details style={{ marginBottom: '20px' }}>
            <summary
              style={{
                cursor: 'pointer',
                fontSize: 'var(--text-sm, 0.8125rem)',
                color: 'var(--ink-muted, #5e5850)',
              }}
            >
              查看错误详情
            </summary>
            <pre
              style={{
                margin: '10px 0 0',
                padding: '12px',
                borderRadius: '6px',
                background: 'var(--bg-subtle, #efebe3)',
                fontSize: '0.75rem',
                fontFamily: 'var(--font-mono, monospace)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                overflowX: 'auto',
              }}
            >
              {this.state.message}
            </pre>
          </details>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-accent"
              onClick={this.handleReload}
            >
              重新加载页面
            </button>
            <button
              type="button"
              className="btn"
              onClick={this.handleReset}
            >
              尝试恢复视图
            </button>
          </div>
        </div>
      </div>
    );
  }
}
