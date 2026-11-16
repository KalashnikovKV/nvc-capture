import type { PreflightCode } from '@/res';

/** One reason why a capture cannot make a map; code is stable, message is for people. */
export interface PreflightIssue {
  code: PreflightCode;
  message: string;
}

export interface PreflightResult {
  ok: boolean;
  issues: PreflightIssue[];
  zoneSummary?: string;
}
