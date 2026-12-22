import type { ComponentType } from 'react';

export interface DemoProps {
  focusAspect?: string;
  onInteracted?: () => void;
}

export interface DemoRegistration {
  demoId: string;
  title: string;
  subtitle: string;
  primaryTermId: string;
  relatedAspects?: Readonly<Record<string, string>>;
  component: ComponentType<DemoProps>;
}
